/* core: brand, route, state, i18n */

/** Absolute URL for local brand logo under GitHub Pages base (/naqa-om/). */
function brandAssetUrl(path){
  path = String(path||"").trim();
  if(!path) return "";
  if(/^https?:\/\//i.test(path) || path.indexOf("//")===0 || path.indexOf("data:")===0) return path;
  try{
    var base = (typeof siteBasePath==="function") ? siteBasePath() : "/";
    path = path.replace(/^\.\//,"").replace(/^\/+/, "");
    return base + path;
  }catch(e){
    return path;
  }
}
/** 400w sibling path: media/products/p1_0.webp → media/products/p1_0_400w.webp */
function naqaImg400(src){
  src = String(src || "");
  if (!src || /_400w\./i.test(src)) return src;
  return src.replace(/\.(webp|jpe?g|png)(\?[^#]*)?(#.*)?$/i, "_400w.$1$2$3");
}
/** srcset: 400w candidate + full as 800w. Paths escaped. */
function naqaSrcset(src){
  src = String(src || "");
  if (!src) return "";
  var a = naqaImg400(src);
  if (a === src) return esc(src) + " 800w";
  return esc(a) + " 400w, " + esc(src) + " 800w";
}
/** Shared outline icons (single stroke, rounded) — cart/person/plus set. */
function naqaIco(paths, size){
  size = size || 18;
  return '<svg class="naqa-ico" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + paths + '</svg>';
}
function naqaIcoPlus(){ return naqaIco('<path d="M12 5v14M5 12h14"/>', 16); }
function naqaIcoMinus(){ return naqaIco('<path d="M5 12h14"/>', 16); }
function brandMarkInitials(brand){
  return String(brand||"?").replace(/[^A-Za-z\u0600-\u06FF0-9]/g,"").slice(0,2).toUpperCase()||"•";
}
function brandMarkLocal(brand){
  return (typeof resolveBrandLogo==="function")
    ? resolveBrandLogo(brand)
    : ((typeof BRAND_LOGO!=="undefined" && BRAND_LOGO[brand])?BRAND_LOGO[brand]:"");
}
function brandMarkDomain(brand){
  return (typeof resolveBrandDomain==="function")
    ? resolveBrandDomain(brand)
    : ((typeof BRAND_DOMAIN!=="undefined" && BRAND_DOMAIN[brand])?BRAND_DOMAIN[brand]:"");
}
function brandMarkSrc(brand){
  const local=brandMarkLocal(brand);
  const d=brandMarkDomain(brand);
  return (local ? brandAssetUrl(local) : "") || (d?("https://www.google.com/s2/favicons?domain="+encodeURIComponent(d)+String.fromCharCode(38)+"sz=256"):"");
}
function brandMarkImg(brand, initials){
  const q=String.fromCharCode(39);
  const src=brandMarkSrc(brand);
  if(src){
    return '<img class="brand-logo" alt="'+esc(brand)+'" width="56" height="56" loading="lazy" decoding="async" src="'+src+'" data-i="'+esc(initials)+'" data-brand-name="'+esc(brand)+'" onerror="this.onerror=null;this.replaceWith(Object.assign(document.createElement('+q+'span'+q+'),{className:'+q+'brand-mono'+q+',textContent:this.dataset.i}))">';
  }
  return '<span class="brand-mono" aria-hidden="true" title="'+esc(brand)+'">'+esc(initials)+'</span>';
}
function brandMark(brand, opts){
  opts = opts || {};
  const initials=brandMarkInitials(brand);
  const mark=brandMarkImg(brand, initials);
  /* iconOnly: logo/initials only — used on product sheet once; still filters by brand */
  if(opts.iconOnly){
    return '<button type="button" class="brand-link brand-icon-only" data-brand="'+esc(brand)+'" aria-label="'+(typeof lang!=="undefined"&&lang==="en"?("All from "+brand):("كل منتجات "+brand))+'">'+mark+'</button>';
  }
  if(opts.nameOnly){
    return '<button type="button" class="brand-link brand-name-only" data-brand="'+esc(brand)+'">'+esc(brand)+'</button>';
  }
  /* default (cards): icon + name side by side */
  return '<button type="button" class="brand-link" data-brand="'+esc(brand)+'">'+mark+'<span>'+esc(brand)+'</span></button>';
}

try{ if("scrollRestoration" in history) history.scrollRestoration = "manual"; }catch(e){}
/* W-27: one history entry point + decode that never throws on bad % escapes. */
function naqaSafeDecode(s){
  try{ return decodeURIComponent(String(s||"")); }catch(e){ return String(s||""); }
}
function naqaNav(state, url){
  if(arguments.length > 2) url = arguments[2]; /* tolerate legacy (state, "", url) calls */
  try{ history.pushState(state, "", url); }catch(e){}
}
function naqaNavR(state, url){
  if(arguments.length > 2) url = arguments[2];
  try{ history.replaceState(state, "", url); }catch(e){}
}
/* B3: keep the active chip visible inside its own row */
function naqaScrollChipIntoRow(cat){
  try{
    var row=document.getElementById("cats"); if(!row) return;
    var chip=row.querySelector('[data-cat="'+cat+'"]'); if(!chip) return;
    chip.scrollIntoView({block:"nearest", inline:"center", behavior:"smooth"});
  }catch(e){}
}
/* W-27: single category-selection path for chips, cats panel and section fallback. */
function naqaSelectCatClear(opts, cat){
  currentCat = cat;
  currentBrand = "";
  currentCatalog = "";
  currentConcern = "";
  query = "";
  if(typeof wishView !== "undefined") wishView = false;
  if(opts.browse != null) catalogBrowse = !!opts.browse;
  window.__naqaShelfFilter = "";
  if(opts.sectionChip) window.__naqaSectionChip = cat;
}
function naqaSelectCatUI(cat){
  var s = document.getElementById("search"); if(s) s.value = "";
  var clr = document.getElementById("searchClear"); if(clr) clr.hidden = true;
  document.querySelectorAll("#cats [data-cat]").forEach(function(x){
    x.classList.toggle("on", x.dataset.cat === cat);
  });
  naqaScrollChipIntoRow(cat);
}
function naqaSelectCatScroll(opts){
  if(opts.scroll === "products"){
    var p = document.getElementById("products");
    if(p) p.scrollIntoView({behavior:"smooth", block:"start"});
  } else if(opts.scroll === "top"){
    if(typeof naqaOpenPageTop === "function") naqaOpenPageTop(); else window.scrollTo(0,0);
  }
}
function naqaSelectCategory(cat, opts){
  opts = opts || {};
  cat = cat || "all";
  naqaSelectCatClear(opts, cat);
  naqaSelectCatUI(cat);
  naqaNav({naqa:"cat"}, cat === "all" ? "#shop" : "#c/" + encodeURIComponent(cat));
  if(opts.closeSheet && typeof closeSheet === "function") closeSheet(true);
  if(typeof render === "function") render();
  naqaSelectCatScroll(opts);
  if(opts.dock && typeof naqaSetDockOn === "function") naqaSetDockOn("home");
}
function routeHash(){ return naqaSafeDecode((location.hash||"").replace(/^#/,"")); }
/** Barcode/SKU path segment only (no #, no p/). */
function productRouteKey(p){
  if(!p) return "";
  var s=String(p.sku||"").trim();
  if(s) return encodeURIComponent(s);
  return String(p.id);
}
/** Site folders that are never a product barcode. */
var NAQA_PATH_RESERVED={barcode:1,
  admin:1, order:1, panel:1, media:1, js:1, css:1, data:1, p:1, docs:1, scripts:1,
  index:1, store:1, clear:1, products:1, tmp:1, ".github":1
};
function isReservedRoute(h){
  h=String(h||"");
  if(!h) return true;
  if(h==="shop"||h==="top"||h==="products"||h==="all") return true;
  if(h.indexOf("shelf/")===0||h.indexOf("cat/")===0||h.indexOf("q/")===0||h.indexOf("b/")===0||h.indexOf("c/")===0) return true;
  return false;
}
/* W-62: SKU kinds — real EAN-13 (checksum-valid), 13-digit with a bad
   check digit (verify against the physical barcode before renaming;
   renaming needs an alias below), or an internal code. */
function naqaSkuType(sku){
  var s = String(sku || "").trim();
  if(!/^[0-9]{13}$/.test(s)) return "internal";
  var sum = 0;
  for(var i = 0; i < 12; i++) sum += Number(s[i]) * (i % 2 ? 3 : 1);
  return ((10 - (sum % 10)) % 10 === Number(s[12])) ? "ean13" : "ean13-badcheck";
}
/* Old internal codes that were never real barcodes → real EAN/SKU.
   On any SKU correction add old → new here AND regenerate SEO so the
   old barcode URL keeps redirecting (build-seo-pages reads this map). */
var NAQA_SKU_ALIAS={
  "B0105":"8809447256221",
  "b0105":"8809447256221"
};
function routeKeyNormalize(key){
  key=String(key==null?"":key).trim();
  if(!key) return "";
  try{ key=decodeURIComponent(key); }catch(e){}
  key=String(key||"").trim();
  if(!key) return "";
  if(key.indexOf("p/")===0) key=key.slice(2);
  if(key.indexOf("sku/")===0) key=key.slice(4);
  if(key.indexOf("product/")===0) key=key.slice(8);
  key=String(key||"").trim();
  if(!key) return "";
  if(NAQA_SKU_ALIAS[key]) key=NAQA_SKU_ALIAS[key];
  return key;
}
function findProductBySku(list, key){
  var hit=list.find(function(x){ return String(x.sku||"")===key; });
  if(hit) return hit;
  var kl=key.toLowerCase();
  return list.find(function(x){ return String(x.sku||"").toLowerCase()===kl; }) || null;
}
function findProductByIdKey(list, key){
  if(!/^[0-9]{1,4}$/.test(key)) return null;
  var id=+key;
  return list.find(function(x){ return Number(x.id)===id; }) || null;
}
function findProductByRoute(key){
  key=routeKeyNormalize(key);
  if(!key) return null;
  var list=(typeof products!=="undefined" && products)?products:[];
  return findProductBySku(list, key) || findProductByIdKey(list, key);
}
/** Path segment after base: /naqa-om/8800…/ → "8800…" */
function productKeyFromPath(){
  try{
    var base=siteBasePath();
    var path=String(location.pathname||"/");
    if(base && path.indexOf(base)===0) path=path.slice(base.length);
    path=path.replace(/^\/+|\/+$/g,"");
    if(!path || path.indexOf("/")>=0) return null;
    if(/\./.test(path)) return null;
    if(NAQA_PATH_RESERVED[path.toLowerCase()]) return null;
    return path;
  }catch(e){ return null; }
}
function isProductPath(){
  var k=productKeyFromPath();
  return !!(k && findProductByRoute(k));
}
/** Legacy hash product? #barcode or #p/… */
function isProductHash(h){
  h=String(h||"");
  if(!h || isReservedRoute(h)) return false;
  if(h.indexOf("p/")===0) return !!findProductByRoute(h.slice(2));
  return !!findProductByRoute(h);
}
function productKeyFromSearch(){
  try{
    var q=new URLSearchParams(location.search||"");
    var s=q.get("sku")||"";
    if(s) return s;
  }catch(e){}
  return null;
}
function isProductLocation(){
  return !!productKeyFromSearch() || isProductPath() || isProductHash(routeHash());
}
/** Store product URL stays on the shop path so CSS/JS/images keep loading.
 *  Barcode is the query: …/naqa-om/?sku=8800…  (no #, no /p/, no extra folder) */
function productHref(p){
  var key=productRouteKey(p);
  return location.origin + siteBasePath() + (key?("?sku="+key):"");
}
function applyRoutePanels(){
  try{
    var __h=(location.hash||"").replace(/^#/,"");
    if(__h==="brands"){
      if(typeof openBrandsPanel==="function") openBrandsPanel();
      return "stop";
    }
    if(__h==="sections"){
      if(typeof openCatsPanel==="function") openCatsPanel();
      return "stop";
    }
    if(document.body.classList.contains("brands-open") && __h!=="brands" && __h.indexOf("b/")!==0){
      if(typeof closeBrandsPanel==="function") closeBrandsPanel(true);
    }
    if(document.body.classList.contains("cats-open") && __h!=="sections"){
      if(typeof closeCatsPanel==="function") closeCatsPanel(true);
    }
  }catch(__e){}
  return "";
}
function assembleProductKey(searchKey, pathKey, h){
  var prodKey=searchKey||null;
  if(!prodKey && pathKey) prodKey=pathKey;
  if(!prodKey){
    if(h.indexOf("p/")===0) prodKey=h.slice(2);
    else if(!isReservedRoute(h)) prodKey=h;
  }
  return prodKey;
}
function pinProductAddress(prod){
  try{
    var want=productRouteKey(prod);
    var need=siteBasePath()+"?sku="+want;
    var cur=location.pathname+(location.search||"");
    var basePath=siteBasePath();
    /* always pin the address bar to the store + ?sku= so assets resolve */
    if(cur.replace(/\/+$/,"")!==(basePath+"?sku="+want).replace(/\/+$/,"") || location.hash){
      naqaNavR({naqa:"product",id:prod.id,sku:prod.sku||"",depth:(history.state && history.state.naqa==="product" && typeof history.state.depth==="number") ? history.state.depth : (window.__naqaProductPushes||0)}, "", need);
    }
  }catch(e){}
}
function openRoutedProduct(prodKey){
  if(!prodKey) return false;
  const prod=findProductByRoute(prodKey);
  if(!prod) return false;
  const id=prod.id;
  if(openProductId!==id || !$("#sheet").classList.contains("show")){
    var __os=openSheet(id,"full",true);
    if(__os && __os.catch) __os.catch(function(){ try{ document.documentElement.classList.remove("sku-boot"); }catch(e){} });
  }
  pinProductAddress(prod);
  return true;
}
function markAllCatChips(){
  document.querySelectorAll("#cats [data-cat]").forEach(x=>x.classList.toggle("on", x.dataset.cat==="all"));
}
function routeShelf(h){
  if(h.indexOf("shelf/")!==0) return false;
  var sk=h.slice(6);
  catalogBrowse=true; currentBrand=""; currentConcern=""; wishView=false; query=""; currentCat="all";
  if(sk==="hot"){ window.__naqaShelfFilter="hot"; currentSort="new"; }
  else if(sk==="off"){ window.__naqaShelfFilter="off"; currentSort="off"; }
  else { window.__naqaShelfFilter=""; }
  markAllCatChips();
  render();
  return true;
}
function routeProductsAll(h){
  if(!(h==="products" || h==="all")) return false;
  catalogBrowse=true; window.__naqaShelfFilter=""; currentCat="all"; currentBrand=""; query="";
  markAllCatChips();
  render();
  return true;
}
function routeCatalog(h){
  if(h.indexOf("cat/")!==0) return false;
  var cid=h.slice(4);
  if(cid==="off") cid="eoy";
  var chip=window.__naqaSectionChip||"";
  var map=window.NAQA_SECTION_PAGE||{};
  if(map[chip]!==cid) window.__naqaSectionChip="";
  currentCatalog=cid; currentBrand=""; currentConcern=""; wishView=false; query=""; currentCat="all";
  window.__naqaShelfFilter=""; catalogBrowse=true;
  var s=$("#search"); if(s) s.value="";
  var catDef=typeof catalogById==="function"?catalogById(cid):null;
  if(catDef && catDef.sort) currentSort=catDef.sort;
  render();
  if(typeof naqaOpenPageTop==="function") naqaOpenPageTop(); else window.scrollTo(0,0);
  return true;
}
function routeShopHome(h){
  if(!(h==="shop" || h==="" || h==="top")) return false;
  catalogBrowse=false; window.__naqaShelfFilter=""; currentCat="all"; currentBrand=""; currentConcern=""; wishView=false; query=""; currentCatalog="";
  window.__naqaSectionChip="";
  markAllCatChips();
  const s=$("#search"); if(s) s.value="";
  const clr=$("#searchClear"); if(clr) clr.hidden=true;
  render();
  return true;
}
function routeSearch(h){
  /* W-26: ?q=keyword is a search route too (shared links, SEO sitelinks) */
  var __qp = "";
  try{ __qp = new URLSearchParams(location.search||"").get("q") || ""; }catch(e){}
  if(!(h.indexOf("q/")===0 || __qp)) return false;
  const raw=h.indexOf("q/")===0 ? h.slice(2) : __qp;
  query=raw;
  currentCat="all"; currentBrand=""; currentConcern=""; wishView=false; catalogBrowse=true; window.__naqaShelfFilter="";
  const s=$("#search"); if(s) s.value=query;
  const clr=$("#searchClear"); if(clr) clr.hidden=!query;
  markAllCatChips();
  render();
  if(window.__naqaReturnY != null){ if(typeof naqaRestoreShopScroll==="function") naqaRestoreShopScroll(); return true; }
  if(typeof naqaOpenPageTop==="function") naqaOpenPageTop(); else window.scrollTo(0,0);
  return true;
}
function routeBrand(h){
  if(h.indexOf("b/")!==0) return false;
  currentBrand=h.slice(2); currentCat="all"; query=""; catalogBrowse=true; window.__naqaShelfFilter=""; currentCatalog="";
  const s=$("#search"); if(s) s.value="";
  markAllCatChips();
  render();
  if(window.__naqaReturnY != null){ if(typeof naqaRestoreShopScroll==="function") naqaRestoreShopScroll(); return true; }
  if(typeof naqaOpenPageTop==="function") naqaOpenPageTop(); else window.scrollTo(0,0);
  return true;
}
function routeSection(h){
  if(h.indexOf("c/")!==0) return false;
  var sec=h.slice(2);
  var mapped=(window.NAQA_SECTION_PAGE||{})[sec];
  currentBrand=""; query=""; wishView=false; window.__naqaShelfFilter=""; catalogBrowse=true;
  const s2=$("#search"); if(s2) s2.value="";
  if(mapped){
    window.__naqaSectionChip=sec;
    currentCatalog=mapped; currentCat="all";
    var def=typeof catalogById==="function"?catalogById(mapped):null;
    if(def && def.sort) currentSort=def.sort;
  } else {
    window.__naqaSectionChip="";
    currentCatalog=""; currentCat=sec;
  }
  render();
  if(window.__naqaReturnY != null){ if(typeof naqaRestoreShopScroll==="function") naqaRestoreShopScroll(); return true; }
  if(typeof naqaOpenPageTop==="function") naqaOpenPageTop(); else window.scrollTo(0,0);
  return true;
}
function routeTail(h){
  // shop/products: never auto-scroll here — was fighting user scroll + causing image thrash
  if(h==="shop"||h==="products"||h===""||h==="top"){
    if(window.__naqaReturnY != null && typeof naqaRestoreShopScroll==="function") naqaRestoreShopScroll();
    return;
  }
  if(window.__naqaReturnY != null && typeof naqaRestoreShopScroll==="function") naqaRestoreShopScroll();
}
function applyRoute(){
  if(applyRoutePanels()==="stop") return;

  /* Product lives on the store URL: ?sku=BARCODE (also legacy path or #) */
  var searchKey=productKeyFromSearch();
  var pathKey=productKeyFromPath();
  const h=routeHash();
  if(openRoutedProduct(assembleProductKey(searchKey, pathKey, h))) return;
  if($("#sheet").classList.contains("show")) closeSheet(true);
  try{ if(typeof naqaReleasePageScroll==="function") naqaReleasePageScroll(); }catch(e){}
  // Search results: #q/keyword
  var steps=[routeShelf, routeProductsAll, routeCatalog, routeShopHome, routeSearch, routeBrand, routeSection];
  for(var i=0;i<steps.length;i++){
    if(steps[i](h)) return;
  }
  routeTail(h);
}


const products=(window.NAQA_PRODUCTS||[]).map(p=>Object.assign({imgs:[]},p));
/** Merge lazy product copy (desc/use/skin) after first paint. */
function naqaMergeProductDetails(map){
  if(!map||typeof map!=="object")return;
  products.forEach(function(p){
    var d=map[String(p.id)]||map[p.id];
    if(!d)return;
    if(d.descAr!=null)p.descAr=d.descAr;
    if(d.descEn!=null)p.descEn=d.descEn;
    if(d.useAr!=null)p.useAr=d.useAr;
    if(d.useEn!=null)p.useEn=d.useEn;
    if(d.skinAr!=null)p.skinAr=d.skinAr;
    if(d.skinEn!=null)p.skinEn=d.skinEn;
  });
}
window.naqaMergeProductDetails=naqaMergeProductDetails;

/** Base path of the store (project pages: /naqa-om/). Never strip the last folder when there is no trailing slash. */
function siteBasePath(){
  var path = location.pathname || "/";
  path = path.replace(/\/index\.html$/i, "/");
  path = path.replace(/\/(admin|order|panel|store|clear-cache)\.html$/i, "/");
  path = path.replace(/\/p\/[^/]+\/?$/i, "/");
  /* /barcode/SKU/ → site root (SEO pages folder) */
  path = path.replace(/\/barcode\/[^/]+\/?$/i, "/");
  /* strip product barcode folder only when under a project base: /naqa-om/SKU/ → /naqa-om/ */
  var parts = path.split("/").filter(Boolean);
  if(parts.length >= 2){
    var last = parts[parts.length - 1];
    var low = String(last).toLowerCase();
    if(!/\./.test(last) && !NAQA_PATH_RESERVED[low]){
      /* barcodes: long digits, or alnum codes (ZE316, DB-…, Z0207) */
      if(/^[0-9]{6,}$/.test(last) || /^[A-Za-z]{1,6}[-_]?[0-9A-Za-z._-]{2,}$/.test(last) || /^[0-9A-Za-z][0-9A-Za-z._-]{7,}$/.test(last)){
        parts.pop();
        path = "/" + parts.join("/") + "/";
      }
    }
  }
  if (/\/[^/]+\.[a-zA-Z0-9]+$/.test(path)) {
    path = path.replace(/\/[^/]+$/, "/");
  }
  if (path.slice(-1) !== "/") path += "/";
  return path;
}
/** Share link: …/naqa-om/?sku=BARCODE  — store stays put, barcode in the query */
function productLink(idOrProduct){
  var p=null;
  if(idOrProduct && typeof idOrProduct==="object") p=idOrProduct;
  else if(idOrProduct!=null && idOrProduct!==""){
    var id=idOrProduct;
    p=(typeof products!=="undefined"?products:[]).find(function(x){ return Number(x.id)===Number(id) || String(x.id)===String(id); })||null;
  }
  if(p) return productHref(p);
  var key=encodeURIComponent(String(idOrProduct||"").trim());
  return location.origin + siteBasePath() + (key?("?sku="+key):"");
}
function naqaNormImgPath(u){
  u=String(u||"").trim();
  if(!u) return "";
  try{
    if(/^https?:\/\//i.test(u)){
      var path=u.replace(/^https?:\/\/[^/]+/i,"");
      var base="";
      try{ base=(location.pathname||"").replace(/\/[^/]*$/,"/"); }catch(e){}
      if(base && path.indexOf(base)===0) path=path.slice(base.length);
      if (path.charAt(0) === "/") path = path.slice(1);
      if(/^media\//i.test(path)) return path;
    }
  }catch(e){}
  return u.replace(/^\.\//,"").replace(/^\//,"");
}
function naqaIsCatalogImg(u){
  u=naqaNormImgPath(u);
  return /^media\//i.test(u)||/^p\//i.test(u);
}
function naqaIsWipeImgs(base, saved){
  base=(base||[]).map(naqaNormImgPath).filter(Boolean);
  saved=(saved||[]).map(naqaNormImgPath).filter(Boolean);
  if(!base.length||!saved.length) return false;
  var set={}; base.forEach(function(u){ set[u]=1; });
  if(saved.some(function(u){ return set[u]; })) return false;
  return saved.every(function(u){ return !naqaIsCatalogImg(u); });
}
function naqaKeepImgs(base, saved, removed){
  removed=removed||{};
  var rem={};
  Object.keys(removed).forEach(function(k){ rem[naqaNormImgPath(k)]=1; });
  base=(base||[]).map(naqaNormImgPath).filter(Boolean);
  saved=(saved||[]).map(function(u){ return String(u||"").trim(); }).filter(Boolean);
  var out=[], seen={};
  function add(raw){
    var u=String(raw||"").trim();
    if(!u) return;
    var key=naqaNormImgPath(u);
    if(!key||seen[key]||rem[key]||out.length>=6) return;
    seen[key]=1;
    out.push(u.indexOf("fs:")===0||/^https:\/\//i.test(u)?u:key);
  }
  if(naqaIsWipeImgs(base, saved)){
    saved.forEach(add);
    base.forEach(add);
    return out;
  }
  if(saved.length){
    saved.forEach(add);
    return out;
  }
  base.forEach(add);
  return out;
}

/** Normalize stock: default 3 only when missing/empty/invalid.
    An explicit 0 stays 0 (out of stock); cloud overrides are respected. */
function naqaForceCatalogStock(){
  try{
    products.forEach(function(p){
      if(p.stock == null || p.stock === ""){ p.stock = 3; return; }
      var n = Number(p.stock);
      if(!isFinite(n)) p.stock = 3;
      else p.stock = Math.max(0, n);
    });
  }catch(e){}
}
function naqaUnhideIfEmptyCatalog(){
  /* Do not mass-unhide intentional cloud hides. Empty grid is valid.
     Emergency only: localStorage naqa_force_show_all=1 */
  try{
    if (localStorage.getItem("naqa_force_show_all") !== "1") return;
    var vis = products.filter(function(p){ return !p.hidden; });
    if(!vis.length && products.length){
      products.forEach(function(p){ p.hidden = false; });
    }
  }catch(e){}
}
/* W-61: version priority between static snapshot and cloud map.
   Per product, the entry with the newer updatedAt wins wholesale;
   ties go to the cloud (live source). A late static fetch can no
   longer overwrite fresher cloud values. */
function mergeOverridesVersioned(map, isCloud){
  if(!map || typeof map !== "object") return;
  var applied = window.__naqaOvTs || (window.__naqaOvTs = {});
  var winners = {};
  Object.keys(map).forEach(function(id){
    var o = map[id];
    if(!o || typeof o !== "object") return;
    var ts = Number(o.updatedAt) || 0;
    var cur = applied[id];
    if(cur == null || ts > cur || (ts === cur && isCloud)){
      winners[id] = o;
      applied[id] = ts;
    }
  });
  if(Object.keys(winners).length) mergeOverrides(winners);
}
function mergeNumOr(o, key, fallback){
  return o[key]!=null&&o[key]!==""?Number(o[key]):fallback;
}
function mergeBuildNewProduct(nid, o){
  return {
    id:nid,
    brand:o.brand||"",
    cat:o.cat||"",
    sku:o.sku||"",
    price:mergeNumOr(o, "price", 0),
    was:mergeNumOr(o, "was", undefined),
    stock:mergeNumOr(o, "stock", 3),
    imgs:Array.isArray(o.imgs)?o.imgs.filter(Boolean).slice(0,6):[],
    nameAr:o.nameAr||"",
    nameEn:o.nameEn||"",
    descAr:o.descAr||"",
    descEn:o.descEn||"",
    useAr:o.useAr||"",
    useEn:o.useEn||"",
    skinAr:o.skinAr||"",
    skinEn:o.skinEn||"",
    hot:!!o.hot,
    hidden:!!o.hidden,
    taxMode:o.taxMode,
    taxCustom:o.taxCustom,
    _new:true
  };
}
function mergeNewProductFromOverride(id, o){
  var exists=products.some(function(p){ return String(p.id)===String(id); });
  if(exists) return;
  var nid=id;
  if(/^\d+$/.test(String(id))) nid=Number(id);
  products.push(mergeBuildNewProduct(nid, o));
}
function mergeInjectNewProducts(map){
  /* Inject admin-created products (_new) into live catalog */
  Object.keys(map).forEach(function(id){
    var o=map[id];
    if(!o || !o._new) return;
    mergeNewProductFromOverride(id, o);
  });
}
function mergeApplyTaxOverrides(p, o){
  if(o.taxMode==="exempt"||o.taxMode==="custom"||o.taxMode==="vat5") p.taxMode=o.taxMode; else if(o.taxMode==null) delete p.taxMode;
  if(o.taxCustom!=null && o.taxCustom!=="") p.taxCustom=Number(o.taxCustom); else if(o.taxMode!=="custom") delete p.taxCustom;
}
function mergeApplyScalarOverrides(p, o){
  if(o.price!=null && o.price!=="") p.price=Number(o.price);
  if(o.was!=null && o.was!=="") p.was=Number(o.was);
  if(o.stock!=null && o.stock!=="") p.stock=Number(o.stock);
  if(Object.prototype.hasOwnProperty.call(o, "hidden")) p.hidden=!!o.hidden;
  if(Object.prototype.hasOwnProperty.call(o, "hot")) p.hot=!!o.hot;
  mergeApplyTaxOverrides(p, o);
  ["nameAr","nameEn","descAr","descEn","useAr","useEn","skinAr","skinEn","brand","cat","sku","em"].forEach(function(k){
    if(o[k]!=null && o[k]!=="") p[k]=o[k];
  });
}
function mergeApplyImgOverrides(p, o){
  var rem={}; (o.removedImgs||[]).forEach(function(u){ rem[naqaNormImgPath(u)]=1; });
  if(Array.isArray(o.imgs)){
    if(naqaIsWipeImgs(p.imgs, o.imgs)) p.imgs=naqaKeepImgs(p.imgs, o.imgs, rem);
    else p.imgs=o.imgs.map(function(u){ return String(u||"").trim(); }).filter(Boolean).slice(0,6);
  } else if(o.removedImgs && o.removedImgs.length){
    p.imgs=(p.imgs||[]).filter(function(u){ return u && !rem[naqaNormImgPath(u)]; });
  }
}
function mergeApplyExistingProducts(map){
  products.forEach(function(p){
    var o=map[p.id]||map[String(p.id)];
    if(!o){ return; } /* never force-visible on empty/partial map — prevents flash */
    mergeApplyScalarOverrides(p, o);
    mergeApplyImgOverrides(p, o);
  });
}
function mergeOverrides(map){
  if(!map) map={};
  mergeInjectNewProducts(map);
  mergeApplyExistingProducts(map);
  naqaForceCatalogStock();
  naqaUnhideIfEmptyCatalog();
}


window.naqaHydrateFsImages = function () {
  var cache = window.__naqaFsCache = window.__naqaFsCache || {};
  var ids = [];
  var seen = {};
  products.forEach(function (p) {
    (p.imgs || []).forEach(function (s) {
      if (typeof s !== "string" || s.indexOf("fs:") !== 0) return;
      var id = s.slice(3);
      if (!id || seen[id] || cache[id]) return;
      seen[id] = 1;
      ids.push(id);
    });
  });
  function apply() {
    var changed = false;
    products.forEach(function (p) {
      if (!Array.isArray(p.imgs)) return;
      p.imgs = p.imgs.map(function (s) {
        if (typeof s === "string" && s.indexOf("fs:") === 0 && cache[s.slice(3)]) {
          changed = true;
          return cache[s.slice(3)];
        }
        return s;
      });
    });
    return changed;
  }
  if (!ids.length || !window.firebase || !firebase.apps || !firebase.apps.length || !firebase.firestore) {
    apply();
    return Promise.resolve(false);
  }
  var db = firebase.firestore();
  return Promise.all(ids.map(function (id) {
    return db.collection("naqa_imgs").doc(id).get().then(function (snap) {
      var j = snap.exists && snap.data() && snap.data().jpeg;
      if (j) cache[id] = "data:image/jpeg;base64," + j;
    }).catch(function () {});
  })).then(apply);
};
/* Storefront trusts only published data/overrides.json (fetched in boot).
   Do NOT merge localStorage naqa_overrides here — that let any browser rewrite prices into WhatsApp. */
try {
  /* Default stock: 3 when missing/empty. Do not wipe uniform stock. */
  products.forEach(function (p) {
    if (p.stock == null || p.stock === "" || !isFinite(Number(p.stock))) p.stock = 3;
    if (p.hidden == null) p.hidden = false;
  });
  naqaForceCatalogStock();
} catch (e) {}
const $=s=>document.querySelector(s);

function esc(v){
  return String(v==null?"":v)
    .split("&").join("&"+"amp;")
    .split("<").join("&"+"lt;")
    .split(">").join("&"+"gt;")
    .split('"').join("&"+"quot;")
    .split("'").join("&"+"#39;");
}
let lang="ar"; try{lang=localStorage.getItem("naqa_lang")||"ar"}catch(e){}
let cart=[]; try{cart=JSON.parse(localStorage.getItem("naqa_cart")||"[]"); if(!Array.isArray(cart)) cart=[]}catch(e){cart=[]}
try{ if(typeof normalizeCart==="function") normalizeCart(); }catch(e){}
let query="", currentCat="all", currentBrand="", currentSort="new", openProductId=null, galleryIndex=0, sheetMode="full", pickQty=1;

const ui={
 ar:{
  search:"ابحثي...", searchHint:"ابحثي عن ماركة أو منتج…", searchBtn:"بحث", searchNo:"ما لقينا نتائج — جرّبي اسم الماركة أو رمز المنتج", searchResults:function(q,n){return "نتائج «"+q+"» · "+n+" منتج";}, searchClearChip:"مسح البحث",
  all:"الكل", care:"عناية", face:"وجه", eyes:"عيون", brows:"حواجب", lips:"شفاه", tools:"أدوات", hair:"شعر",
  shop:"تسوّقي الآن", wa:"واتساب نقاء", products:"المنتجات", catalog:"الكتالوج", count:n=>n+" منتج", empty:"ما لقينا نتائج — جرّبي اسم الماركة أو نوع المنتج (سكراب، سيروم…)",
  cart:"السلة", emptyCart:"السلة فاضية<br/>أضيفي من القائمة", total:"المجموع", checkout:"إتمام الطلب عبر واتساب",
  add:"أضف", addCart:"أضف للسلة", addBoth:"أضف الاثنين", qty:"الكمية", qv:"نظرة سريعة", open:"التفاصيل", del:"حذف", noSku:"رمز المنتج غير متوفر",
  heroTitle:"نقاء — ", heroEm:"عناية ومكياج",
  hero:"متجر عُماني موثوق: عناية كورية ومكياج يومي بأسعار واضحة وتوصيل داخل السلطنة. اختاري منتجك — وأكملي الطلب بواتساب خلال دقائق.",
  alertEmpty:"السلة فاضية", coNeedName:"اكتبي الاسم", coNeedPhone:"اكتبي رقم جوال صحيح", coNeedGov:"اختاري الولاية", stockLimit:"ما في كمية أكثر", greet:"السلام عليكم، أبغى أطلب من نقاء",
  ship:"توصيل عُمان", order:"طلب خلال دقائق", contact:"تواصلي", shopH:"التسوق", orders:"واتساب الطلبات",
  skin:"عناية", faceL:"وجه", hairL:"شعر", admin:"لوحة التحكم", blurb:"عناية ومكياج · متجر عُماني", copy:"نقاء · Naqa · عُمان",
  about:"عن المنتج", how:"طريقة الاستعمال", skinT:"يناسب", also:"قد يعجبكِ أيضاً", same:"باقي منتجات الماركة", back:"رجوع",
  sku:"رمز المنتج", logo:"نقاء", tag:"عناية ومكياج", footAbout:"نقاء — وجهتكِ في عُمان للعناية الأصيلة والمكياج المختار. توصيل داخل السلطنة.", shipBar:"نقاء · توصيل عُمان · تحت ٣٠: +٢ ر.ع · ٣٠+: مجاني · استلام +١.٥", shipFree:"تحت ٣٠: توصيل ٢ · ٣٠+: مجاني · استلام +١.٥", sortNew:"الأحدث", sortLow:"الأقل سعراً", sortHigh:"الأعلى سعراً", sortOff:"الأعلى خصماً", banHotSub:"مختارات الزبائن · ماركات عليها طلب", banYearSub:"عرض −٣٠٪ على منتجات مختارة (سعر القائمة مشطوب)",
  openImg:"اضغطي الصورة للتكبير", barEmpty:"السلة فاضية", barHint:"أضيفي منتجات من القائمة", barItems:n=>n+" منتج في السلة", barOpen:"افتحي السلة", barCheckout:"إتمام الطلب", hot:"الأكثر مبيعاً", year:"عروض نهاية السنة", viewAll:"عرض الكل", offTag:n=>"−"+n+"%",
  quizBtn:"اختبار البشرة ✨", themeDay:"صباحي", themeNight:"مسائي", themeAuto:"تلقائي", docTitle:"نقاء · عناية ومكياج | Naqa Oman",
  saved:"المحفوظات", savedOn:"إخفاء المحفوظات", wishEmpty:"ما في منتجات محفوظة. اضغطي القلب ♥ على أي منتج.",
  coTitle:"إتمام الطلب", coHint:"نجهّز رسالة واتساب ببياناتكِ والمنتجات.", payHint:"تحت ٣٠: توصيل ٢ · من ٣٠: توصيل مجاني (مشطوب) · دفع عند الاستلام: +١.٥ · حساب بنكي: بدون رسوم استلام.",
  coName:"الاسم", coNamePh:"اسمكِ", coPhone:"الجوال", coPhonePh:"9xxxxxxx",
  coGov:"المنطقة", coGovPh:"— اختاري —",
  coRegion:"المحافظة", coRegionPh:"— اختاري —", coPlace:"المنطقة", coPlacePh:"— اختاري —", coAreaFind:"بحث بالاسم", coAreaFindPh:"مثل السيب أو صلالة",
  coNote:"ملاحظة للطلب", coNotePh:"مبنى، أقرب معلم…",
  coCancel:"إلغاء", coSend:"إرسال واتساب",
  payTitle:"طريقة الدفع", payCod:"دفع عند الاستلام", payPaid:"حساب بنكي يدوي · أحوّل ثم أرسل الإيصال", payPending:"بانتظار إثبات الدفع", payPendingHint:"ادفعي لحسابنا البنكي يدوياً (مو بوابة دفع). بدون رسوم استلام. من ٣٠ ر.ع التوصيل يظهر مشطوب = مجاني.",
  payNeed:"اختاري طريقة الدفع", shipFee:"رسوم التوصيل", shipFreeCod:"مثال: ٢٥+٢+١.٥=٢٨.٥ · ٣٠+١.٥=٣١.٥",
  payStatusUnpaid:"غير مدفوع", payStatusPaid:"مدفوع", subTotal:"المجموع الفرعي", grandTotal:"الإجمالي", codFee:"رسوم الدفع عند الاستلام", vatInc:"", vatOf:"منها ضريبة ٥٪", vatLabel:"الضريبة (٥٪ شاملة)", vatBar:"",policyTitle:"",policy1:"",policy2:"",policy3:"",policy4:"",
  govs:["مسقط","ظفار","الباطنة شمال","الباطنة جنوب","الداخلية","الشرقية شمال","الشرقية جنوب","الظاهرة","البريمي","الوسطى","مسندم"]
 },
 en:{
  search:"Search...", searchHint:"Search brand or product…", searchBtn:"Search", searchNo:"No results — try a brand or SKU", searchResults:function(q,n){return "Results for “"+q+"” · "+n+" products";}, searchClearChip:"Clear search",
  all:"All", care:"Skincare", face:"Face", eyes:"Eyes", brows:"Brows", lips:"Lips", tools:"Tools", hair:"Hair",
  shop:"Shop now", wa:"WhatsApp Naqa", products:"Products", catalog:"Catalog", count:n=>n+" products", empty:"No matches — try brand name, SKU, or type (scrub, serum…)",
  cart:"Cart", emptyCart:"Your cart is empty<br/>Add from the list", total:"Total", checkout:"Checkout on WhatsApp",
  add:"Add", addCart:"Add to cart", addBoth:"Add both", qty:"Qty", qv:"Quick view", open:"Details", del:"Remove", noSku:"SKU unavailable",
  heroTitle:"Naqa — ", heroEm:"Care & Makeup",
  hero:"Trusted Omani store: K-beauty and everyday makeup with clear prices and delivery across Oman. Pick your products — finish on WhatsApp in minutes.",
  alertEmpty:"Cart is empty", coNeedName:"Enter your name", coNeedPhone:"Enter a valid mobile number", coNeedGov:"Choose a wilayat", stockLimit:"No more stock", greet:"Hello, I want to order from Naqa",
  ship:"Oman delivery", order:"Order in minutes", contact:"Contact", shopH:"Shop", orders:"Order on WhatsApp",
  skin:"Skincare", faceL:"Face", hairL:"Hair", admin:"Admin", blurb:"Care and makeup · Oman store", copy:"Naqa · Oman",
  about:"About", how:"How to use", skinT:"Best for", also:"You may also like", same:"More from this brand", back:"Back",
  sku:"SKU", logo:"Naqa", tag:"Care & Makeup", footAbout:"Naqa — your Omani destination for authentic care and curated makeup. Delivery across Oman.", shipBar:"Naqa · Oman delivery · under 30: +2 · 30+: free · COD +1.5", shipFree:"Under 30: delivery 2 · 30+: free · COD +1.5", sortNew:"Newest", sortLow:"Lowest price", sortHigh:"Highest price", sortOff:"Biggest discount", banHotSub:"Customer favorites · in-demand brands", banYearSub:"30% off selected items for a limited time",
  openImg:"Tap image to enlarge", barEmpty:"Cart is empty", barHint:"Add products from the list", barItems:n=>n+" items in cart", barOpen:"Open cart", barCheckout:"Checkout", hot:"Best sellers", year:"Year-end deals", viewAll:"View all", offTag:n=>"−"+n+"%",
  quizBtn:"Skin quiz ✨", themeDay:"Day", themeNight:"Night", themeAuto:"Auto", docTitle:"Naqa · Care & Makeup | Naqa Oman",
  saved:"Saved", savedOn:"Hide saved", wishEmpty:"Nothing saved yet. Tap the heart on a product.",
  coTitle:"Checkout", coHint:"We'll prepare a WhatsApp message with your details and products.", payHint:"Under 30: delivery 2 · from 30: free (struck through) · COD: +1.5 · bank account: no COD fee.",
  coName:"Name", coNamePh:"Your name", coPhone:"Phone", coPhonePh:"9xxxxxxx",
  coGov:"Area", coGovPh:"— Choose —",
  coRegion:"Governorate", coRegionPh:"— Choose —", coPlace:"Area", coPlacePh:"— Choose —", coAreaFind:"Search by name", coAreaFindPh:"Seeb, Salalah…",
  coNote:"Order note", coNotePh:"Building, nearest landmark…",
  coCancel:"Cancel", coSend:"Send on WhatsApp",
  payTitle:"Payment method", payCod:"Cash on delivery", payPaid:"Bank account (manual) · transfer then send proof", payPending:"Awaiting payment proof", payPendingHint:"Pay to our bank account manually (no payment gateway). No COD fee. From 30 OMR delivery shows struck-through = free.",
  payNeed:"Choose a payment method", shipFee:"Delivery fee", shipFreeCod:"Example: 25+2+1.5=28.5 · 30+1.5=31.5",
  payStatusUnpaid:"Unpaid", payStatusPaid:"Paid", subTotal:"Subtotal", grandTotal:"Grand total", codFee:"Cash on delivery fee", vatInc:"", vatOf:"of which 5% VAT", vatLabel:"VAT (5% included)", vatBar:"",policyTitle:"",policy1:"",policy2:"",policy3:"",policy4:"",
  govs:["Muscat","Dhofar","North Al Batinah","South Al Batinah","Ad Dakhiliyah","North Ash Sharqiyah","South Ash Sharqiyah","Ad Dhahirah","Al Buraimi","Al Wusta","Musandam"]
 }
};
const catLabel={all:"all","عناية":"care","وجه":"face","عيون":"eyes","حواجب":"brows","شفاه":"lips","أدوات":"tools","شعر":"hair"};
const T=k=>{const v=ui[lang][k];return v!=null?v:(ui.ar[k]!=null?ui.ar[k]:"");};

function cleanProductCopy(s){
  if(!s) return "";
  s=String(s);
  s=s.replace(/\s*من نقاء\s*[—\-–]\s*أصلي،?\s*توصيل داخل عُمان،?\s*والطلب عبر واتساب\.?\s*(SKU\s*\S+\.?)/gi,"");
  s=s.replace(/\s*From Naqa\s*[—\-–]\s*authentic,?\s*Oman delivery,?\s*order on WhatsApp\.?\s*(SKU\s*\S+\.?)/gi,"");
  s=s.replace(/\s*والطلب عبر واتساب\.?/gi,"");
  s=s.replace(/\s*,?\s*order on WhatsApp\.?/gi,"");
  s=s.replace(/\s*SKU\s*[A-Za-z0-9\-]+\.?\s*$/gi,"");
  return s.trim();
}

const money=n=>lang==="en"?(Number(n).toFixed(3)+" OMR"):(Number(n).toFixed(3)+" "+CURRENCY);
const vatRate=()=>((typeof VAT_RATE==="number")?VAT_RATE:0.05);
function productTaxRate(p){
  var m=(p&&p.taxMode)||"vat5";
  if(m==="exempt") return 0;
  if(m==="custom"){
    var r=Number(p.taxCustom);
    return (isFinite(r)&&r>=0)?(r/100):vatRate();
  }
  return vatRate();
}
const vatOf=(amount, rate)=>{
  const r=(rate==null?vatRate():Number(rate));
  const n=Number(amount)||0;
  return r<=0?0:n*r/(1+r);
};
const exVat=(amount, rate)=>(Number(amount)||0)-vatOf(amount, rate);
function cartVatFromLines(lines){
  return (lines||[]).reduce(function(s,x){
    var rate=productTaxRate(x);
    return s+vatOf(Number(x.price)||0, rate)*(Number(x.qty)||0);
  },0);
}
const pname=p=>lang==="en"?(p.nameEn||p.nameAr):(p.nameAr||p.nameEn);
const pdesc=p=>cleanProductCopy(lang==="en"?(p.descEn||p.descAr||""):(p.descAr||p.descEn||""));
const puse=p=>cleanProductCopy(lang==="en"?(p.useEn||p.useAr||""):(p.useAr||p.useEn||""));
const pskin=p=>lang==="en"?(p.skinEn||p.skinAr||""):(p.skinAr||p.skinEn||"");
const pimgs=p=>(Array.isArray(p.imgs)?p.imgs:[]).filter(Boolean).slice(0,6);
function saveCart(){try{localStorage.setItem("naqa_cart",JSON.stringify(cart))}catch(e){}}
function nl2br(t){return esc(t).split("\n").join("<br>");}

function naqaIsNewArrival(p){
  if(!p) return false;
  var at = p.addedAt != null ? Number(p.addedAt) : NaN;
  if(!isFinite(at) && typeof p.addedAt === "string") at = Date.parse(p.addedAt);
  if(isFinite(at) && at > 0) return (Date.now() - at) <= 90 * 24 * 60 * 60 * 1000;
  if(window.__naqaNewIdFloor == null){
    var ids = products.map(function(x){ return Number(x.id) || 0; }).sort(function(a,b){ return b - a; });
    window.__naqaNewIdFloor = ids.length > 40 ? ids[39] : 0;
  }
  return Number(p.id) >= window.__naqaNewIdFloor;
}
