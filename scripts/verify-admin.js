#!/usr/bin/env node
"use strict";
/**
 * Automated checks for Naqa admin panel (no browser).
 * Run: node scripts/verify-admin.js
 */
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const root = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
let fail = 0;
const assert = (c, m) => {
  if (!c) { console.error("FAIL", m); fail++; }
  else console.log("PASS", m);
};

// 1) syntax of admin modules
const adminFiles = [
  "js/admin/core.js",
  "js/admin/app.js",
  "js/admin/firebase-gate.js",
  "js/admin/load-modules.js",
  "js/admin/products.js",
  "js/admin/orders.js",
  "js/admin/settings.js",
  "js/admin/finance.js",
  "js/admin/customers.js",
  "js/admin/reviews.js",
  "js/admin/dashboard.js",
  "js/admin/i18n.js",
  "js/firebase-config.js"
];
for (const f of adminFiles) {
  try {
    new Function(read(f));
    assert(true, "syntax " + f);
  } catch (e) {
    assert(false, "syntax " + f + " " + e.message);
  }
}

// 2) Auth FSM present
const gate = read("js/admin/firebase-gate.js");
assert(gate.includes("function renderAuthUI"), "auth FSM renderAuthUI");
assert(gate.includes('state === "booting"') || gate.includes('state === "booting"') || gate.includes('"booting"'), "auth state booting");
assert(gate.includes('"guest"') && gate.includes('"open"'), "auth states guest+open");
assert(gate.includes("FAST PATH") || gate.includes("uidAllowed"), "sync UID fast path");
assert(gate.includes("tools").hidden !== undefined || gate.includes('tools.hidden = false') || gate.includes('tools) tools.hidden = false'), "open unhides tools");
assert(/tools\.hidden\s*=\s*false/.test(gate), "tools.hidden=false in gate");

// 3) No PIN login path
assert(!/A\.PIN\s*=/.test(read("js/admin/core.js")), "no A.PIN assignment");
assert(!gate.includes("doPinLogin") && !gate.includes("pinGo"), "gate has no PIN login");

// 4) Dead i18n keys gone
function loadDict(lang) {
  const code = read(`js/admin/i18n/dict-${lang}.js`);
  const m = code.match(new RegExp(`A\\.I18N\\["${lang}"\\]\\s*=\\s*(\\{[\\s\\S]*\\});`));
  if (!m) throw new Error("dict " + lang);
  const dict = JSON.parse(m[1]);
  for (const src of [code, read("js/admin/i18n.js")])
    for (const a of src.matchAll(new RegExp(`A\\.I18N\\["${lang}"\\]\\["([^"]+)"\\]\\s*=\\s*("(?:[^"\\\\]|\\\\.)*");`, "g")))
      dict[a[1]] = JSON.parse(a[2]);
  return dict;
}
const ar = loadDict("ar");
const en = loadDict("en");

const DEAD = ["pinFirst","pinGo","pinPh","pinBad","setPin","setTok","tokSaved","needTok","hideNeedTok","setNewPin"];
DEAD.forEach((k) => {
  assert(!(k in ar), "ar free of dead key " + k);
  assert(!(k in en), "en free of dead key " + k);
});
assert(Object.keys(ar).length === Object.keys(en).length, "i18n key count parity");
const missingEn = Object.keys(ar).filter((k) => !(k in en));
const missingAr = Object.keys(en).filter((k) => !(k in ar));
assert(!missingEn.length, "no AR-only keys " + missingEn.slice(0, 5).join(","));
assert(!missingAr.length, "no EN-only keys " + missingAr.slice(0, 5).join(","));
assert(ar.pinLead && !/رمز.*جوال/.test(ar.pinLead), "pinLead is welcome not PIN device msg");

// 5) Hide product path
const prod = read("js/admin/products.js");

// 15) F-08: no missing i18n keys, t() contract, focusout not stacked
{
  const F08_KEYS = ["o_waImportPh","o_waImportGo","o_waImportDone","o_waImportNone","o_pdfGross","impConfirm","impCancelled","fb_needEmail","fb_resetNeutral","fb_timeout"];
  F08_KEYS.forEach((k) => {
    assert(typeof ar[k] === "string" && ar[k].length > 0 && typeof en[k] === "string" && en[k].length > 0, "F-08 key in both dicts " + k);
  });
  // every literal translation key used in admin sources exists in both dicts
  const used = new Set();
  const adminSrc = fs.readdirSync(path.join(root, "js/admin"))
    .filter((f) => f.endsWith(".js") && f !== "buttons.bundle.js" && f !== "i18n.js")
    .map((f) => "js/admin/" + f)
    .concat(fs.readdirSync(path.join(root, "js/admin/buttons")).filter((f) => f.endsWith(".js")).map((f) => "js/admin/buttons/" + f));
  for (const f of adminSrc) {
    const src = read(f);
    for (const m of src.matchAll(/(?:A\.t|pdfLbl|(?<![\w$.])t)\("([A-Za-z][A-Za-z0-9_]*)"/g)) used.add(m[1]);
  }
  const missingUsed = [...used].filter((k) => !k.endsWith("_") && (!(k in ar) || !(k in en)));
  assert(missingUsed.length === 0, "F-08 every used admin i18n key exists AR+EN" + (missingUsed.length ? " missing: " + missingUsed.join(",") : " (" + used.size + " keys)"));
  // t() contract: missing key -> "" (fallbacks stay alive), never the raw key
  const sb = { window: { NaqaAdmin: { I18N: { ar, en } } }, localStorage: { getItem: () => null } };
  vm.createContext(sb);
  vm.runInContext(read("js/admin/i18n.js"), sb);
  const A = sb.window.NaqaAdmin;
  assert(A.t("no_such_key_f08") === "", "F-08 A.t missing key returns empty, not raw key");
  assert(A.t("no_such_key_f08", "بديل") === "بديل", "F-08 A.t missing key returns explicit fallback");
  assert(A.t("o_waImportGo") === ar.o_waImportGo, "F-08 A.t resolves AR");
  A.lang = "en";
  assert(A.t("o_waImportGo") === en.o_waImportGo, "F-08 A.t resolves EN");
  assert(A.statusLabel("nope") === "", "F-08 statusLabel unknown status is empty for || fallback");
  // focusout handler is stored and removed before re-adding (no stacking)
  assert(prod.includes("list._naqaProdFocus = onListFocusOut")
    && prod.includes('list.removeEventListener("focusout", list._naqaProdFocus, true)')
    && (prod.match(/addEventListener\("focusout"/g) || []).length === 1,
    "F-08 focusout listener stored + removed, single registration site");
}
assert(prod.includes("data-hide") || prod.includes("toggleHide") || prod.includes("p_hide"), "hide control present");
assert(prod.includes("syncOverridesCloud") || prod.includes("publishLive"), "hide/save syncs cloud");

// 6) Catalog split performance
assert(fs.existsSync(path.join(root, "data/products.min.js")), "store cards products.min.js");
assert(fs.existsSync(path.join(root, "data/products.detail.json")), "lazy products.detail.json");
assert(fs.existsSync(path.join(root, "data/products.admin.min.js")), "admin full products.admin.min.js");
const cardsKB = fs.statSync(path.join(root, "data/products.min.js")).size / 1024;
const fullKB = fs.statSync(path.join(root, "data/products.admin.min.js")).size / 1024;
assert(cardsKB < 120, "cards payload < 120KB (got " + cardsKB.toFixed(1) + ")");
assert(fullKB > cardsKB, "admin full larger than cards");
assert(read("js/core.js").includes("naqaMergeProductDetails"), "store merge helper");
assert(read("js/app.js").includes("products.detail.json"), "store loads detail lazily");
assert(read("js/admin/load-modules.js").includes("products.admin.min.js"), "admin loads full catalog");

// 7) Admin catalog loadable
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(read("data/products.admin.min.js"), ctx);
const P = ctx.window.NAQA_PRODUCTS;
assert(Array.isArray(P) && P.length >= 100, "admin catalog products count");
assert(P.every((p) => p.stock != null), "admin products have stock");

// 8) Hold-to-cancel path: orders.js renders the hold button and calls
// A.holdToCancelOrder (core.js), which restores stock via i18n.js. No order deletion.
const ordersJs = read("js/admin/orders.js");
const coreJs = read("js/admin/core.js");
const i18nJs = read("js/admin/i18n.js");
assert(
  ordersJs.includes("data-st-pick") &&
  ordersJs.includes("data-hold-cancel") &&
  ordersJs.includes("holdToCancelOrder") &&
  coreJs.includes("A.holdToCancelOrder") &&
  coreJs.includes("restoreStockForOrder") &&
  i18nJs.includes("A.restoreStockForOrder"),
  "orders cancel path confirms and restores stock"
);

// 9) settings no GitHub token field prompt as primary
const settings = read("js/admin/settings.js");
assert(!/contents:write/.test(settings), "settings no contents:write prompt");
assert(settings.includes("fbSignOut") || settings.includes("signOut") || settings.includes("setOut"), "settings has sign out");

// 10) admin.html structure
const html = read("admin.html");
assert(html.includes('id="authBoot"'), "authBoot element");
assert(html.includes('id="tools"'), "tools shell");
assert(html.includes("firebase-gate.js"), "loads firebase-gate");
assert(html.includes("load-modules.js"), "loads load-modules");


// esc must neutralize quotes used in attribute context
const escSrc = read("js/admin/core.js");
assert(/split\("'"\)\.join\("&#39;"\)/.test(escSrc) || escSrc.includes("&#39;"), "A.esc escapes single quotes");
assert(escSrc.includes('&" + "gt;') || escSrc.includes("gt;"), "A.esc escapes >");
assert(read("js/admin/load-modules.js").includes("Promise.all"), "modules phase parallel Promise.all");
assert(read("js/admin/i18n.js").includes("p_add"), "applyChrome sets p_add");
assert(read("admin.html").includes('data-i18n="p_add"'), "add product i18n attr");
assert(read("js/admin/i18n.js").includes('A.t("o_waOpen")')
  && read("js/admin/i18n/dict-ar.js").includes('"o_waOpen"')
  && read("js/admin/i18n/dict-en.js").includes('"o_waOpen"'), "wa orders i18n wiring");

// 11) W-23a: admin gate opens by Firestore-rules UID only, fail-closed
const gate23 = read("js/admin/firebase-gate.js");
assert(!/allowedEmail\(user\)/.test(gate23), "W-23a gate has no email-hash open path");
assert(gate23.includes("fb_uidNotAllowed"), "W-23a gate rejects non-UID users with fb_uidNotAllowed");
assert(/return false; \/\* fail-closed/.test(gate23), "W-23a uidAllowed fail-closed");
assert(read("js/admin/i18n/dict-ar.js").includes('"fb_uidNotAllowed"')
  && read("js/admin/i18n/dict-en.js").includes('"fb_uidNotAllowed"'), "W-23a fb_uidNotAllowed in both dicts");
{
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(read("js/firebase-config.js"), sandbox);
  const isAdmin = sandbox.window.naqaIsAdminUid;
  const listed = (sandbox.window.NAQA_ADMIN_UIDS || [])[0];
  assert(typeof isAdmin === "function" && isAdmin(listed) === true, "W-23a naqaIsAdminUid accepts listed UID");
  assert(isAdmin("not-a-listed-uid") === false, "W-23a naqaIsAdminUid rejects unlisted UID");
  assert(isAdmin("") === false, "W-23a naqaIsAdminUid rejects empty UID");
  sandbox.window.NAQA_ADMIN_UIDS = [];
  assert(isAdmin(listed) === false, "W-23a naqaIsAdminUid fail-closed on empty list");
}

// 12) Reviews inbox unfreeze (deep audit 2 §4.1): newest-first + delete-after-merge
const reviewsJs = read("js/admin/reviews.js");
assert(reviewsJs.includes('orderBy("at", "desc")'), "inbox query orders newest first");
assert(!/collection\("naqa_inbox"\)\.limit\(80\)/.test(reviewsJs), "inbox query is not bare limit(80)");
assert(/mergedRefs/.test(reviewsJs) && /ref\.delete\(\)/.test(reviewsJs), "inbox docs deleted after merge");

// 13) Visible sync status (deep audit 2 §4.2): orders + store settings
const cloudOrdersJs = read("js/admin/cloud-orders.js");
assert(cloudOrdersJs.includes("A.paintOrdersSyncStatus"), "orders sync status painter present");
assert((cloudOrdersJs.match(/setOrdersSync\(/g) || []).length >= 8, "orders sync state set on pull/push paths");
assert(html.includes('id="ordersSyncStatus"'), "orders tab has sync status line");
assert(settings.includes("settingsOrdersSync"), "settings sync card shows orders sync state");
assert(settings.includes("sync_store_local") && settings.includes("sync_store_ok"), "store save reports cloud result honestly");
assert(!settings.includes("الرقم مربوط بالموقع والطلبات.\""), "no unconditional linked-to-site claim");
["sync_orders_ok", "sync_orders_err", "sync_orders_wait", "sync_orders_empty", "sync_store_ok", "sync_store_local"].forEach((k) => {
  assert(k in ar && k in en, "sync dict key both langs " + k);
});

// 14) Bag size guard (deep audit 2 §6.1): warn >=80%, block >=95% of 1MiB
assert(coreJs.includes("A.bagGuard") && coreJs.includes("1048576"), "bag guard helper with 1MiB limit in core");
assert(cloudOrdersJs.includes('bagGuard("orders_private"'), "orders bag guarded before write");
assert(reviewsJs.includes('bagGuard("reviews"'), "reviews bag guarded before write");
assert(cloudOrdersJs.includes('"too_large"') || cloudOrdersJs.includes("'too_large'"), "orders over-limit write blocked with state");
["bag_warn", "bag_block"].forEach((k) => {
  assert(k in ar && k in en, "bag dict key both langs " + k);
});
{
  // functional check of the guard math in isolation
  const sandbox = { window: {}, localStorage: { getItem: () => "[]" }, document: { getElementById: () => null } };
  vm.createContext(sandbox);
  try { vm.runInContext(coreJs, sandbox); } catch (e) { /* later core sections need DOM */ }
  const A = sandbox.window.NaqaAdmin;
  if (A && A.bagGuard) {
    assert(A.bagGuard("x", { list: [] }).level === "ok", "bag guard ok for small payload");
    assert(A.bagGuard("x", { list: ["a".repeat(900000)] }).level === "warn", "bag guard warns at >=80%");
    assert(A.bagGuard("x", { list: ["a".repeat(1010000)] }).level === "block", "bag guard blocks at >=95%");
  } else {
    assert(false, "bag guard loadable in sandbox");
  }
}



// 15) F-02: save-link import reprices from the catalog, never trusts the link
["o_waImportDone", "o_waImportNone", "o_waImportWarn", "o_importPriceFlag"].forEach((k) => {
  assert(k in ar && k in en, "F-02 import dict key both langs " + k);
});
{
  const sandbox = {
    document: { getElementById: () => null },
    localStorage: { getItem: () => "[]", setItem: () => {} },
    console, setTimeout, clearTimeout, atob, btoa, escape, unescape,
    DELIVERY_FEE: 2, COD_FEE: 1.5, FREE_SHIP_MIN: 30, VAT_RATE: 0.05, ORDERS_CAP: 2000
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  sandbox.NaqaAdmin = {
    products: [
      { id: 2, sku: "S2", nameAr: "P2ar", nameEn: "P2", price: 5.7, taxMode: "vat5" },
      { id: 9, sku: "S9", nameAr: "P9ar", nameEn: "P9", price: 40, taxMode: "exempt" }
    ],
    overrides: { "2": { price: 3 } },
    lang: "ar", orders: [],
    merged: (prod) => Object.assign({}, prod, sandbox.NaqaAdmin.overrides[String(prod.id)] || {}),
    t: (k) => (k === "o_importPriceFlag" ? "FLAG" : k),
    normalizeStatus: (st) => st || "new",
    saveOrders: () => {}
  };
  vm.runInContext(cloudOrdersJs, sandbox);
  const A = sandbox.NaqaAdmin;
  const link = (o) => "order.html#" + Buffer.from(JSON.stringify(o), "utf8").toString("base64");
  // tampered link: claimed 0.1 x99, total 1 -> repriced to override 3, qty capped 20
  const bad = A.orderFromSaveLink(link({ id: "NQ-T", n: "x", p: "91234567", pay: "cod", del: 0, cod: 0, sub: 9.9, tot: 1, its: [{ i: 2, q: 99, pr: 0.1, s: "S2" }] }));
  assert(bad.items[0].price === 3, "F-02 tampered line repriced from catalog+override");
  assert(bad.items[0].qty === 20, "F-02 qty capped at 20");
  assert(bad.subtotal === 60 && bad.total === 61.5, "F-02 totals recomputed, claimed total ignored");
  assert(bad.importWarnings.includes("price") && bad.importWarnings.includes("total"), "F-02 mismatch flagged on order");
  assert(bad.claimedTotal === 1 && bad.note.includes("FLAG"), "F-02 claimed total kept for review, note flagged");
  // legit link at the override price passes untouched, no warnings
  const ok = A.orderFromSaveLink(link({ id: "NQ-OK", n: "x", p: "91234567", pay: "cod", del: 2, cod: 1.5, sub: 6, tot: 9.5, its: [{ i: 2, q: 2, pr: 3, s: "S2" }] }));
  assert(ok.total === 9.5 && !ok.importWarnings, "F-02 legit link imports clean");
  // unknown product: claimed price never enters totals
  const unk = A.orderFromSaveLink(link({ id: "NQ-U", n: "x", p: "91234567", pay: "transfer", del: 0, cod: 0, sub: 540, tot: 540, its: [{ i: 9, q: 1, pr: 40, s: "S9" }, { i: 999, q: 5, pr: 100, s: "ZZ" }] }));
  assert(unk.items[1].price === 0 && unk.total === 40, "F-02 unknown item priced 0, excluded from total");
  assert(unk.importWarnings.includes("unknown-item"), "F-02 unknown item flagged");
  // import flow surfaces the warned count for the admin message
  A.orders = [];
  const n = A.importWhatsAppOrdersText(link({ id: "NQ-I", n: "y", p: "91234567", pay: "cod", tot: 1, sub: 1, its: [{ i: 2, q: 1, pr: 0.5 }] }));
  assert(n === 1 && A._lastImportWarned === 1 && A.orders[0].total === 6.5, "F-02 import stores repriced total and warned count");
}

console.log(fail ? "\nFAILED " + fail : "\nALL ADMIN CHECKS PASSED");
process.exit(fail ? 1 : 0);
