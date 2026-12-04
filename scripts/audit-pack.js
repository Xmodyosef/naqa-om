// audit-pack.js — one-command repo audit: sizes, duplicate globals,
// dead functions (IIFE-safe), git hotspots. Report only; deletes nothing.
// Gates live in scripts/verify-data.js and reuse the collectors below.
// Run: node scripts/audit-pack.js
"use strict";
const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const ROOT = path.join(__dirname, "..");

// Store global scope = bundle sources (same list as scripts/build-store.sh)
// plus hero-swipe.js, which loads after the bundle into the same scope.
const STORE_SCOPE = [
  "js/config.js", "js/scroll-lock.js", "js/theme.js", "js/brands-logos.js",
  "js/core.js", "js/features/wish-concerns.js", "js/features/catalogs.js",
  "js/features/bundles.js", "js/features/reviews.js", "js/features/quiz.js",
  "js/features/boot.js", "data/oman-areas.js", "js/extras.js",
  "js/render/cards.js", "js/render/main.js", "js/sheet/carousel.js",
  "js/sheet/panel.js", "js/cart.js", "js/a11y.js", "js/app.js",
  "js/hero-swipe.js",
];

// Reference corpus for dead-code checks: scope files + shells + scripts,
// so helpers used only by tests/builders are not flagged.
function referenceCorpus() {
  const parts = STORE_SCOPE.map((f) => read(f));
  for (const f of ["index.html", "admin.html", "store.html", "panel.html", "order.html"]) {
    if (fs.existsSync(path.join(ROOT, f))) parts.push(read(f));
  }
  for (const f of fs.readdirSync(path.join(ROOT, "scripts"))) {
    // audit-pack.js itself is excluded: its allowlists name the dead
    // functions, which would mask them as referenced.
    if (f.endsWith(".js") && f !== "audit-pack.js") parts.push(read("scripts/" + f));
  }
  return parts.join("\n");
}

function read(f) {
  return fs.readFileSync(path.join(ROOT, f), "utf8");
}

// Top-level (column 0) function declarations per file.
// Function expressions — including named IIFEs such as
// `(function installAuto(){...})()` — never match this pattern,
// so self-invoking code is excluded from dead/duplicate analysis by design.
function collectDefinitions() {
  const defs = new Map(); // name -> [files]
  for (const f of STORE_SCOPE) {
    const text = read(f);
    const re = /^function\s+([A-Za-z_$][\w$]*)\s*\(/gm;
    let m;
    while ((m = re.exec(text)) !== null) {
      if (!defs.has(m[1])) defs.set(m[1], []);
      defs.get(m[1]).push(f);
    }
  }
  return defs;
}

function collectDuplicates() {
  const out = [];
  for (const [name, files] of collectDefinitions()) {
    if (files.length > 1) out.push({ name, files });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

function collectDead() {
  const corpus = referenceCorpus();
  const out = [];
  for (const [name, files] of collectDefinitions()) {
    const refs = (corpus.match(new RegExp("\\b" + name + "\\b", "g")) || []).length;
    if (refs <= 1) out.push({ name, file: files[0] });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

// Known duplicate kept deliberately until its scheduled cleanup.
// Gate: any duplicate NOT listed here fails verify-data.
const DUPLICATE_ALLOW = {
  heroSwipeHTML:
    "hero-swipe.js copy wins (loads after bundle); catalogs.js copy removed later within R after behavior comparison",
};

// Baseline of currently-unreferenced helpers (measured 2026-12-04).
// Gate: any dead function NOT listed here fails verify-data; entries that
// stop being dead are reported as stale so the baseline can shrink.
const DEAD_ALLOW = {
  cartGrand: "js/cart.js — unused total helper",
  catalogThumbHTML: "js/features/catalogs.js — unused thumb builder",
  deliveryFee: "js/cart.js — unused fee helper",
  hasArabic: "js/features/reviews.js — unused language check",
  naqaSkuType: "js/core.js — W-62 SKU classifier kept for admin/tests",
  naqaStartCampRails: "js/features/catalogs.js — unused rails starter",
  productHash: "js/core.js — unused hash helper",
  refreshSocialProof: "js/features/bundles.js — unused social-proof refresh",
  shelfBanner: "js/render/cards.js — unused banner builder",
  vatChip: "js/render/cards.js — unused VAT chip",
  vatNoteHTML: "js/core.js — unused VAT note",
};

function dirStats(dir) {
  let files = 0, bytes = 0, lines = 0;
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else {
        files++;
        const buf = fs.readFileSync(p);
        bytes += buf.length;
        lines += buf.toString("utf8").split("\n").length;
      }
    }
  };
  walk(path.join(ROOT, dir));
  return { files, bytes, lines };
}

function largestSources(limit) {
  const rows = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, e.name);
      if (e.isDirectory()) walk(p);
      else if (/\.(js|css|html|md)$/.test(e.name) && !/\.min\.(js|css)$/.test(e.name)) {
        const text = fs.readFileSync(p, "utf8");
        rows.push({ file: path.relative(ROOT, p), lines: text.split("\n").length, bytes: text.length });
      }
    }
  };
  for (const d of ["js", "css", "scripts", "docs"]) walk(path.join(ROOT, d));
  return rows.sort((a, b) => b.lines - a.lines).slice(0, limit);
}

function hotspots(limit) {
  try {
    const out = execSync("git log --name-only --pretty=format: -n 300", { cwd: ROOT, encoding: "utf8" });
    const counts = new Map();
    for (const line of out.split("\n")) {
      const f = line.trim();
      if (f && !f.startsWith("barcode/") && !f.startsWith("p/")) counts.set(f, (counts.get(f) || 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit);
  } catch {
    return [];
  }
}

function report() {
  const kb = (n) => (n / 1024).toFixed(1) + " KB";
  console.log("== audit-pack ==");
  console.log("\n-- sizes by directory --");
  for (const d of ["js", "css", "data", "scripts", "docs"]) {
    const s = dirStats(d);
    console.log(`${d}/  files=${s.files} lines=${s.lines} size=${kb(s.bytes)}`);
  }
  console.log("\n-- runtime bundles --");
  for (const f of ["js/store.min.js", "css/store.min.css", "data/products.min.js", "data/products.detail.json", "data/products.admin.min.js"]) {
    if (fs.existsSync(path.join(ROOT, f))) console.log(`${f}  ${kb(fs.statSync(path.join(ROOT, f)).size)}`);
  }
  console.log("\n-- largest sources (lines) --");
  for (const r of largestSources(15)) console.log(`${String(r.lines).padStart(6)}  ${r.file}`);
  console.log("\n-- duplicate top-level functions (store scope) --");
  const dups = collectDuplicates();
  if (!dups.length) console.log("(none)");
  for (const d of dups) console.log(`${d.name}  ${d.files.join(", ")}${DUPLICATE_ALLOW[d.name] ? "  [allowlisted]" : "  [NEW]"}`);
  console.log("\n-- dead functions (IIFE-safe; refs==1) --");
  const dead = collectDead();
  if (!dead.length) console.log("(none)");
  for (const d of dead) console.log(`${d.name}  ${d.file}${DEAD_ALLOW[d.name] ? "  [baseline]" : "  [NEW]"}`);
  console.log("\n-- git hotspots (last 300 commits) --");
  for (const [f, c] of hotspots(15)) console.log(`${String(c).padStart(4)}  ${f}`);
}

if (require.main === module) report();

module.exports = { collectDuplicates, collectDead, DUPLICATE_ALLOW, DEAD_ALLOW, STORE_SCOPE };
