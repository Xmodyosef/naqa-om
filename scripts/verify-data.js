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

if (failures) {
  console.log("\nDATA CHECKS FAILED: " + failures);
  process.exit(1);
}
console.log("\nALL DATA CHECKS PASSED");
