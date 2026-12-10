#!/usr/bin/env node
"use strict";
/**
 * SEO product pages live under /barcode/{SKU}/ only (keeps repo root clean).
 * Legacy /{SKU}/ and /p/{SKU}/ are thin redirects → /barcode/{SKU}/.
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const root = path.join(__dirname, "..");
const src = fs.readFileSync(path.join(root, "data/products.bundle.js"), "utf8");
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(src, ctx);
const bundleProducts = (ctx.window.NAQA_PRODUCTS || []).filter((p) => p);

/* W-60: final SEO product = bundle + published data/overrides.json — the same
   static snapshot the storefront trusts (js/app.js boot fetch). Live Firestore
   overrides are NOT baked into static pages; a cloud-only price change needs
   the static snapshot updated, then this script re-run. Merge mirrors
   js/core.js mergeOverrides for the fields SEO pages use. */
const overridesPath = path.join(root, "data/overrides.json");
const overrides = fs.existsSync(overridesPath)
  ? JSON.parse(fs.readFileSync(overridesPath, "utf8"))
  : {};
const ovMap = overrides && typeof overrides === "object" ? overrides : {};

function normImgPath(u) {
  return String(u || "").trim().replace(/^\//, "");
}

let ovApplied = 0;
let ovPriceChanged = 0;
const mergedProducts = bundleProducts.map((p) => Object.assign({}, p));

/* Inject admin-created products published in the static snapshot (_new). */
Object.keys(ovMap).forEach((id) => {
  const o = ovMap[id];
  if (!o || !o._new) return;
  if (mergedProducts.some((p) => String(p.id) === String(id))) return;
  mergedProducts.push({
    id: /^\d+$/.test(String(id)) ? Number(id) : id,
    brand: o.brand || "",
    cat: o.cat || "",
    sku: o.sku || "",
    price: o.price != null && o.price !== "" ? Number(o.price) : 0,
    was: o.was != null && o.was !== "" ? Number(o.was) : undefined,
    stock: o.stock != null && o.stock !== "" ? Number(o.stock) : 3,
    imgs: Array.isArray(o.imgs) ? o.imgs.filter(Boolean).slice(0, 6) : [],
    nameAr: o.nameAr || "",
    nameEn: o.nameEn || "",
    descAr: o.descAr || "",
    descEn: o.descEn || "",
    hot: !!o.hot,
    hidden: !!o.hidden,
    _new: true
  });
});

mergedProducts.forEach((p) => {
  const o = ovMap[p.id] || ovMap[String(p.id)];
  if (!o || typeof o !== "object") return;
  ovApplied++;
  if (o.price != null && o.price !== "") {
    if (Number(o.price) !== Number(p.price)) ovPriceChanged++;
    p.price = Number(o.price);
  }
  if (o.was != null && o.was !== "") p.was = Number(o.was);
  if (o.stock != null && o.stock !== "") p.stock = Number(o.stock);
  if (Object.prototype.hasOwnProperty.call(o, "hidden")) p.hidden = !!o.hidden;
  if (Object.prototype.hasOwnProperty.call(o, "hot")) p.hot = !!o.hot;
  ["nameAr", "nameEn", "descAr", "descEn", "useAr", "useEn", "skinAr", "skinEn", "brand", "cat", "sku", "em"].forEach((k) => {
    if (o[k] != null && o[k] !== "") p[k] = o[k];
  });
  const rem = {};
  (o.removedImgs || []).forEach((u) => { rem[normImgPath(u)] = 1; });
  if (Array.isArray(o.imgs) && o.imgs.filter(Boolean).length) {
    /* non-empty override gallery wins; an empty array never wipes (wipe guard) */
    p.imgs = o.imgs.map((u) => String(u || "").trim()).filter(Boolean).slice(0, 6);
  } else if (o.removedImgs && o.removedImgs.length) {
    p.imgs = (p.imgs || []).filter((u) => u && !rem[normImgPath(u)]);
  }
});

const products = mergedProducts.filter((p) => p && !p.hidden);
const base = "https://xmodyosef.github.io/naqa-om";
const outBarcode = path.join(root, "barcode");
const outP = path.join(root, "p");

function esc(s) {
  return String(s == null ? "" : s)
    .split("&").join("&" + "amp;")
    .split("<").join("&" + "lt;")
    .split(">").join("&" + "gt;")
    .split('"').join("&" + "quot;");
}

/* W-65: JSON-LD inside <script> must not let product copy break out of the
   script element (e.g. a name/description containing "</script>"). Escape
   <, > and & as unicode escapes — valid JSON, identical parsed value. */
function jsonLd(obj) {
  return JSON.stringify(obj)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

const RESERVED = new Set([
  "admin","order","panel","media","js","css","data","p","docs","scripts",
  "tmp",".github","index","store","clear-cache","products","barcode","logo.svg",
  "clear","artifacts"
]);

function slugOf(p) {
  return String((p && p.sku) || (p && p.id) || "").trim();
}

function thinRedirect(url) {
  return (
    "<!DOCTYPE html><html lang=\"ar\" dir=\"rtl\"><head><meta charset=\"UTF-8\"/>" +
    "<meta http-equiv=\"refresh\" content=\"0;url=" + url + "\"/>" +
    "<link rel=\"canonical\" href=\"" + url + "\"/>" +
    "<script>location.replace(" + JSON.stringify(url) + ");</script>" +
    "<title>…</title></head><body><p><a href=\"" + url + "\">انتقال</a></p></body></html>"
  );
}

function isProductPageDir(full) {
  const idx = path.join(full, "index.html");
  if (!fs.existsSync(idx)) return false;
  const head = fs.readFileSync(idx, "utf8").slice(0, 1200);
  return (
    (head.includes("schema.org") && head.includes("Product")) ||
    head.includes("location.replace") ||
    head.includes("http-equiv=\"refresh\"")
  );
}

/* Remove old full SEO pages from repo root (numeric / SKU folders only) */
for (const ent of fs.readdirSync(root)) {
  const full = path.join(root, ent);
  try {
    if (!fs.statSync(full).isDirectory()) continue;
    if (RESERVED.has(ent.toLowerCase())) continue;
    if (ent.startsWith(".")) continue;
    if (isProductPageDir(full)) {
      fs.rmSync(full, { recursive: true, force: true });
    }
  } catch (e) {}
}

/* AGENTS §29 guard: regeneration must not silently drop or retarget an
   existing p/ redirect. Compare the planned redirect map with what is on
   disk BEFORE deleting anything; abort unless the removal is explicit. */
function plannedRedirects() {
  const map = {};
  for (const p of products) {
    const slug = slugOf(p);
    if (!slug || RESERVED.has(slug.toLowerCase())) continue;
    const url = base + "/barcode/" + encodeURIComponent(slug) + "/";
    for (const leg of [slug, String(p.id)]) {
      if (leg) map[leg] = url;
    }
  }
  /* W-62: alias redirects are planned too */
  const coreSrc = fs.readFileSync(path.join(root, "js/core.js"), "utf8");
  const block = (coreSrc.match(/NAQA_SKU_ALIAS=\{([\s\S]*?)\};/) || [])[1] || "";
  for (const m of block.matchAll(/"([^"]+)":"([^"]+)"/g)) {
    map[m[1]] = base + "/barcode/" + encodeURIComponent(m[2]) + "/";
  }
  return map;
}

function existingRedirects() {
  const map = {};
  if (!fs.existsSync(outP)) return map;
  for (const leg of fs.readdirSync(outP)) {
    const idx = path.join(outP, leg, "index.html");
    if (!fs.existsSync(idx)) continue;
    const m = fs.readFileSync(idx, "utf8").match(/location\.replace\(("(?:[^"\\]|\\.)*")\)/);
    if (m) {
      try { map[leg] = JSON.parse(m[1]); } catch (e) {}
    }
  }
  return map;
}

(function guardRedirects() {
  const planned = plannedRedirects();
  const existing = existingRedirects();
  const lost = Object.keys(existing).filter(
    (leg) => !(leg in planned) || planned[leg] !== existing[leg]
  );
  if (!lost.length) return;
  const sample = lost.slice(0, 20).map(
    (leg) => "  p/" + leg + "/ -> " + existing[leg] + (leg in planned ? " (would become " + planned[leg] + ")" : " (would be removed)")
  );
  if (process.env.NAQA_SEO_ALLOW_REDIRECT_REMOVAL !== "1") {
    console.error(
      "SEO ABORT (AGENTS §29): regeneration would drop/retarget " + lost.length +
      " existing p/ redirect(s):\n" + sample.join("\n") +
      (lost.length > 20 ? "\n  … and " + (lost.length - 20) + " more" : "") +
      "\nNothing was deleted. If this removal is intended (e.g. a product was" +
      "\nhidden on purpose), re-run with NAQA_SEO_ALLOW_REDIRECT_REMOVAL=1."
    );
    process.exit(1);
  }
  console.warn("SEO: NAQA_SEO_ALLOW_REDIRECT_REMOVAL=1 — dropping/retargeting " + lost.length + " redirect(s):\n" + sample.join("\n"));
})();

/* Reset barcode/ and p/ */
if (fs.existsSync(outBarcode)) fs.rmSync(outBarcode, { recursive: true, force: true });
if (fs.existsSync(outP)) fs.rmSync(outP, { recursive: true, force: true });
fs.mkdirSync(outBarcode, { recursive: true });
fs.mkdirSync(outP, { recursive: true });

const urls = [base + "/"];
let fullCount = 0;
let redirCount = 0;

for (const p of products) {
  const name = p.nameAr || p.nameEn || "منتج";
  const nameEn = p.nameEn || p.nameAr || "Product";
  const desc = String(p.descAr || p.descEn || name).replace(/\s+/g, " ").trim().slice(0, 280);
  const imgPath = (p.imgs && p.imgs[0]) || null;
  const img = imgPath ? base + "/" + String(imgPath).replace(/^\//, "") : base + "/media/icons/icon-512.png";
  const slug = slugOf(p);
  if (!slug || RESERVED.has(slug.toLowerCase())) continue;

  const url = base + "/barcode/" + encodeURIComponent(slug) + "/";
  const storeUrl = base + "/?sku=" + encodeURIComponent(slug);
  const price = Number(p.price) || 0;
  const brand = p.brand || "Naqa";
  const ld = {
    "@context": "https://schema.org",
    "@type": "Product",
    name,
    description: desc,
    image: img,
    sku: p.sku || String(p.id),
    brand: { "@type": "Brand", name: brand },
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "OMR",
      price: price.toFixed(3),
      availability: Number(p.stock) === 0 ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition"
    }
  };

  const dir = path.join(outBarcode, slug);
  fs.mkdirSync(dir, { recursive: true });
  const html =
    "<!DOCTYPE html>\n<html lang=\"ar\" dir=\"rtl\">\n<head>\n" +
    "<meta charset=\"UTF-8\" />\n" +
    "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />\n" +
    "<title>" + esc(name) + " | نقاء</title>\n" +
    "<meta name=\"description\" content=\"" + esc(desc) + "\" />\n" +
    "<link rel=\"canonical\" href=\"" + esc(url) + "\" />\n" +
    "<link rel=\"alternate\" hreflang=\"ar-OM\" href=\"" + esc(url) + "\" />\n" +
    "<link rel=\"alternate\" hreflang=\"ar\" href=\"" + esc(url) + "\" />\n" +
    "<link rel=\"alternate\" hreflang=\"x-default\" href=\"" + esc(url) + "\" />\n" +
    "<meta property=\"og:type\" content=\"product\" />\n" +
    "<meta property=\"og:title\" content=\"" + esc(name) + "\" />\n" +
    "<meta property=\"og:description\" content=\"" + esc(desc) + "\" />\n" +
    "<meta property=\"og:url\" content=\"" + esc(url) + "\" />\n" +
    "<meta property=\"og:image\" content=\"" + esc(img) + "\" />\n" +
    "<script type=\"application/ld+json\">" + jsonLd(ld) + "</script>\n" +
    "<style>\n" +
    "body{margin:0;font-family:system-ui,\"Noto Kufi Arabic\",Tahoma,sans-serif;background:#fdf8f6;color:#1f1a17;line-height:1.6}\n" +
    ".wrap{max-width:720px;margin:0 auto;padding:20px 16px 48px}\n" +
    "a{color:#8d3048;font-weight:700}\n" +
    ".card{background:#fff;border:1px solid #efe4df;border-radius:18px;padding:16px;box-shadow:0 10px 30px rgba(50,30,25,.06)}\n" +
    "img.hero{width:100%;max-height:420px;object-fit:contain;border-radius:14px;background:#f7f0ea}\n" +
    "h1{font-size:1.35rem;margin:12px 0 6px}\n" +
    ".meta{color:#6b625c;font-size:.9rem}\n" +
    ".price{font-size:1.25rem;font-weight:800;color:#8d3048;margin:10px 0}\n" +
    ".btn{display:inline-block;margin-top:14px;background:#8d3048;color:#fff;padding:12px 18px;border-radius:999px;text-decoration:none}\n" +
    ".btn-ghost{display:inline-block;margin-top:10px;color:#8d3048;font-weight:700;text-decoration:none}\n" +
    ".buy-bar{position:fixed;left:0;right:0;bottom:0;z-index:50;display:flex;align-items:center;gap:10px;\n" +
    "padding:12px 14px calc(12px + env(safe-area-inset-bottom,0px));background:rgba(255,255,255,.97);\n" +
    "border-top:1px solid #efe4df;box-shadow:0 -8px 24px rgba(50,30,25,.1)}\n" +
    ".buy-bar .buy-price{font-weight:800;color:#8d3048;font-size:1.05rem;min-width:5.5rem}\n" +
    ".buy-bar .buy-qty{display:flex;align-items:center;gap:6px;border:1px solid #efe4df;border-radius:12px;padding:4px}\n" +
    ".buy-bar .buy-qty button{width:32px;height:32px;border:0;border-radius:8px;background:#f7f0ea;font-weight:800;font-size:1.1rem}\n" +
    ".buy-bar .buy-qty span{min-width:1.5rem;text-align:center;font-weight:700}\n" +
    ".buy-bar .buy-add{flex:1;padding:12px 14px;border:0;border-radius:14px;background:#8d3048;color:#fff;font-weight:800}\n" +
    "body{padding-bottom:88px}\n" +
    ".muted{color:#6b625c;font-size:.85rem;margin-top:18px}\n" +
    "</style>\n</head>\n<body>\n" +
    "<div class=\"wrap\">\n" +
    "  <p><a href=\"" + base + "/\">← نقاء</a> · <span class=\"meta\">" + esc(brand) + "</span></p>\n" +
    "  <div class=\"card\">\n" +
    "    <img class=\"hero\" src=\"" + esc(img) + "\" alt=\"" + esc(name) + "\" width=\"720\" height=\"720\" />\n" +
    "    <h1>" + esc(name) + "</h1>\n" +
    "    <p class=\"meta\">" + esc(nameEn) + " · " + esc(slug) + "</p>\n" +
    "    <p class=\"price\">" + price.toFixed(3) + " ر.ع <span class=\"meta\">شامل الضريبة ٥٪</span></p>\n" +
    "    <p>" + esc(desc) + "</p>\n" +
    "    <a class=\"btn\" href=\"" + esc(storeUrl) + "\">افتحي في المتجر</a>\n" +
    "  </div>\n" +
    "  <p class=\"muted\">نقاء · عناية ومكياج · توصيل داخل عُمان · طلب واتساب</p>\n" +
    "</div>\n" +
    "<div class=\"buy-bar\" id=\"buyBar\" role=\"region\" aria-label=\"شراء\">\n" +
    "  <div class=\"buy-price\">" + price.toFixed(3) + " ر.ع</div>\n" +
    "  <div class=\"buy-qty\" aria-label=\"الكمية\">\n" +
    "    <button type=\"button\" id=\"qtyMinus\" aria-label=\"تقليل\">−</button>\n" +
    "    <span id=\"qtyVal\">1</span>\n" +
    "    <button type=\"button\" id=\"qtyPlus\" aria-label=\"زيادة\">+</button>\n" +
    "  </div>\n" +
    "  <button type=\"button\" class=\"buy-add\" id=\"buyAdd\">أضيفي للسلة</button>\n" +
    "</div>\n" +
    "<script>(function(){\n" +
    "var id=" + JSON.stringify(Number(p.id) || 0) + ",sku=" + JSON.stringify(String(slug)) + ",\n" +
    "price=" + JSON.stringify(Number(price) || 0) + ",qty=1,base=" + JSON.stringify(base) + ";\n" +
    "function setQ(n){qty=Math.max(1,Math.min(20,n|0));var e=document.getElementById('qtyVal');if(e)e.textContent=String(qty)}\n" +
    "document.getElementById('qtyMinus').onclick=function(){setQ(qty-1)};\n" +
    "document.getElementById('qtyPlus').onclick=function(){setQ(qty+1)};\n" +
    "document.getElementById('buyAdd').onclick=function(){\n" +
    "  if(!id){location.href=base+'/?sku='+encodeURIComponent(sku);return}\n" +
    "  var cart=[];try{cart=JSON.parse(localStorage.getItem('naqa_cart')||'[]');if(!Array.isArray(cart))cart=[]}catch(e){cart=[]}\n" +
    "  var found=false;for(var i=0;i<cart.length;i++){if(Number(cart[i].id)===Number(id)){cart[i].qty=(Number(cart[i].qty)||0)+qty;found=true;break}}\n" +
    "  if(!found)cart.push({id:Number(id),qty:qty,sku:sku,price:price});\n" +
    "  try{localStorage.setItem('naqa_cart',JSON.stringify(cart))}catch(e){}\n" +
    "  location.href=base+'/?sku='+encodeURIComponent(sku);\n" +
    "};\n" +
    "})();<\/script>\n" +
    "</body>\n</html>\n";
  fs.writeFileSync(path.join(dir, "index.html"), html);
  fullCount++;
  urls.push(url);

  /* legacy /p/SKU/ and /p/id/ only → barcode (root stays clean — no /{SKU}/ folders) */
  const redir = thinRedirect(url);
  for (const leg of [slug, String(p.id)]) {
    if (!leg) continue;
    const ld2 = path.join(outP, leg);
    fs.mkdirSync(ld2, { recursive: true });
    fs.writeFileSync(path.join(ld2, "index.html"), redir);
    redirCount++;
  }
}

/* W-62: SKU aliases keep old barcode URLs alive after a correction.
   Reads NAQA_SKU_ALIAS from js/core.js; each alias gets thin redirects
   under barcode/<alias>/ and p/<alias>/ → the current barcode page. */
{
  const coreSrc = fs.readFileSync(path.join(root, "js/core.js"), "utf8");
  const block = (coreSrc.match(/NAQA_SKU_ALIAS=\{([\s\S]*?)\};/) || [])[1] || "";
  const aliasPairs = [...block.matchAll(/"([^"]+)":"([^"]+)"/g)];
  const seenAlias = new Set();
  for (const m of aliasPairs) {
    const from = m[1], to = m[2];
    if (!from || !to || seenAlias.has(from)) continue;
    seenAlias.add(from);
    const target = base + "/barcode/" + encodeURIComponent(to) + "/";
    const redir = thinRedirect(target);
    for (const baseDir of [outBarcode, outP]) {
      const d = path.join(baseDir, from);
      fs.mkdirSync(d, { recursive: true });
      fs.writeFileSync(path.join(d, "index.html"), redir);
      redirCount++;
    }
  }
}

/* W-69: sitemap lastmod — product pages use their override updatedAt
   when known; everything else uses the build date (pages are snapshots
   regenerated at build time). */
const buildDate = new Date().toISOString().slice(0, 10);
const lastmodByUrl = {};
for (const p of products) {
  const o = ovMap[String(p.id)] || {};
  const ts = o.updatedAt ? new Date(o.updatedAt) : null;
  lastmodByUrl[base + "/barcode/" + encodeURIComponent(slugOf(p)) + "/"] =
    ts && !isNaN(ts) ? ts.toISOString().slice(0, 10) : buildDate;
}
let sm = '<?xml version="1.0" encoding="UTF-8"?>\n';
sm += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
urls.forEach(function (u, i) {
  const prio = i === 0 ? "1.0" : "0.7";
  const freq = i === 0 ? "daily" : "weekly";
  sm += "  <url>\n    <loc>" + u + "</loc>\n    <lastmod>" + (lastmodByUrl[u] || buildDate) + "</lastmod>\n    <changefreq>" + freq + "</changefreq>\n    <priority>" + prio + "</priority>\n  </url>\n";
});
sm += "</urlset>\n";
fs.writeFileSync(path.join(root, "sitemap.xml"), sm);

/* pointer readme */
fs.writeFileSync(
  path.join(outBarcode, "README.md"),
  "# barcode/\n\nصفحات SEO للمنتجات (صفحة لكل SKU/باركود).\n\n- الرابط العام: `/barcode/{SKU}/`\n- التوجيهات القديمة: `/{SKU}/` و `/p/{SKU}/` → هنا\n- لا تحذفي هذا المجلد يدوياً — يُبنى بـ `node scripts/build-seo-pages.js`\n"
);

console.log(
  "SEO OK: full pages in barcode/ =",
  fullCount,
  "| redirects =",
  redirCount,
  "| sitemap urls =",
  urls.length,
  "| overrides applied =",
  ovApplied,
  "| prices changed by overrides =",
  ovPriceChanged
);
