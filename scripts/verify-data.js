#!/usr/bin/env node
/* W-66 data guard: catches the data regressions CI used to miss.
   - data/reviews.json must never carry phone/order fields (W-57)
   - every product image referenced by the cards bundle must exist on
     disk, and no two products may share a primary image (W-10)
   - css/store.min.css must not contain calc() spans whose + / - lost
     their surrounding spaces during minification (W-06)
   Runs locally and in CI (verify-storefront workflow). Exit 1 on fail. */
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");

let failures = 0;
function assert(cond, label) {
  if (cond) {
    console.log("PASS " + label);
  } else {
    failures++;
    console.log("FAIL " + label);
  }
}
function read(rel) {
  return fs.readFileSync(path.join(root, rel), "utf8");
}

// F-07 lockfile sync gate: package-lock.json must cover every direct
// dependency in package.json at the pinned version, or `npm ci` breaks
// (and with it the documented install path for the orders backup export).
// The old lock held only the terser tree; firebase-admin was missing.
{
  const pkg = JSON.parse(read("package.json"));
  const lock = JSON.parse(read("package-lock.json"));
  const pkgs = lock.packages || {};
  const rootEntry = pkgs[""] || {};
  const declared = Object.assign({}, pkg.dependencies, pkg.devDependencies);
  const lockedRoot = Object.assign({}, rootEntry.dependencies, rootEntry.devDependencies);
  const problems = [];
  for (const name of Object.keys(declared)) {
    if (lockedRoot[name] !== declared[name]) problems.push(name + " root spec " + lockedRoot[name] + " != " + declared[name]);
    const entry = pkgs["node_modules/" + name];
    if (!entry) problems.push(name + " missing from lock");
    else if (/^\d+\.\d+\.\d+$/.test(declared[name]) && entry.version !== declared[name]) {
      problems.push(name + " locked " + entry.version + " != pinned " + declared[name]);
    }
  }
  for (const name of Object.keys(lockedRoot)) {
    if (!(name in declared)) problems.push(name + " in lock root but not package.json");
  }
  for (const key of Object.keys(pkgs)) {
    if (key && (!pkgs[key].version || !pkgs[key].resolved || !pkgs[key].integrity)) problems.push(key + " lacks version/resolved/integrity");
  }
  assert(problems.length === 0,
    "F-07 lockfile in sync with package.json (" + Object.keys(pkgs).length + " lock entries)" +
    (problems.length ? " — " + problems.slice(0, 6).join("; ") : ""));
}

/* --- reviews.json: no PII keys, ever --- */
let reviews = null;
try {
  const parsed = JSON.parse(read("data/reviews.json"));
  reviews = Array.isArray(parsed) ? parsed : parsed.reviews;
} catch (e) {
  reviews = null;
}
assert(Array.isArray(reviews), "data/reviews.json parses as a reviews array");
if (Array.isArray(reviews)) {
  const badKey = /phone|order/i;
  let pii = 0;
  (function scan(value) {
    if (Array.isArray(value)) return value.forEach(scan);
    if (value && typeof value === "object") {
      Object.keys(value).forEach((k) => {
        if (badKey.test(k)) pii++;
        scan(value[k]);
      });
    }
  })(reviews);
  assert(pii === 0, "data/reviews.json carries no phone/order keys (" + reviews.length + " records)");
}

/* Tracked-file set: a sparse local clone may not materialize media/,
   while CI checks out everything. An image counts as present when it is
   on disk OR tracked in the git index; a reference to a file that is
   neither is the regression this guard exists to catch. */
let tracked = new Set();
try {
  const out = require("child_process").execSync("git ls-files", { cwd: root, encoding: "utf8" });
  tracked = new Set(out.split("\n").filter(Boolean));
} catch (e) { /* not a git checkout: disk check alone decides */ }
function imagePresent(rel) {
  return fs.existsSync(path.join(root, rel)) || tracked.has(rel);
}

/* --- product images: exist on disk, primary image unique --- */
let products = null;
try {
  const win = {};
  new Function("window", read("data/products.cards.js"))(win);
  products = win.NAQA_PRODUCTS;
} catch (e) {
  products = null;
}
assert(Array.isArray(products) && products.length > 0, "data/products.cards.js loads a non-empty catalog");
if (Array.isArray(products)) {
  const missing = [];
  const primaryOwner = new Map();
  const sharedPrimary = [];
  let imageRefs = 0;
  for (const p of products) {
    const imgs = Array.isArray(p.imgs) ? p.imgs.filter(Boolean) : [];
    if (!imgs.length) {
      missing.push("product " + p.id + " has no imgs[0]");
      continue;
    }
    const first = imgs[0];
    if (primaryOwner.has(first)) sharedPrimary.push(first + " (products " + primaryOwner.get(first) + " and " + p.id + ")");
    else primaryOwner.set(first, p.id);
    for (const img of imgs) {
      imageRefs++;
      if (!imagePresent(img)) missing.push(img + " (product " + p.id + ")");
    }
  }
  assert(missing.length === 0, "every referenced product image exists on disk (" + imageRefs + " refs)" + (missing.length ? " — missing: " + missing.slice(0, 10).join(", ") : ""));
  assert(sharedPrimary.length === 0, "no two products share a primary image" + (sharedPrimary.length ? " — shared: " + sharedPrimary.slice(0, 10).join(", ") : ""));
  // F-04: no image file may be referenced by two products, and no two
  // products may carry byte-identical gallery content under different
  // filenames. The allowlisted groups below are pre-existing identical
  // shots shared across shade siblings of one line (found by the
  // 2026-12-26 audit, outside F-04 scope; owner content review pending)
  // — any NEW identical-hash group fails.
  const HASH_DUP_ALLOWED = new Set([
    "p128_1.webp,p134_1.webp,p135_1.webp,p136_1.webp",
    "p153_3.webp,p155_3.webp",
    "p163_1.webp,p164_1.webp",
    "p197_3.webp,p82_3.webp,p88_3.webp",
    "p307_1.webp,p308_1.webp",
    "p71_1.webp,p72_1.webp",
    "p73_2.webp,p75_2.webp",
  ].map((g) => g.split(",").sort().join(",")));
  const fileOwner = new Map();
  const sharedFile = [];
  const hashFiles = new Map();
  const crypto = require("crypto");
  for (const p of products) {
    for (const img of (Array.isArray(p.imgs) ? p.imgs.filter(Boolean) : [])) {
      if (fileOwner.has(img) && fileOwner.get(img) !== p.id) sharedFile.push(img + " (products " + fileOwner.get(img) + " and " + p.id + ")");
      else fileOwner.set(img, p.id);
      const abs = path.join(root, img);
      if (fs.existsSync(abs)) {
        const h = crypto.createHash("sha256").update(fs.readFileSync(abs)).digest("hex");
        if (!hashFiles.has(h)) hashFiles.set(h, new Set());
        hashFiles.get(h).add(path.basename(img));
      }
    }
  }
  assert(sharedFile.length === 0, "no image file is referenced by two products (F-04)" + (sharedFile.length ? " — shared: " + sharedFile.slice(0, 10).join(", ") : ""));
  const hashDups = [...hashFiles.values()]
    .filter((set) => set.size > 1)
    .map((set) => [...set].sort().join(","))
    .filter((g) => !HASH_DUP_ALLOWED.has(g));
  assert(hashDups.length === 0, "no identical-hash gallery content across products beyond documented shade-sibling groups (F-04)" + (hashDups.length ? " — dups: " + hashDups.slice(0, 10).join(" | ") : ""));
}

/* --- generated bundles present --- */
for (const rel of ["data/products.min.js", "data/products.admin.min.js", "data/products.detail.json"]) {
  const ok = fs.existsSync(path.join(root, rel)) && fs.statSync(path.join(root, rel)).size > 0;
  assert(ok, rel + " exists and is non-empty");
}

/* --- calc() spans keep spaces around + and - --- */
const css = read("css/store.min.css");
const calcSpans = css.match(/\bcalc\((?:[^()]|\([^()]*\))*\)/g) || [];
let brokenCalc = [];
for (const span of calcSpans) {
  if (/[^\s+]\+[^\s+]/.test(span) || /(?:px|em|rem|vh|vw|%|\d)-/.test(span.replace(/var\(--[^)]*\)/g, ""))) {
    brokenCalc.push(span.slice(0, 80));
  }
}
assert(brokenCalc.length === 0, "css/store.min.css calc() spans keep operator spacing (" + calcSpans.length + " spans)" + (brokenCalc.length ? " — broken: " + brokenCalc.slice(0, 5).join(" | ") : ""));

/* --- W-62: SKU kinds + EAN-13 check digits ---
   13-digit SKUs must carry a valid EAN-13 check digit. The 17 known
   exceptions below predate this guard; the owner verifies each against
   the physical barcode, and any rename must add an alias in
   NAQA_SKU_ALIAS (js/core.js) so old URLs keep working. New failures
   fail this check. */
{
  const KNOWN_BADCHECK = new Set([
    "127:9780201379438", "261:4059729274018", "286:3616303400100", "287:3616303400117",
    "288:3616303500202", "289:3616303500219", "290:3616303500226", "317:3600522862899",
    "318:3600522862905", "319:3600522862912", "320:3600523980001", "321:3600523980018",
    "322:3600523980025", "323:3600523201001", "324:3600522863000", "325:3600523981002",
    "326:3600523981012",
  ]);
  function ean13ok(s) {
    let sum = 0;
    for (let i = 0; i < 12; i++) sum += Number(s[i]) * (i % 2 ? 3 : 1);
    return (10 - (sum % 10)) % 10 === Number(s[12]);
  }
  let ean = 0, internal = 0;
  const newBad = [];
  const skuPairs = (products || []).map((p) => [null, String(p.id), String(p.sku || "")]);
  for (const m of skuPairs) {
    const sku = m[2];
    if (/^\d{13}$/.test(sku)) {
      if (ean13ok(sku)) ean++;
      else if (!KNOWN_BADCHECK.has(m[1] + ":" + sku)) newBad.push(m[1] + ":" + sku);
    } else internal++;
  }
  assert(skuPairs.length > 0, "W-62 SKU scan found products (" + skuPairs.length + ")");
  assert(newBad.length === 0, "W-62 no new EAN-13 check-digit failures (valid " + ean + ", internal " + internal + ", known-bad " + KNOWN_BADCHECK.size + ")" + (newBad.length ? " — new: " + newBad.join(", ") : ""));
  /* alias targets must exist as real SKUs */
  const core = read("js/core.js");
  const aliasBlock = (core.match(/NAQA_SKU_ALIAS=\{([\s\S]*?)\};/) || [])[1] || "";
  const aliasTargets = [...aliasBlock.matchAll(/:"([^"]+)"/g)].map((m) => m[1]);
  const skuSet = new Set(skuPairs.map((m) => m[2]));
  const orphanTargets = aliasTargets.filter((t) => !skuSet.has(t));
  assert(orphanTargets.length === 0, "W-62 every SKU alias target exists in the catalog" + (orphanTargets.length ? " — missing: " + orphanTargets.join(", ") : ""));
}

/* --- W-69: image-source documentation integrity ---
   Every documented product must carry exactly 3 direct HTTPS source
   URLs. Coverage itself is reported, not gated: pre-existing packshots
   predate the policy; new images require documentation first. */
{
  let doc = null;
  try { doc = JSON.parse(read("data/product-image-sources.json")); } catch (e) {}
  assert(doc && Array.isArray(doc.products), "W-69 data/product-image-sources.json parses with a products list");
  if (doc && Array.isArray(doc.products)) {
    const bad = [];
    let documented = 0, pending = 0;
    for (const e of doc.products) {
      const urls = e.imageUrls || e.urls || e.sources || e.images || [];
      if (Array.isArray(urls) && urls.length === 0) { pending++; continue; }
      if (!Array.isArray(urls) || urls.length !== 3 || urls.some((u) => !/^https:\/\//.test(String(u)))) bad.push(e.id);
      else documented++;
    }
    assert(bad.length === 0, "W-69 image sources: no partial/invalid sets (documented " + documented + ", pending skeletons " + pending + ", catalog " + (products ? products.length : "?") + ")" + (bad.length ? " — bad: " + bad.join(", ") : ""));
  }
}

// Stage-2 schema contract: strict catalog + overrides shape.
// Plain checks (no Ajv): the contract is small and the error messages name
// the product id + field, which is what an agent needs to fix data fast.
// Money = OMR: finite number > 0 with at most 3 decimals (baisa precision).
{
  const CATS = ["عناية", "وجه", "أدوات", "عيون", "حواجب", "شفاه", "شعر"];
  const money = (v) => typeof v === "number" && isFinite(v) && v > 0 && Math.abs(v * 1000 - Math.round(v * 1000)) < 1e-9;
  const str = (v) => typeof v === "string" && v.trim().length > 0;
  const cap = (arr) => arr.slice(0, 8).join("; ") + (arr.length > 8 ? " …(+" + (arr.length - 8) + ")" : "");

  if (Array.isArray(products)) {
    const ALLOWED = new Set(["id", "brand", "cat", "sku", "price", "was", "imgs", "nameAr", "nameEn", "stock", "hot", "em"]);
    const reqBad = [], extraBad = [], moneyBad = [], imgBad = [];
    const seenId = new Set(), seenSku = new Set();
    for (const p of products) {
      const tag = "id=" + p.id;
      if (!Number.isInteger(p.id) || p.id <= 0) reqBad.push(tag + " id");
      if (seenId.has(p.id)) reqBad.push(tag + " duplicate id");
      seenId.add(p.id);
      for (const k of ["brand", "nameAr", "nameEn", "em", "sku"]) if (!str(p[k])) reqBad.push(tag + " " + k);
      if (!CATS.includes(p.cat)) reqBad.push(tag + " cat=" + p.cat);
      if (str(p.sku)) { if (seenSku.has(p.sku)) reqBad.push(tag + " duplicate sku"); seenSku.add(p.sku); }
      if (!Number.isInteger(p.stock) || p.stock < 0) reqBad.push(tag + " stock");
      if (!Array.isArray(p.imgs) || !p.imgs.length) reqBad.push(tag + " imgs");
      if ("hot" in p && typeof p.hot !== "boolean") reqBad.push(tag + " hot");
      for (const k of Object.keys(p)) if (!ALLOWED.has(k)) extraBad.push(tag + " ." + k);
      if (!money(p.price)) moneyBad.push(tag + " price=" + p.price);
      if ("was" in p && (!money(p.was) || !(p.was > p.price))) moneyBad.push(tag + " was=" + p.was);
      if (Array.isArray(p.imgs)) {
        if (p.imgs[0] !== "media/products/p" + p.id + "_0.webp") imgBad.push(tag + " primary=" + p.imgs[0]);
        // F-04: every gallery entry must be the product's OWN file
        // (p{id}_*). A shifted gallery once showed 20 products another
        // product's shots while primaries stayed correct.
        for (const im of p.imgs) {
          if (typeof im !== "string" || !new RegExp("^media/products/p" + p.id + "_\\d+\\.webp$").test(im)) imgBad.push(tag + " img=" + im);
        }
      }
    }
    assert(reqBad.length === 0, "schema catalog required fields/types (" + products.length + " products)" + (reqBad.length ? " — " + cap(reqBad) : ""));
    assert(extraBad.length === 0, "schema catalog no extra fields" + (extraBad.length ? " — " + cap(extraBad) : ""));
    assert(moneyBad.length === 0, "schema price format (OMR, >0, ≤3 decimals; was>price)" + (moneyBad.length ? " — " + cap(moneyBad) : ""));
    assert(imgBad.length === 0, "schema imgs pattern + primary p{id}_0" + (imgBad.length ? " — " + cap(imgBad) : ""));
  }

  // Overrides contract: keys/types mirror mergeOverrides (js/core.js).
  let ov = null;
  try { ov = JSON.parse(read("data/overrides.json")); } catch (e) { ov = null; }
  assert(ov && typeof ov === "object" && !Array.isArray(ov), "schema data/overrides.json parses as an object");
  if (ov && Array.isArray(products)) {
    const OV_ALLOWED = new Set(["_new", "_del", "brand", "cat", "sku", "price", "was", "stock", "imgs", "removedImgs", "nameAr", "nameEn", "descAr", "descEn", "useAr", "useEn", "skinAr", "skinEn", "em", "hot", "hidden", "taxMode", "taxCustom", "updatedAt"]);
    const byId = new Map(products.map((p) => [String(p.id), p]));
    const ovBad = [];
    const priceDiffBad = [];
    for (const [id, o] of Object.entries(ov)) {
      const tag = "ov id=" + id;
      if (!o || typeof o !== "object" || Array.isArray(o)) { ovBad.push(tag + " not-object"); continue; }
      for (const k of Object.keys(o)) if (!OV_ALLOWED.has(k)) ovBad.push(tag + " ." + k);
      const base = byId.get(id);
      if (!base && o._del !== true && o._new !== true) ovBad.push(tag + " unknown product");
      if ("price" in o && !money(Number(o.price))) ovBad.push(tag + " price=" + o.price);
      // F-03: an override price that differs from the catalog is a hidden
      // discount unless it carries its own was>price documenting it.
      // Catalog price+was is the single source of truth for discounts.
      if (base && "price" in o && Number(o.price) !== Number(base.price)
          && !("was" in o && money(Number(o.was)) && Number(o.was) > Number(o.price))) {
        priceDiffBad.push(tag + " price=" + o.price + " catalog=" + base.price + " no was");
      }
      if ("was" in o) {
        const finalPrice = "price" in o ? Number(o.price) : base && base.price;
        if (!money(Number(o.was)) || !(Number(o.was) > finalPrice)) ovBad.push(tag + " was=" + o.was);
      }
      if ("stock" in o && (!Number.isInteger(Number(o.stock)) || Number(o.stock) < 0)) ovBad.push(tag + " stock=" + o.stock);
      for (const k of ["hidden", "hot", "_new", "_del"]) if (k in o && typeof o[k] !== "boolean") ovBad.push(tag + " " + k);
      if ("taxMode" in o && !["exempt", "custom", "vat5"].includes(o.taxMode)) ovBad.push(tag + " taxMode=" + o.taxMode);
      if ("taxCustom" in o && !(Number(o.taxCustom) >= 0)) ovBad.push(tag + " taxCustom=" + o.taxCustom);
      for (const k of ["brand", "cat", "sku", "nameAr", "nameEn", "descAr", "descEn", "useAr", "useEn", "skinAr", "skinEn", "em"]) {
        if (k in o && !str(o[k])) ovBad.push(tag + " " + k);
      }
      if ("cat" in o && !CATS.includes(o.cat)) ovBad.push(tag + " cat=" + o.cat);
      if ("imgs" in o) {
        if (!Array.isArray(o.imgs)) ovBad.push(tag + " imgs");
        else for (const im of o.imgs) {
          if (typeof im !== "string" || !/^media\/products\/p\d+_\d+\.webp$/.test(im)) ovBad.push(tag + " img=" + im);
        }
      }
      if ("removedImgs" in o && !Array.isArray(o.removedImgs)) ovBad.push(tag + " removedImgs");
      if ("updatedAt" in o && !(Number(o.updatedAt) >= 0)) ovBad.push(tag + " updatedAt=" + o.updatedAt);
    }
    assert(ovBad.length === 0, "schema overrides contract (" + Object.keys(ov).length + " entries)" + (ovBad.length ? " — " + cap(ovBad) : ""));
    assert(priceDiffBad.length === 0, "F-03 no undocumented override price differs from catalog (discount needs was)" + (priceDiffBad.length ? " — " + cap(priceDiffBad) : ""));
  }
}

// Stage-3 guard: the Firestore export script stays read-only by
// construction — no write verbs, reads via .get() only, and
// firebase-admin remains a devDependency (never in the store bundle).
{
  const src = read("scripts/export-firestore.mjs")
    .replace(/createHash\([^)]*\)\.update\(/g, "createHash().digest("); // crypto hash, not Firestore
  assert(!/\.(set|update|delete|add)\s*\(|runTransaction|\.batch\s*\(/.test(src),
    "export-firestore: no Firestore write calls (set/update/delete/add/batch/transaction)");
  assert(/\.get\s*\(/.test(src) && src.includes("orders_private") && src.includes("naqa_inbox"),
    "export-firestore: reads fixed targets via .get()");
  const pkg = JSON.parse(read("package.json"));
  assert(pkg.devDependencies && pkg.devDependencies["firebase-admin"] && !(pkg.dependencies && pkg.dependencies["firebase-admin"]),
    "export-firestore: firebase-admin is a devDependency only");
}

// R-A gates: duplicate top-level functions and dead functions in the store
// scope. Detection lives in scripts/audit-pack.js (IIFE-safe: named function
// expressions such as installAuto/installNaqaHero are never flagged).
{
  const audit = require("./audit-pack.js");
  const dups = audit.collectDuplicates();
  const newDups = dups.filter((d) => !audit.DUPLICATE_ALLOW[d.name]);
  assert(newDups.length === 0,
    "R-A duplicate gate: no new duplicate top-level functions" +
    (newDups.length ? " — new: " + newDups.map((d) => d.name + " (" + d.files.join(", ") + ")").join("; ") : "") +
    " (allowlisted: " + dups.filter((d) => audit.DUPLICATE_ALLOW[d.name]).map((d) => d.name).join(", ") + ")");
  const dead = audit.collectDead();
  const newDead = dead.filter((d) => !audit.DEAD_ALLOW[d.name]);
  assert(newDead.length === 0,
    "R-A dead gate: no new unreferenced functions" +
    (newDead.length ? " — new: " + newDead.map((d) => d.name + " (" + d.file + ")").join("; ") : "") +
    " (baseline " + dead.length + ")");
  const stale = Object.keys(audit.DEAD_ALLOW).filter((n) => !dead.some((d) => d.name === n));
  if (stale.length) console.log("  note: DEAD_ALLOW entries no longer dead (shrink baseline): " + stale.join(", "));
  // CODE-INDEX freshness: every JS source file must be listed.
  const idx = read("docs/CODE-INDEX.md");
  const missing = audit.STORE_SCOPE.filter((f) => !idx.includes(f));
  assert(missing.length === 0, "R-A CODE-INDEX lists every store-scope file" + (missing.length ? " — missing: " + missing.join(", ") : ""));
}

/* --- F-09: AR/EN name size numbers must agree ---
   The audit found three products whose Arabic and English names stated
   different sizes (170: 15مل/50ml, 8: 50مل/55g, 91: 10مل/30ml). Compare
   the set of size numbers (unit-adjacent: مل/ج vs ml/g) in both names;
   a product sized in only one language is skipped, and g-vs-ml with the
   same number is tolerated (cream labelling varies). */
{
  const sizeNums = (s, re) => [...new Set([...String(s || "").matchAll(re)].map((m) => String(Number(m[1]))))].sort();
  const arRe = /(\d+(?:\.\d+)?)\s*(?:مل|ج)(?![\u0600-\u06FF])/g;
  const enRe = /(\d+(?:\.\d+)?)\s*(?:ml|g)\b/gi;
  let compared = 0;
  const sizeBad = [];
  for (const p of products || []) {
    const ar = sizeNums(p.nameAr, arRe);
    const en = sizeNums(p.nameEn, enRe);
    if (!ar.length || !en.length) continue;
    compared++;
    if (ar.join(",") !== en.join(",")) sizeBad.push("id=" + p.id + " ar=" + ar.join("/") + " en=" + en.join("/"));
  }
  assert(sizeBad.length === 0,
    "F-09 AR/EN name size numbers agree (" + compared + " products sized in both names)" +
    (sizeBad.length ? " — mismatch: " + sizeBad.join("; ") : ""));
}

if (failures) {
  console.log("\nDATA CHECKS FAILED: " + failures);
  process.exit(1);
}
console.log("\nALL DATA CHECKS PASSED");
