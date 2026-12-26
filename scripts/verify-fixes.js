#!/usr/bin/env node
"use strict";
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const root = path.join(__dirname, "..");
const read = (f) => fs.readFileSync(path.join(root, f), "utf8");
let fail = 0;
const assert = (c, m) => {
  if (!c) {
    console.error("FAIL", m);
    fail++;
  } else console.log("PASS", m);
};

// F-06: broken CSS selector lists, focusable closed drawer, admin fonts.
{
  const cssFiles = [];
  for (const dir of ["css/store", "css/admin"])
    for (const f of fs.readdirSync(path.join(root, dir)))
      if (f.endsWith(".css")) cssFiles.push(dir + "/" + f);
  const broken = cssFiles.filter((f) => /,\s*\n\s*(\n|\/\*)/.test(read(f)));
  assert(broken.length === 0, "F-06 no selector list ends in comma+blank/comment (" + broken.join(",") + ")");
  const cc = read("css/store/cart-chrome.css");
  assert(cc.includes("padding: 12px 14px 20px !important"), "F-06 brands-panel-body padding from its own rule");
  assert(/\.brands-tile\{[^}]*min-height: 0 !important;[^}]*overflow: hidden !important/.test(cc), "F-06 brands-tile min-height/overflow unconditional");
  assert(/\.drawer\{[^}]*visibility:hidden/.test(cc) && /\.drawer\.show\{[^}]*visibility:visible/.test(cc),
    "F-06 closed drawer visibility:hidden, open visible");
  assert(read("index.html").includes('aria-labelledby="cartTitle" inert'), "F-06 drawer starts inert");
  const cartJs = read("js/cart.js");
  assert(cartJs.includes('removeAttribute("inert")') && cartJs.includes('setAttribute("inert","")'),
    "F-06 openCart/closeCart toggle drawer inert");
  const adminCss = cssFiles.filter((f) => f.startsWith("css/admin/")).map(read).join("\n");
  assert(!/Kufi|Naskh/.test(adminCss) && adminCss.includes('"Noto Sans Arabic","IBM Plex Sans"'),
    "F-06 admin CSS uses DESIGN-LOCK fonts (loaded in admin.html)");
  assert(read("admin.html").includes("Noto+Sans+Arabic") && read("admin.html").includes("IBM+Plex+Sans"),
    "F-06 admin.html loads the locked fonts");
}

assert(read("js/core.js").includes("function naqaSelectCategory") && read("js/core.js").includes("naqaSafeDecode"), "W-27 unified nav/category/decode helpers");
assert(!read("js/app.js").includes("history.pushState") && !read("js/features/catalogs.js").includes("history.pushState"), "W-27 no direct history calls outside core");
assert(read("js/render/main.js").includes("naqaDigits") && read("js/render/main.js").includes("brandN === nq"), "W-26 search: Eastern digits + brand AND");
assert(read("js/core.js").includes('get("q")'), "W-26 ?q= search route");
assert(!read("index.html").includes('rel="manifest"') && read("index.html").includes("naqa_sw_retire_v5"), "W-25 explicit no-PWA: no manifest, single SW retirement key");
assert(read("js/firebase-config.js").includes("naqaInitAppCheck") && read("index.html").includes("firebase-app-check-compat"), "W-23b App Check client wired (key-gated)");
assert(read("firestore.rules").includes("request.app != null"), "W-23b rules carry the App Check enforcement line");
assert(read("js/render/cards.js").includes('class="card-media-link" href="') && read("js/render/cards.js").includes('class="card-name" href="'), "W-17 cards use real productHref links");
assert(read("js/app.js").includes("e.metaKey||e.ctrlKey"), "W-17 plain clicks intercepted, modified clicks keep link behavior");
assert(read("js/render/main.js").includes('typeof refreshFaqLang==="function") refreshFaqLang()'), "W-30 applyLang refreshes FAQ language");
/* W-24: version.txt is the single source for every cache key. */
{
  const version = read("version.txt").trim();
  const shellFiles = ["index.html", "admin.html", "store.html", "clear-cache.html", "panel.html", "css/admin.css", "js/admin/load-modules.js", "js/admin/i18n.js", "js/app.js"];
  const stale = [];
  for (const f of shellFiles) {
    const text = read(f);
    for (const m of text.matchAll(/\?v=(\d+\.\d+\.\d+)/g)) if (m[1] !== version) stale.push(f + " ?v=" + m[1]);
    for (const m of text.matchAll(/var (?:HERE|STORE_V|ADMIN_V|V) = "(\d+\.\d+\.\d+)"/g)) if (m[1] !== version) stale.push(f + " literal " + m[1]);
  }
  if (stale.length) console.error("W-24 stale cache keys:", stale.slice(0, 10).join(", "));
  assert(stale.length === 0, "W-24 every cache key equals version.txt (" + version + ")");
  assert(read("scripts/build-store.sh").includes("stamp-version.js"), "W-24 build stamps cache keys from version.txt");
}

{
  const ctx = { products: [{id:1,stock:2},{id:2,hidden:true},{id:3,stock:0},{id:4}], cart: [{id:1,qty:1},{id:"1",qty:5},{id:2,qty:1},{id:3,qty:1},{id:99,qty:1},{id:4,qty:0},{id:4,qty:2.7},null,{qty:3}], saveCart(){ ctx.saved = JSON.stringify(ctx.cart); } };
  vm.createContext(ctx);
  vm.runInContext(read("js/cart.js"), ctx);
  ctx.normalizeCart();
  assert(JSON.stringify(ctx.cart) === JSON.stringify([{id:1,qty:2},{id:4,qty:2}]), "W-28 cart normalized: merge, clamp, drop hidden/unknown/out-of-stock");
}
{
  const idx = read("index.html");
  const waLinks = [...idx.matchAll(/id="(waHero|waFooter|waFloat|dockWa)"[^>]*href="([^"]+)"/g)];
  assert(waLinks.length === 4 && waLinks.every(m => /^https:\/\/wa\.me\/\d+$/.test(m[2])), "W-32 WA links valid in static HTML before catalog loads");
}
assert(read("js/admin/finance.js").includes("sub = grand - del - cod + disc") && read("js/admin/finance.js").includes("f_netSales"), "W-37 VAT not subtracted twice; net+VAT shown");
assert(!read("js/firebase-config.js").includes("NAQA_ADMIN_EMAIL_HASHES") && read("js/admin/firebase-gate.js").includes("fb_resetNeutral"), "W-38 no email fingerprints; neutral reset");
assert(read("css/admin.css").includes("body.naqa-optimistic #tools"), "W-38 neutral shell CSS until UID proven");
assert(read("order.html").includes("payload validation") && read("order.html").includes("index.html?sku="), "W-39 order page validates payload; SKU + unit price + store links");
assert(read("js/core.js").includes("mergeOverridesVersioned") && read("js/cloud-overrides.js").includes("__naqaOvBootPromise"), "W-61 overrides version priority + single cloud tick");
assert(read("js/hero-swipe.js").includes('firstImg ? "eager" : "lazy"') && read("js/hero-swipe.js").includes('setAttribute("inert"'), "W-29 hero eager first only; clones inert");
assert(read("js/render/main.js").includes("__naqaGridSig") && read("js/sheet/panel.js").includes("_keepScroll"), "W-31 grid rebuild skipped when unchanged; sheet scroll preserved");
assert(read("scripts/build-store.sh").includes("terser@5.51.4") && read("js/sheet/panel.js").includes("data-defer-sec") && read("js/render/cards.js").includes("srcset="), "W-33 pinned terser; deferred sheet sections; card srcset");
assert(read("css/store/base.css").includes(".search input{font-size:16px}") && read("js/app.js").includes('e.key==="Escape"') && read("js/render/cards.js").includes("<bdi>"), "W-34 16px search, keyboard dismiss, 44px targets, bdi names");
assert(read("404.html").includes("الصفحة غير موجودة") && read("js/core.js").includes("naqaIsNewArrival") && read("panel.html").includes("noindex, nofollow"), "W-35 real 404; added-date new arrivals; unified robots");
assert(read("js/admin/core.js").includes('st === "done"') && read("js/admin/core.js").includes('return "delivered"') && read("scripts/build-store.sh").includes("buttons.bundle.js") && read("js/render/main.js").includes("broader signature"), "W-36 done=delivered; generated buttons bundle; broader overrides sig; css dedup");
assert(read("css/store/base.css").includes(".camp-product-body small{ color:var(--rose-deep") && read("js/sheet/carousel.js").includes('aria-hidden="true" inert') && read("js/sheet/carousel.js").includes("ArrowLeft"), "W-67 small-text contrast; carousel clones hidden; arrow keys");
assert(!/overrides\.json\?v="\+Date\.now/.test(read("js/app.js")) && !/reviews\.json\?v=" \+ Date\.now/.test(read("js/features/reviews.js")) && read("js/app.js").includes('cache: "no-cache"'), "W-68 stable ?v= data URLs with revalidation, no Date.now busters");
assert(/cart\s*=\s*\[\s*\]/.test(read("js/cart.js")), "cart clears after checkout");
assert(read("js/cart.js").includes("order.html#"), "order.html bridge in WhatsApp");
assert(read("js/cart.js").includes("siteBasePath"), "saveLink uses siteBasePath");
assert(read("js/admin/orders.js").includes("terms.every"), "admin order search supports multiple terms");
assert(read("js/admin/app.js").includes("var nNew = counts.new || 0"), "admin parent badge counts new orders only");
assert(read("js/cart.js").includes("function cartQtyAllowed"), "cart quantity validator exists");
assert(read("js/cart.js").includes("if(!cartQtyAllowed(p, qty))"), "checkout rejects invalid or over-stock quantities");
assert(read("js/cart.js").includes("if(!waWindow)"), "checkout detects blocked WhatsApp popups");
assert(read("js/cart.js").includes("window.__naqaPendingWhatsApp"), "checkout preserves a pending WhatsApp order without duplicate submission");

const cartTestCtx = {};
vm.createContext(cartTestCtx);
vm.runInContext(read("js/cart.js"), cartTestCtx);
assert(cartTestCtx.cartQtyAllowed({stock:3}, 3), "cart quantity accepts available stock");
assert(!cartTestCtx.cartQtyAllowed({stock:3}, 4), "cart quantity rejects stock overrun");
assert(cartTestCtx.cartQtyAllowed({stock:25}, 20), "cart quantity accepts the 20-item cap");
assert(!cartTestCtx.cartQtyAllowed({stock:25}, 21), "cart quantity rejects above 20 items");
assert(!cartTestCtx.cartQtyAllowed({stock:0}, 1), "cart quantity rejects zero stock");
/* F-08: 20-per-product cap applies to the row total at add time */
{
  cartTestCtx.cart = [{ id: 1, qty: 15 }];
  assert(cartTestCtx.cartAddQty(1, 20, { stock: 99 }) === 5, "F-08 add capped to row total 20 (15 in cart + add 20 -> 5)");
  cartTestCtx.cart = [{ id: 1, qty: 20 }];
  assert(cartTestCtx.cartAddQty(1, 1, { stock: 99 }) === 0, "F-08 add at cap 20 adds nothing");
  cartTestCtx.cart = [{ id: 1, qty: 18 }];
  assert(cartTestCtx.cartAddQty(1, 5, { stock: 19 }) === 1, "F-08 stock cap still binds below 20");
  cartTestCtx.cart = [];
  assert(cartTestCtx.cartAddQty(1, 3, {}) === 3, "F-08 normal add unchanged");
  assert(read("js/sheet/carousel.js").includes("it.qty>=20"), "F-08 sheet +1 respects 20 cap");
}
/* F-08: store ui AR/EN key parity + T() never returns undefined */
{
  const core = read("js/core.js");
  const uiSrc = core.slice(core.indexOf("const ui=") + 9, core.indexOf("const catLabel")).trim().replace(/;$/, "");
  const ui = vm.runInNewContext("(" + uiSrc + ")");
  const arK = Object.keys(ui.ar), enK = Object.keys(ui.en);
  assert(arK.length === enK.length && arK.every((k) => k in ui.en), "F-08 store ui AR/EN key parity (" + arK.length + " keys)");
  assert(["coAreaFind", "coAreaFindPh", "coPlace", "coPlacePh"].every((k) => ui.en[k]), "F-08 checkout area keys exist in EN");
  assert(core.includes('ui.ar[k]!=null?ui.ar[k]:""'), "F-08 T() falls back instead of undefined");
}

assert(read("js/core.js").includes("function siteBasePath"), "siteBasePath defined");
assert(
  !/mergeOverrides\(JSON\.parse\(localStorage\.getItem\("naqa_overrides"/.test(read("js/core.js")),
  "storefront does not merge localStorage overrides"
);
assert(read("js/config.js").includes("ORDERS_CAP = 2000"), "ORDERS_CAP unified 2000");
assert(read("order.html").includes("ORDERS_CAP") && read("order.html").includes("slice(0,ORDERS_CAP)"), "order.html uses ORDERS_CAP");

const code = read(fs.existsSync(path.join(root,"data/products.admin.min.js"))?"data/products.admin.min.js":"data/products.bundle.js");
const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(code, ctx);
const P = ctx.window.NAQA_PRODUCTS;
assert(P.length && P.every((p) => Number(p.stock) === 3), "catalog stock default 3");
assert(fs.existsSync(path.join(root,"data/products.min.js")), "cards products.min.js exists");
assert(fs.existsSync(path.join(root,"data/products.detail.json")), "detail json exists");
const detailJson = JSON.parse(read("data/products.detail.json"));
const detailVals = Object.values(detailJson);
assert(detailVals.length === P.length && detailVals.every((v) => v.descAr && v.descEn && v.useAr && v.useEn), "W-59 detail AR/EN pairs complete");
assert(detailVals.every((v) => v.useAr.split("\n").length === v.useEn.split("\n").length), "W-59 use AR/EN paired line counts");
const thermalIds = ["328", "329", "330", "331", "332", "333", "334"];
assert(thermalIds.every((id) => detailJson[id] && /heat protectant|heat that suits|unplug/i.test(detailJson[id].useEn) && !/shampoo scalp/i.test(detailJson[id].useEn)), "W-59 thermal tools get heat-tool instructions, not shampoo");
assert(thermalIds.every((id) => /حرارة|مكواة/.test(detailJson[id].useAr) && !/شامبو للفروة/.test(detailJson[id].useAr)), "W-59 thermal AR instructions paired");
const useCounts = {};
for (const v of detailVals) useCounts[v.useEn] = (useCounts[v.useEn] || 0) + 1;
assert(Math.max(...Object.values(useCounts)) <= 20, "W-59 no use template shared by more than 20 products");
const staticOverrides = JSON.parse(read("data/overrides.json"));
assert(Object.entries(staticOverrides).every(([id, o]) => !o || typeof o !== "object" || ["descAr", "descEn", "useAr", "useEn", "skinAr", "skinEn"].every((k) => o[k] == null || o[k] === "" || o[k] === (detailJson[id] || {})[k])), "W-59 static overrides copy matches detail");

const dry = read("js/features/wish-concerns.js").split('id:"dry"')[1].slice(0, 180);
assert(!/moist|ترطيب/.test(dry), "dry quiz without moist/ترطيب");
assert(read("css/store/base.css").includes("#8d3048"), "AA rose-deep");
assert(fs.existsSync(path.join(root, "barcode", "8800256108374", "index.html")) || (fs.existsSync(path.join(root,"barcode")) && fs.readdirSync(path.join(root,"barcode")).filter(function(n){return /^[0-9]{8,}$/.test(n)}).length>50), "SEO barcode product pages");
assert((read("sitemap.xml").match(/<loc>/g) || []).length >= 200, "sitemap >= 200");
assert(read("js/admin/finance.js").includes("Asia/Muscat"), "finance Asia/Muscat");
assert(/BANK_IBAN\s*=\s*""/.test(read("js/config.js")), "BANK_IBAN blank");
assert(!read("index.html").includes("www.naqa.om"), "no dead domain in title");
assert(!fs.existsSync(path.join(root, "CNAME")), "no CNAME until DNS ready");


const heroSource = read("js/hero-swipe.js");
const heroIndex = read("index.html");
assert(heroIndex.indexOf('js/store.min.js') < heroIndex.indexOf('js/hero-swipe.js'), "hero enhancement loads after store bundle");
assert(/catalogList\(id, 1\)/.test(heroSource), "hero hides campaigns with no available products");
assert(/translate3d/.test(heroSource) && /__naqaHeroAuto/.test(heroSource) && /DWELL_MS/.test(heroSource) && /readPct/.test(heroSource), "hero premium autoplay + tactile drag");
assert(/fetchpriority="high"/.test(heroSource), "first available hero image gets high fetch priority");
assert(/aria-roledescription/.test(heroSource) && /ArrowRight/.test(heroSource), "hero is accessible by keyboard");
assert(/NAQA_HERO_SLIDES/.test(heroSource) && /pimgs\(p\)/.test(heroSource), "hero uses real curated product images");
/* Editorial banners: 3 products per banner, zero repeats across banners */
const bannerHeroes = JSON.parse(read("data/banner-heroes.json"));
const bannerIds = Object.values(bannerHeroes).flat();
assert(Object.values(bannerHeroes).every((v) => v.length === 3) && new Set(bannerIds).size === bannerIds.length,
  "banner scenes: 3 products each, no repeats across banners");
const catalogsSrc = read("js/features/catalogs.js");
assert(Object.entries(bannerHeroes).every(([k, v]) => catalogsSrc.includes('"' + k + '": [' + v.join(", ") + "]")),
  "banner heroes mirrored in catalogs.js");
assert(/hero-slide-copy/.test(heroSource) && /hero-slide-art/.test(heroSource), "hero includes campaign copy and product artwork");
/* Editorial main hero: 3 slides x 3 BIG products, 9 unique, zero overlap
   with the 48 banner heroes; LCP preload = first slide center product */
const heroSlidesMatch = catalogsSrc.match(/NAQA_HERO_SLIDES = (\{[^}]*\})/);
const heroSlides = heroSlidesMatch ? JSON.parse(heroSlidesMatch[1]) : {};
const heroIds = Object.values(heroSlides).flat();
assert(Object.keys(heroSlides).length === 3 && Object.values(heroSlides).every((v) => v.length === 3)
  && new Set(heroIds).size === 9, "editorial hero: 3 slides x 3 products, 9 unique");
assert(heroIds.every((id) => !bannerIds.includes(id)), "editorial hero: zero overlap with banner heroes");
assert(heroIndex.includes('rel="preload" as="image" href="media/products/p' + heroIds[0] + '_0_400w.webp"'),
  "hero LCP preload matches first slide center product");
assert(/mix-blend-mode:multiply/.test(heroIndex) && /section-banner-disc/.test(heroSource),
  "editorial hero: multiply stage + gold discount disc");
// F-10: non-public root pages carry meta noindex (robots.txt sits under a
// subpath crawlers never read, so the meta tag is the real control);
// public pages stay indexable; sitemap lists only public canonical URLs.
{
  const noindexPages = ["admin.html", "order.html", "panel.html", "clear-cache.html", "store.html", "404.html"];
  const missing = noindexPages.filter(f => !/<meta name="robots" content="noindex, nofollow" \/>/.test(read(f)));
  if (missing.length) console.error("F-10 missing noindex:", missing.join(", "));
  assert(missing.length === 0, "F-10 non-public root pages carry meta noindex,nofollow (" + noindexPages.length + " pages)");
  assert(!read("index.html").includes("noindex"), "F-10 index.html stays indexable (no noindex)");
  const sm = read("sitemap.xml");
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  const badLocs = locs.filter(u => !u.startsWith("https://xmodyosef.github.io/naqa-om/") || /(admin|order|panel|clear-cache|store|404)\.html/.test(u));
  if (badLocs.length) console.error("F-10 bad sitemap locs:", badLocs.slice(0, 5).join(", "));
  assert(locs.length >= 200 && badLocs.length === 0, "F-10 sitemap lists only public github.io/naqa-om URLs (" + locs.length + " locs)");
  const robots = read("robots.txt");
  assert(robots.includes("Disallow: /naqa-om/admin.html") && robots.includes("do NOT read it") && robots.includes("Sitemap: https://xmodyosef.github.io/naqa-om/sitemap.xml"), "F-10 robots paths match subpath and its limit is documented");
}

assert(read("index.html").includes('id="naqa-hero-v2"'), "hero v2 responsive styling is loaded");
const storeVer = read("version.txt").trim();
assert(read("index.html").includes("hero-swipe.js?v=" + storeVer), "hero v2 cache key is current");
assert(read("index.html").includes('var HERE = "' + storeVer + '"'), "index HERE matches version.txt");
assert(read("index.html").includes("store.min.js?v=" + storeVer), "store bundle cache key is current");
assert(/dataset\.bound/.test(heroSource) && /__naqaHeroGlobalsBound/.test(heroSource) && /__naqaHeroIO/.test(heroSource) && /__naqaHeroCurrentRoot/.test(heroSource), "hero rebinding is guarded: bound flag, once-only global listeners, tracked observers (W-64)");
assert(!/function bindHeroSwipe/.test(read("js/features/catalogs.js")), "catalogs carries no shadowed bindHeroSwipe duplicate (W-64)");
assert(!/function heroSwipeHTML/.test(read("js/features/catalogs.js")), "catalogs carries no shadowed heroSwipeHTML duplicate (R-hero)");
assert(/function heroSwipeHTML/.test(read("js/hero-swipe.js")), "heroSwipeHTML lives in hero-swipe.js (R-hero)");

const min = read("js/store.min.js");
assert(min.includes("order.html#"), "min bundle has bridge");
assert(min.includes("siteBasePath"), "min has siteBasePath");
assert(min.includes("productRouteKey") || min.includes("findProductByRoute"), "min routes by SKU/barcode");
assert(read("js/core.js").includes("productRouteKey"), "core productRouteKey");
assert(!min.includes('getItem("naqa_overrides")'), "min no ls overrides");

function siteBasePath(pathname) {
  var p = pathname || "/";
  p = p.replace(/\/index\.html$/i, "/");
  p = p.replace(/\/(admin|order|panel|store|clear-cache)\.html$/i, "/");
  p = p.replace(/\/p\/[^/]+\/?$/i, "/");
  var parts = p.split("/").filter(Boolean);
  if (parts.length >= 2) {
    var last = parts[parts.length - 1];
    if (!/\./.test(last) && /^[0-9]{6,}$/.test(last)) {
      parts.pop();
      p = "/" + parts.join("/") + "/";
    }
  }
  if (/\/[^/]+\.[a-zA-Z0-9]+$/.test(p)) p = p.replace(/\/[^/]+$/, "/");
  if (p.slice(-1) !== "/") p += "/";
  return p;
}
const o = "https://xmodyosef.github.io";
[
  ["/naqa-om/", o + "/naqa-om/?sku=12"],
  ["/naqa-om", o + "/naqa-om/?sku=12"],
  ["/naqa-om/8800256108374/", o + "/naqa-om/?sku=12"],
].forEach(([pathname, expect]) => {
  const got = o + siteBasePath(pathname) + "?sku=12";
  assert(got === expect, "productLink path " + pathname);
});
assert(read("js/core.js").includes("productHref"), "productHref path helper");
assert(read("js/core.js").includes("productKeyFromSearch"), "sku query product key");
assert(!read("js/core.js").includes('return "#p/"+key'), "no #p/ prefix");

for (const f of ["js/cart.js", "js/core.js", "js/store.min.js", "js/hero-swipe.js", "js/admin/core.js", "js/admin/finance.js"]) {
  try {
    new Function(read(f));
    assert(true, "syntax " + f);
  } catch (e) {
    assert(false, "syntax " + f + " " + e.message);
  }
}

/* W-60: SEO barcode price must equal the final storefront price
   (bundle + published data/overrides.json). Recompute the final price and
   hidden state the same way js/core.js mergeOverrides does, then compare
   every generated page and redirect. Drift here means build-seo-pages.js
   was not re-run after a data/ price change. */
assert(read("scripts/build-seo-pages.js").includes("data/overrides.json"), "W-60 SEO builder merges published overrides");
{
  const seoCtx = { window: {} };
  vm.createContext(seoCtx);
  vm.runInContext(read("data/products.bundle.js"), seoCtx);
  const seoOv = JSON.parse(read("data/overrides.json"));
  const seoProducts = (seoCtx.window.NAQA_PRODUCTS || []).map((p) => {
    const o = seoOv[p.id] || seoOv[String(p.id)];
    const f = { id: p.id, sku: p.sku, price: Number(p.price) || 0, hidden: !!p.hidden };
    if (o && typeof o === "object") {
      if (o.price != null && o.price !== "") f.price = Number(o.price);
      if (Object.prototype.hasOwnProperty.call(o, "hidden")) f.hidden = !!o.hidden;
      if (o.sku != null && o.sku !== "") f.sku = o.sku;
    }
    return f;
  });
  const priceBad = [];
  const hiddenBad = [];
  const redirBad = [];
  let seoChecked = 0;
  for (const f of seoProducts) {
    const slug = String(f.sku || f.id || "").trim();
    if (!slug) continue;
    const pagePath = path.join(root, "barcode", slug, "index.html");
    if (f.hidden) {
      if (fs.existsSync(pagePath)) hiddenBad.push(f.id);
      continue;
    }
    seoChecked++;
    if (!fs.existsSync(pagePath)) { priceBad.push(f.id + ":missing"); continue; }
    const html = fs.readFileSync(pagePath, "utf8");
    const ld = html.match(/"price":"([\d.]+)"/);
    if (!ld || ld[1] !== f.price.toFixed(3)) priceBad.push(f.id + ":" + (ld ? ld[1] : "?") + "!=" + f.price.toFixed(3));
    const want = "https://xmodyosef.github.io/naqa-om/barcode/" + encodeURIComponent(slug) + "/";
    for (const leg of [slug, String(f.id)]) {
      const rp = path.join(root, "p", leg, "index.html");
      if (!fs.existsSync(rp) || !fs.readFileSync(rp, "utf8").includes(want)) redirBad.push(leg);
    }
  }
  if (priceBad.length) console.error("W-60 price drift:", priceBad.slice(0, 10).join(", "));
  if (hiddenBad.length) console.error("W-60 hidden products with SEO pages:", hiddenBad.slice(0, 10).join(", "));
  if (redirBad.length) console.error("W-60 broken p/ redirects:", redirBad.slice(0, 10).join(", "));
  assert(seoChecked > 200 && priceBad.length === 0, "W-60 every barcode price equals final bundle+overrides price (" + seoChecked + " pages)");
  assert(hiddenBad.length === 0, "W-60 hidden products have no barcode SEO page");
  assert(redirBad.length === 0, "W-60 every p/ redirect targets its barcode page");
}

// Deep audit 2 §1.1/§1.2: bank option truly hidden until configured;
// returns + delivery-duration FAQ present in AR/EN and FAQ JSON-LD.
{
  const cartCss = fs.readFileSync(path.join(root, "css/store/cart-chrome.css"), "utf8");
  assert(/\.pay-opt\[hidden\]\{display:none!important\}/.test(cartCss), "bank pay-opt hidden rule beats flex display");
  const idx = fs.readFileSync(path.join(root, "index.html"), "utf8");
  assert(idx.includes("ماذا لو وصلني منتج تالف") && idx.includes("كم تستغرق مدة التوصيل؟"), "FAQ returns+delivery in index (static + JSON-LD)");
  assert((idx.match(/"@type": "Question"/g) || []).length === 7, "FAQ JSON-LD has 7 questions");
  const bundles = fs.readFileSync(path.join(root, "js/features/bundles.js"), "utf8");
  assert(bundles.includes("What if an item arrives damaged or wrong?") && bundles.includes("How long does delivery take?"), "FAQ returns+delivery EN copy");
}


// F-05: one WhatsApp source — changing the setting changes the built wa.me
// link (checkout/footer/reviews read naqaWaNumber() at send time), invalid
// values keep the current number, Oman-local 8 digits gain the country code.
{
  const ctx = {};
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(read("js/config.js"), ctx);
  const before = "https://wa.me/" + ctx.naqaWaNumber();
  assert(/^https:\/\/wa\.me\/\d{9,15}$/.test(before), "F-05 default wa.me link builds from config");
  ctx.naqaSetWaNumber("+968 9000 0000");
  assert("https://wa.me/" + ctx.naqaWaNumber() === "https://wa.me/96890000000", "F-05 setting change changes built wa.me link");
  assert(ctx.naqaSetWaNumber("not-a-number") === "" && ctx.naqaWaNumber() === "96890000000", "F-05 invalid setting keeps current number");
  assert(ctx.naqaNormalizeWa("90000001") === "96890000001", "F-05 Oman-local number gains country code");
  assert(ctx.naqaNormalizeWa("0096890000002") === "96890000002", "F-05 00-prefix normalized");
  const readers = ["js/cart.js", "js/app.js", "js/features/reviews.js"].map(read).join("\n");
  assert(!/wa\.me\/"\s*\+\s*WA_NUMBER/.test(readers) && readers.includes("naqaWaNumber()"), "F-05 checkout/footer/reviews read the single source, never the bare constant");
  assert(read("js/store-cloud-boot.js").includes("naqaSetWaNumber"), "F-05 cloud store settings write through the single source");
}

console.log(fail ? "\nFAILED " + fail : "\nALL PASSED");
if (fail) process.exit(1);
/* chain admin suite */
try {
  require("child_process").execSync("node scripts/verify-admin.js", { stdio: "inherit", cwd: root });
} catch (e) {
  process.exit(1);
}
