/* events, gestures, boot */
function adjustCardQty(id, delta){
  id = +id;
  var it = cart.find(function(i){ return i.id===id; });
  if(delta>0){
    if(!it){ addToCart(id, 1); return; }
    var p = products.find(function(x){ return x.id===id; });
    if(typeof cartQtyAllowed==="function" && !cartQtyAllowed(p, it.qty + 1)){
      if(typeof toast==="function") toast(p && p.stock!=null && it.qty>=Number(p.stock) ? T("stockLimit") : cartQtyLimitMessage());
      return;
    }
    it.qty++;
    saveCart(); renderCart();
    try{ if(typeof refreshProductCartUI==="function") refreshProductCartUI(); }catch(err){}
    return;
  }
  if(!it) return;
  it.qty--;
  if(it.qty<=0) cart = cart.filter(function(x){ return x.id!==id; });
  saveCart(); renderCart();
  try{ if(typeof refreshProductCartUI==="function") refreshProductCartUI(); }catch(err){}
}
function onCatalogClick(e){
  const wish=e.target.closest("[data-wish]"); if(wish){ e.preventDefault(); e.stopPropagation(); toggleWish(+wish.dataset.wish); return true; }
  const inc=e.target.closest("[data-inc]"); if(inc){ e.preventDefault(); e.stopPropagation(); adjustCardQty(inc.dataset.inc, 1); return true; }
  const dec=e.target.closest("[data-dec]"); if(dec){ e.preventDefault(); e.stopPropagation(); adjustCardQty(dec.dataset.dec, -1); return true; }
  const add=e.target.closest("[data-add]"); if(add){
    e.preventDefault(); e.stopPropagation();
    var pid = Number(add.dataset.add);
    if(pid) addToCart(pid, 1);
    return true;
  }
  const qv=e.target.closest("[data-qv]"); if(qv){ openSheet(+qv.dataset.qv, "qv"); return true; }
  const open=e.target.closest("[data-open]"); if(open){
    /* W-17: card links are real anchors; intercept only plain clicks so
       ctrl/cmd/middle-click opens the product URL in a new tab. */
    if(open.tagName==="A" && (e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||(e.button!=null&&e.button!==0))) return false;
    e.preventDefault(); openSheet(+open.dataset.open, "full"); return true;
  }
  return false;
}
$("#grid").addEventListener("click", onCatalogClick);
/* shelves + brand rails + any future catalog islands */
document.addEventListener("click", function(e){
  if(e.target.closest("#shelves") || e.target.closest("#brandsGrid")){
    onCatalogClick(e);
  }
  var jump = e.target.closest && e.target.closest("[data-cat-jump]");
  if(jump && jump.dataset.catJump){
    e.preventDefault();
    if(typeof closeSheet === "function") closeSheet(true);
    if(typeof openSectionPage === "function") openSectionPage(jump.dataset.catJump);
  }
});
/* capture: reliable Add on cards/shelves (sheet has own handler) */
document.addEventListener("click", function(e){
  var add = e.target.closest && e.target.closest("[data-add]");
  if(!add) return;
  if(e.target.closest && e.target.closest("#sheet")) return; /* sheet.onclick owns adds inside the sheet (pickQty) */
  if(add.getAttribute("data-busy")==="1") return;
  e.preventDefault();
  e.stopPropagation();
  var pid = Number(add.dataset.add);
  if(!pid || typeof addToCart!=="function") return;
  add.setAttribute("data-busy","1");
  try{ addToCart(pid, 1); } finally {
    setTimeout(function(){ try{ add.removeAttribute("data-busy"); }catch(err){} }, 280);
  }
}, true);
function cartBodyInc(inc){
  const it=cart.find(i=>i.id===+inc.dataset.inc);
  if(!it) return;
  const p=products.find(x=>x.id===it.id);
  if(typeof cartQtyAllowed==="function" && !cartQtyAllowed(p, it.qty + 1)){
    if(typeof toast==="function") toast(p && p.stock!=null && it.qty>=Number(p.stock) ? T("stockLimit") : cartQtyLimitMessage());
    return;
  }
  it.qty++; saveCart(); renderCart();
  try{ if(typeof refreshProductCartUI==="function") refreshProductCartUI(); }catch(e){}
}
function cartBodyDec(dec){
  const it=cart.find(i=>i.id===+dec.dataset.dec);
  if(it){ it.qty--; if(it.qty<=0) cart=cart.filter(x=>x.id!==it.id);}
  saveCart(); renderCart();
  try{ if(typeof refreshProductCartUI==="function") refreshProductCartUI(); }catch(e){}
}
$("#cartBody").addEventListener("click", e=>{
  const inc=e.target.closest("[data-inc]"); const dec=e.target.closest("[data-dec]"); const rm=e.target.closest("[data-rm]");
  if(inc){ cartBodyInc(inc); return; }
  if(dec){ cartBodyDec(dec); return; }
  if(rm){ cart=cart.filter(x=>x.id!==+rm.dataset.rm); saveCart(); renderCart(); }
});
$("#wishBtn").onclick=()=>{
  wishView=!wishView;
  if(wishView){
    currentCat="all"; currentBrand=""; currentConcern=""; currentCatalog=""; query="";
    const search=$("#search"); if(search) search.value="";
    document.querySelectorAll("#cats [data-cat]").forEach(x=>x.classList.toggle("on", x.dataset.cat==="all"));
    if(typeof closeSheet==="function") closeSheet(true);
  }
  render();
  if(wishView){ const prod=$("#products"); if(prod) prod.scrollIntoView({behavior:"smooth"}); }
};
$("#cartBtn").onclick=openCart;
$("#closeCart").onclick=closeCart;
$("#overlay").onclick=closeCart;
$("#barGo").onclick=()=>{ openCart(); };
function runSearch(fromSubmit){
  const el=$("#search");
  query = el ? el.value.trim() : "";
  const clr=$("#searchClear"); if(clr) clr.hidden = !query;
  if(query){
    currentCat = "all";
    currentBrand = "";
    currentConcern = "";
    currentCatalog = "";
    wishView = false;
    catalogBrowse = true;
    window.__naqaShelfFilter = "";
    document.querySelectorAll("#cats [data-cat]").forEach(x=>x.classList.toggle("on", x.dataset.cat==="all"));
  } else {
    /* empty search → clean home catalogs */
    currentCatalog = "";
    catalogBrowse = false;
  }
  // Exact single match (SKU / full name) → open full product page
  if(fromSubmit && query && typeof isExactProductMatch==="function"){
    const exact = products.filter(function(p){ return !p.hidden && isExactProductMatch(p, query); });
    if(exact.length === 1){
      try{ naqaNavR({naqa:"q"}, "", "#q/"+encodeURIComponent(query)); }catch(e){}
      render();
      openSheet(exact[0].id, "full");
      return;
    }
  }
  render();
  if(fromSubmit){
    try{
      if(query) naqaNavR({naqa:"q"}, "", "#q/"+encodeURIComponent(query));
      else naqaNavR({naqa:"shop"}, "", "#shop");
    }catch(e){}
    const prod=$("#products");
    if(prod) prod.scrollIntoView({behavior:"smooth", block:"start"});
  }
}
const searchEl=$("#search");
let __naqaSearchT=0;
if(searchEl){
  searchEl.addEventListener("input", e=>{
    query=e.target.value.trim();
    const clr=$("#searchClear"); if(clr) clr.hidden = !query;
    clearTimeout(__naqaSearchT);
    __naqaSearchT=setTimeout(function(){
      if(query){
        currentCat="all";
        currentBrand="";
        currentConcern="";
        currentCatalog="";
        wishView=false;
        catalogBrowse=true;
        window.__naqaShelfFilter="";
        document.querySelectorAll("#cats [data-cat]").forEach(function(x){
          x.classList.toggle("on", x.dataset.cat==="all");
        });
      }
      render();
    }, 120);
  });
  searchEl.addEventListener("keydown", e=>{
    /* W-34: Enter searches and dismisses the mobile keyboard; Esc clears */
    if(e.key==="Enter"){ e.preventDefault(); clearTimeout(__naqaSearchT); runSearch(true); searchEl.blur(); }
    else if(e.key==="Escape"){ e.preventDefault(); query=""; searchEl.value=""; if(searchClear) searchClear.hidden=true; render(); searchEl.blur(); }
  });
}
const searchForm=$("#searchForm");
if(searchForm){
  searchForm.addEventListener("submit", e=>{
    e.preventDefault();
    clearTimeout(__naqaSearchT);
    runSearch(true);
  });
}
const searchClear=$("#searchClear");
if(searchClear){
  searchClear.addEventListener("click", ()=>{
    query="";
    if(searchEl) searchEl.value="";
    searchClear.hidden=true;
    try{ naqaNav({naqa:"shop"}, "", "#shop"); }catch(e){}
    render();
    if(searchEl) searchEl.focus();
  });
}
const searchGo=$("#searchGo");
if(searchGo){
  searchGo.addEventListener("click", e=>{ e.preventDefault(); clearTimeout(__naqaSearchT); runSearch(true); });
}
$("#sortSel").addEventListener("change", e=>{ currentSort=e.target.value; render(); });

document.addEventListener("click", e=>{
  const sh=e.target.closest("[data-shelf]");
  if(sh){
    e.preventDefault();
    if(sh.dataset.shelf==="year"){ currentSort="off"; currentCat="all"; currentBrand=""; query=""; wishView=false; const search=$("#search"); if(search) search.value=""; const sel=$("#sortSel"); if(sel) sel.value="off"; }
    if(sh.dataset.shelf==="hot"){ currentSort="new"; currentCat="all"; currentBrand=""; query=""; wishView=false; const search=$("#search"); if(search) search.value=""; }
    document.querySelectorAll("#cats [data-cat]").forEach(x=>x.classList.toggle("on", x.dataset.cat==="all"));
    render();
    const prod=$("#products"); if(prod) prod.scrollIntoView({behavior:"smooth"});
    return;
  }
  const b=e.target.closest("[data-brand]");
  if(!b || !b.dataset.brand) return;
  e.preventDefault();
  currentBrand=b.dataset.brand;
  currentCat="all";
  query="";
  wishView=false;
  catalogBrowse=true;
  window.__naqaShelfFilter="";
  const search=$("#search"); if(search) search.value="";
  document.querySelectorAll("#cats [data-cat]").forEach(x=>x.classList.toggle("on", x.dataset.cat==="all"));
  closeSheet(true);
  try{ naqaNav({naqa:"brand"}, "", "#b/"+encodeURIComponent(currentBrand)); }catch(e){}
  render();
  if(typeof naqaOpenPageTop==="function") naqaOpenPageTop(); else window.scrollTo(0,0);
});

$("#langBtn").onclick=()=>{ lang=lang==="ar"?"en":"ar"; try{localStorage.setItem("naqa_lang",lang)}catch(e){} try{if(typeof naqaSyncDockLang==="function")naqaSyncDockLang()}catch(e){} try{ var b=document.getElementById("shelves"); if(b) b.__naqaHomeSig=""; }catch(e){} if(typeof renderHomeCatalogs==="function") renderHomeCatalogs(true); render(); };
$("#cats").addEventListener("click", e=>{
  const a=e.target.closest("[data-cat]"); if(!a) return; e.preventDefault();
  closeSheet(true);
  try{ document.body.classList.remove("chrome-hide"); }catch(err){}
  var cat = a.dataset.cat;
  if(typeof openSectionPage==="function"){
    openSectionPage(cat);
  } else {
    /* fallback: filter by category if section pages not loaded */
    naqaSelectCategory(cat);
  }
  /* always land on the products block after a section tap */
  setTimeout(function(){
    try{
      var t = document.getElementById("products") || document.getElementById("grid") || document.getElementById("main");
      if(t) t.scrollIntoView({behavior:"smooth", block:"start"});
      else window.scrollTo(0,0);
    }catch(err){ try{ window.scrollTo(0,0);}catch(e2){} }
  }, 40);
});
document.querySelectorAll("[data-cat-jump]").forEach(el=>{
  el.addEventListener("click", e=>{
    e.preventDefault();
    if(typeof openSectionPage==="function"){ openSectionPage(el.dataset.catJump); return; }
  });
});
$("#checkoutBtn").onclick=()=>{
  if(!cart.length){ alert(T("alertEmpty")); return; }
  try{ closeCart(); }catch(e){}
  openCheckout();
};
$("#checkoutCancel").onclick=closeCheckout;
document.querySelectorAll('input[name="payMethod"]').forEach(function(r){
  r.addEventListener("change", function(){ if(typeof updatePaySum==="function") updatePaySum(); });
});

$("#checkoutBackdrop").onclick=closeCheckout;
$("#checkoutSend").onclick=()=>{
  if(!cart.length){ alert(T("alertEmpty")); return; }
  sendCheckout();
};
$("#lbClose").onclick=closeLightbox;
$("#lightbox").addEventListener("click", e=>{ if(e.target.id==="lightbox"||e.target.id==="lbClose") closeLightbox(); });

/* Pull down at the top of a product closes the sheet.
   Do not reload the page — that was heavy and wiped the shop state. */
(function(){
  let x0=null,y0=null,mode=null;
  const sheet=$("#sheet"), card=$("#sheetCard");
  if(!sheet||!card) return;
  const reset=()=>{ mode=null; x0=null; y0=null; };
  sheet.addEventListener("touchstart", e=>{
    if(e.touches && e.touches.length > 1){ reset(); return; }
    if(!sheet.classList.contains("show") || $("#lightbox").classList.contains("show")) return;
    const tch=e.changedTouches[0];
    const qv=sheet.classList.contains("qv");
    const top=card.getBoundingClientRect().top;
    if(card.scrollTop<=2 && (qv || tch.clientY < top+140)){
      x0=tch.clientX; y0=tch.clientY; mode="pull"; return;
    }
    reset();
  },{passive:true});
  sheet.addEventListener("touchmove", e=>{
    if(e.touches && e.touches.length > 1){ reset(); return; }
    if(mode!=="pull"||x0==null) return;
    const tch=e.changedTouches[0];
    const dx=tch.clientX-x0, dy=tch.clientY-y0;
    if(Math.abs(dx)>Math.abs(dy)+16){ mode=null; return; }
    if(dy>8){ try{ e.preventDefault(); }catch(err){} }
  },{passive:false});
  sheet.addEventListener("touchend", e=>{
    if(mode!=="pull"||x0==null) return;
    const tch=e.changedTouches[0];
    const dy=tch.clientY-y0;
    reset();
    if(dy>42){
      /* Close the product sheet. Do not reload the whole shop. */
      try{
        if(typeof closeSheet==="function") closeSheet();
        else if(typeof history!=="undefined" && history.back) history.back();
      }catch(err){}
    }
  },{passive:true});
  sheet.addEventListener("click", e=>{
    if(e.target===sheet && sheet.classList.contains("qv")) closeSheet();
  });
})();

/* Edge swipe = one history step only.
   Arabic: right→left. English: left→right.
   On a product: history.back() once so 4 products go D→C→B→A→shop.
   Old code closed the sheet and replaceState(#shop) — that skipped the stack.
   Safari may fire a second back; absorb undoes only that extra step. */
(function(){
  var x0=null, y0=null, armed=false, busy=false;
  window.__naqaAbsorbBackUntil = window.__naqaAbsorbBackUntil || 0;
  window.__naqaOurBackPending = window.__naqaOurBackPending || 0;
  function rtl(){ return document.documentElement.dir!=="ltr"; }
  function onBackEdge(x){
    var w=window.innerWidth||360;
    return rtl() ? x>=w-36 : x<=36;
  }
  function isBackSwipe(dx, dy){
    if(Math.abs(dx)<64 || Math.abs(dx)<Math.abs(dy)+10) return false;
    return rtl() ? dx<0 : dx>0;
  }
  function layerOpen(){
    var lb=$("#lightbox"), co=$("#checkoutModal"), qz=$("#quizModal"), dr=$("#drawer"), sh=$("#sheet");
    if(lb && lb.classList.contains("show")) return "light";
    if(co && co.classList.contains("show")) return "check";
    if(qz && qz.classList.contains("show")) return "quiz";
    if(dr && dr.classList.contains("show")) return "cart";
    if(sh && sh.classList.contains("show")) return "sheet";
    return "";
  }
  function stepBackSheet(){
      if(!((window.__naqaProductPushes||0)>0)){
        /* Deep entry: no in-session product push to step back to — close to shop. */
        if(typeof closeSheet==="function") closeSheet();
        return;
      }
      /* One step in the product stack. Do not jump to shop. */
      window.__naqaOurBackPending = (window.__naqaOurBackPending||0) + 1;
      window.__naqaAbsorbBackUntil = Date.now() + 700;
      try{ history.back(); }catch(err){
        window.__naqaOurBackPending = 0;
        if(typeof closeSheet==="function") closeSheet(true);
        if(typeof naqaReleasePageScroll==="function") naqaReleasePageScroll();
        if(typeof naqaRestoreShopScroll==="function") naqaRestoreShopScroll();
      }
  }
  function stepBack(){
    if(busy) return;
    busy=true;
    setTimeout(function(){ busy=false; }, 450);
    var layer=layerOpen();
    if(layer==="light"){ closeLightbox(); return; }
    if(layer==="check"){ closeCheckout(); return; }
    if(layer==="quiz" && typeof closeQuiz==="function"){ closeQuiz(); return; }
    if(layer==="cart"){ closeCart(); return; }
    if(layer==="sheet"){ stepBackSheet(); return; }
    /* Catalog: leave alone. */
  }
  document.addEventListener("touchstart", function(e){
    if(!e.touches || e.touches.length!==1){ armed=false; return; }
    var tch=e.touches[0];
    if(!onBackEdge(tch.clientX)){ armed=false; return; }
    if(e.target && e.target.closest && e.target.closest(".hero-swipe-track, .campaign-products, .carousel-track")){
      armed=false; return;
    }
    x0=tch.clientX; y0=tch.clientY; armed=true;
  }, {passive:true, capture:true});
  document.addEventListener("touchmove", function(e){
    if(!armed || x0==null) return;
    var tch=e.touches && e.touches[0];
    if(!tch) return;
    var dx=tch.clientX-x0, dy=tch.clientY-y0;
    if(Math.abs(dy)>Math.abs(dx)+10 && Math.abs(dy)>16){ armed=false; return; }
    if(Math.abs(dx)>10 && (rtl()?dx<0:dx>0)){
      try{ e.preventDefault(); }catch(err){}
    }
  }, {passive:false, capture:true});
  document.addEventListener("touchend", function(e){
    if(!armed || x0==null) return;
    var tch=e.changedTouches && e.changedTouches[0];
    armed=false;
    if(!tch) return;
    var dx=tch.clientX-x0, dy=tch.clientY-y0;
    x0=null; y0=null;
    if(!isBackSwipe(dx, dy)) return;
    stepBack();
  }, {passive:true, capture:true});
  document.addEventListener("touchcancel", function(){ armed=false; x0=null; y0=null; }, {capture:true});
})();

/* sheet-open touch guard: stop background scroll under quick view */
(function(){
  const sheet=$("#sheet");
  if(!sheet) return;
  sheet.addEventListener("touchmove", function(e){
    if(e.touches && e.touches.length > 1) return;
    if(!sheet.classList.contains("show")) return;
    const allow=e.target.closest && e.target.closest(".sheet-card, .carousel-track, .hero-swipe-track, .campaign-products, .lightbox, .thumbs");
    // if touch is on dimmed backdrop (the sheet element itself) block
    if(e.target===sheet || !allow){
      // still allow if inside card
      if(!(e.target.closest && e.target.closest("#sheetCard, .sheet-card"))){
        e.preventDefault();
      }
    }
  }, {passive:false});
})();


/* popstate: apply one history step. Absorb only a SECOND back (Safari double). */
(function(){
  var routeTimer=0;
  function runRoute(){
    clearTimeout(routeTimer);
    routeTimer=setTimeout(function(){
      if($("#lightbox") && $("#lightbox").classList.contains("show")){ closeLightbox(); return; }
      if(typeof applyRoute==="function") applyRoute();
    }, 0);
  }
  function popstateResyncDepth(){
    try{
      var st=history.state;
      if(st && st.naqa==="product" && typeof st.depth==="number") window.__naqaProductPushes=st.depth;
      else if(!(st && st.naqa==="product")) window.__naqaProductPushes=0;
    }catch(e){}
  }
  function popstateAbsorb(){
    var now=Date.now();
    if(now < (window.__naqaAbsorbBackUntil||0) && (window.__naqaOurBackPending||0)>0){
      /* First pop after our history.back() — apply it (previous product or shop). */
      window.__naqaOurBackPending = Math.max(0, (window.__naqaOurBackPending||0) - 1);
      runRoute();
      return true;
    }
    if(now < (window.__naqaAbsorbBackUntil||0)){
      /* Extra browser back in the same gesture — undo one step only. */
      window.__naqaAbsorbBackUntil = 0;
      try{ history.go(1); }catch(err){}
      return true;
    }
    return false;
  }
  window.addEventListener("popstate", function(){
    /* P0: a cart/checkout layer entry closes its layer and keeps the route below. */
    if(typeof naqaLayerPopstate==="function" && naqaLayerPopstate()) return;
    /* Resync product-chain depth from the landed entry: a product entry
       carries its exact depth; anything else means the chain is exited. */
    popstateResyncDepth();
    if(popstateAbsorb()) return;
    runRoute();
  });
  window.addEventListener("hashchange", function(){
    if(Date.now() < (window.__naqaAbsorbBackUntil||0)) return;
    runRoute();
  });
})();
/* chrome-hide: hysteresis + cooldown — never thrash layout while scrolling */
let __naqaLastY=0;
let __naqaChromeCooldown=0;
let __naqaChromeRAF=0;
function naqaSetChrome(hide){
  const on=document.body.classList.contains("chrome-hide");
  if(hide===on) return;
  const now=Date.now();
  if(now < __naqaChromeCooldown) return;
  if(hide) document.body.classList.add("chrome-hide");
  else document.body.classList.remove("chrome-hide");
  __naqaChromeCooldown = now + 900; // lock toggle ~0.9s — stop flash loops
}
function naqaUpdateChrome(y){
  /* Prefer home catalog shelves as threshold; fall back to products heading */
  const anchor = $("#homeCatalogs") || $("#shelves") || $("#products");
  const thresh = anchor ? Math.max(160, anchor.offsetTop + 40) : 220;
  const delta = y - __naqaLastY;
  __naqaLastY = y;
  // near top always show
  if(y < 60){ naqaSetChrome(false); return; }
  // hide only on clear downward scroll into catalog
  if(y > thresh && delta > 28){ naqaSetChrome(true); return; }
  // show only on clear upward scroll
  if(delta < -36){ naqaSetChrome(false); }
}
window.addEventListener("scroll", ()=>{
  if(document.body.classList.contains("naqa-scroll-lock") ||
     document.body.classList.contains("sheet-open") ||
     document.body.classList.contains("modal-open") ||
     document.body.classList.contains("drawer-open") ||
     ($("#sheet")&&$("#sheet").classList.contains("show")) ||
     ($("#quizModal")&&$("#quizModal").classList.contains("show")) ||
     ($("#checkoutModal")&&$("#checkoutModal").classList.contains("show")) ||
     ($("#drawer")&&$("#drawer").classList.contains("show"))) return;
  // rAF coalesce: one update per frame max
  if(__naqaChromeRAF) return;
  __naqaChromeRAF=1;
  requestAnimationFrame(function(){
    __naqaChromeRAF=0;
    naqaUpdateChrome(window.scrollY||0);
  });
  // IMPORTANT: no history.replaceState on scroll.
  // It fired hashchange → applyRoute → scrollIntoView → jump + image thrash.
}, {passive:true});
document.addEventListener("focusin", function(e){
  if(e.target && e.target.id==="search"){
    __naqaChromeCooldown=0;
    naqaSetChrome(false);
  }
});



var NAQA_OV_CACHE = "naqa_ov_pub_v2";
function naqaApplyOverrides(remote, opts){
  opts = opts || {};
  var map = (remote && typeof remote === "object") ? remote : {};
  var sig = typeof naqaOverridesSig === "function" ? naqaOverridesSig(map) : "";
  if (sig && sig === window.__naqaLastOvSig && opts.render !== true) {
    /* identical to last applied — skip merge/render FOUC */
    return;
  }
  if (typeof mergeOverridesVersioned === "function") mergeOverridesVersioned(map, !!opts.cloud);
  else if (typeof mergeOverrides === "function") mergeOverrides(map);
  try {
    if (Object.keys(map).length) sessionStorage.setItem(NAQA_OV_CACHE, JSON.stringify(map));
  } catch (e) {}
  window.__naqaLastOvSig = sig;
  if (opts.render === false) return;
  if (typeof naqaRequestRender === "function") naqaRequestRender({ delay: 32 });
  else if (typeof render === "function") render();
}
function bootScrollContain(){
  try{
    if(window.history && "scrollRestoration" in window.history){
      window.history.scrollRestoration = "manual";
    }
  }catch(e){}
  try{
    document.documentElement.style.overscrollBehaviorY = "contain";
    document.body.style.overscrollBehaviorY = "contain";
  }catch(e){}
}
function bootRequireCatalog(){
  if(!products.length) throw new Error("catalog missing (data/products.min.js)");
}
function bootApplyCachedOverrides(){
  /* Instant: last known public overrides (session) — kills flash of hidden items */
  try {
    var cached = JSON.parse(sessionStorage.getItem(NAQA_OV_CACHE) || "null");
    if (cached && typeof cached === "object") naqaApplyOverrides(cached, { render: false, cloud: true });
  } catch (e) {}
}
function bootWireWaAndYear(){
  const wa="https://wa.me/"+naqaWaNumber();
  $("#waFooter").href=wa; $("#waFloat").href=wa; $("#waHero").href=wa; try{var __dw=document.getElementById("dockWa"); if(__dw) __dw.href=wa;}catch(__e){}
  $("#yr").textContent=new Date().getFullYear();
}
function bootFirstPaint(){
  /* First paint after cache (if any). Cloud re-render when ready. */
  try { if (typeof naqaForceCatalogStock === "function") naqaForceCatalogStock(); } catch (e) {}
  try {
    products.forEach(function (p) {
      if (p.stock == null || p.stock === "" || !isFinite(Number(p.stock))) p.stock = 3;
    });
  } catch (e) {}
  render();
  applyRoute();
  try { window.__naqaBootQuietUntil = Date.now() + 900; } catch (e) {}
}
function bootMarkReady(){
  try{
    window.__naqaBooted = true;
    var be=document.getElementById("bootError"); if(be) be.hidden=true;
    var sh=document.getElementById("sheet");
    if(!sh || !sh.classList.contains("show")) document.documentElement.classList.remove("sku-boot");
  }catch(e){}
}
function bootFetchDetails(){
  /* Lazy product copy — merge quietly; re-render only if product sheet is open */
  fetch("data/products.detail.json?v=1.4.42").then(function(res){ return res.ok ? res.json() : null; }).then(function(d){
    if (!d || typeof naqaMergeProductDetails !== "function") return;
    naqaMergeProductDetails(d);
    try {
      var sh = document.getElementById("sheet");
      if (sh && sh.classList.contains("show") && typeof openProductId !== "undefined" && openProductId && typeof openSheet === "function") {
        openSheet(openProductId, (typeof sheetMode !== "undefined" ? sheetMode : "full"), false);
      }
      /* no full-page render — first paint already correct */
    } catch (e) {}
  }).catch(function(){});
}
function bootFetchOverrides(){
  /* Static overrides fallback — skip render if signature unchanged (FOUC) */
  /* W-68: stable versioned URL + HTTP revalidation (no Date.now buster) */
  fetch("data/overrides.json?v=1.4.42", { cache: "no-cache" }).then(function(res){ return res.ok ? res.json() : {}; }).then(function(j){
    if (!j || typeof j !== "object" || !Object.keys(j).length) return;
    var sig = typeof naqaOverridesSig === "function" ? naqaOverridesSig(j) : "";
    if (sig && sig === window.__naqaLastOvSig) return;
    naqaApplyOverrides(j, { render: false });
    window.__naqaLastOvSig = sig;
    if (typeof naqaRequestRender === "function") naqaRequestRender({ delay: 48 });
    else if (typeof render === "function") render();
  }).catch(function(){});
}
function bootShowError(err){
  try{ document.documentElement.classList.remove("sku-boot"); }catch(e){}
  const b=document.createElement("div");
  b.id="bootError";
  b.setAttribute("role","alert");
  b.style.cssText="padding:20px;background:#fee;color:#900;direction:rtl";
  b.textContent="خطأ: "+(err&&err.message?err.message:err);
  document.body.prepend(b);
}
function boot(){
  try{
    bootScrollContain();
    /* Public store: cloud overrides. Cache last map so hidden products do not flash. */
    bootRequireCatalog();
    bootApplyCachedOverrides();
    bootWireWaAndYear();
    if(typeof featuresBoot==="function") featuresBoot();
    if(typeof fillAreas==="function") fillAreas();
    bootFirstPaint();
    bootMarkReady();
    bootFetchDetails();
    bootFetchOverrides();
  }catch(err){
    bootShowError(err);
  }
}
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", boot); else boot();

/* Home curated catalogs */
document.addEventListener("click", function(e){
  var t = e.target.closest && e.target.closest("[data-open-catalog]");
  if(!t) return;
  e.preventDefault();
  var k = t.getAttribute("data-open-catalog");
  if(!k) return;
  if(k === "off") k = "eoy";
  if(typeof openCatalog === "function") openCatalog(k);
});

document.addEventListener("click", function(e){
  var b = e.target.closest && e.target.closest(".campaign-all[data-brand], .campaign-banner[data-brand]");
  if(!b) return;
  var brand = b.getAttribute("data-brand");
  if(!brand) return;
  e.preventDefault();
  e.stopPropagation();
  currentBrand = brand; currentCatalog=""; currentCat="all"; currentConcern="";
  if(typeof wishView!=="undefined") wishView=false; query=""; catalogBrowse=true;
  window.__naqaShelfFilter="";
  try{ naqaNav({naqa:"brand"},"","#b/"+encodeURIComponent(brand)); }catch(err){}
  if(typeof render==="function") render();
  if(typeof naqaOpenPageTop==="function") naqaOpenPageTop(); else window.scrollTo(0,0);
});


/* Bottom dock: home / cats / brands / cart / WhatsApp — liquid glass capsule.
   Lens (#dockLens) is anchored left:0 in CSS; JS only sets width + translateX
   from measured rects, so RTL/LTR and resize both land on the active item. */
function naqaDockLensFx(){
  return document.getElementById("dockLensFx");
}
function naqaSetLensPress(sx, sy){
  var fx = naqaDockLensFx();
  if(!fx) return;
  fx.style.setProperty("--lens-sx", sx);
  fx.style.setProperty("--lens-sy", sy);
}
function naqaSquashDockLens(lens){
  var fx = naqaDockLensFx();
  if(!fx) return;
  /* CSS keyframes on the inner glass element only — no WAAPI scale over
     a transitioning transform, which Safari composited away on device. */
  fx.classList.remove("is-squashing");
  void fx.offsetWidth; /* reflow so iOS restarts the animation */
  fx.classList.add("is-squashing");
  var done = function(){
    fx.classList.remove("is-squashing");
    fx.removeEventListener("animationend", done);
  };
  fx.addEventListener("animationend", done);
  clearTimeout(lens.__naqaSquashClear);
  lens.__naqaSquashClear = setTimeout(done, 520);
}
function naqaCancelDockSquash(lens){
  if(lens.__naqaSquashT){ clearTimeout(lens.__naqaSquashT); lens.__naqaSquashT = null; }
  if(lens.__naqaSquashClear){ clearTimeout(lens.__naqaSquashClear); lens.__naqaSquashClear = null; }
  if(lens.__naqaSquashOnEnd){
    lens.removeEventListener("transitionend", lens.__naqaSquashOnEnd);
    lens.__naqaSquashOnEnd = null;
  }
  var fx = naqaDockLensFx();
  if(fx) fx.classList.remove("is-squashing");
}
function naqaSettleDockLens(lens, moved){
  lens.classList.remove("pressed");
  naqaSetLensPress("1", "1");
  if(!moved) return;
  /* Start the squash when the slide actually ends, so its peak lands on
     the visual stop; fallback timer if transitionend never fires. */
  var started = false;
  function startSquash(){
    if(started) return;
    started = true;
    if(lens.__naqaSquashOnEnd){
      lens.removeEventListener("transitionend", lens.__naqaSquashOnEnd);
      lens.__naqaSquashOnEnd = null;
    }
    if(lens.__naqaSquashT){ clearTimeout(lens.__naqaSquashT); lens.__naqaSquashT = null; }
    naqaSquashDockLens(lens);
  }
  lens.__naqaSquashOnEnd = function(e){
    if(e.target !== lens) return;
    if(e.propertyName !== "transform" && e.propertyName !== "-webkit-transform") return;
    startSquash();
  };
  lens.addEventListener("transitionend", lens.__naqaSquashOnEnd);
  lens.__naqaSquashT = setTimeout(startSquash, 420);
}
function naqaDockLensMoved(lens, nextX, stretch){
  /* Press-preview (stretch) must not consume the move: settle compares
     against the last settled x, or a plain tap never squashes. */
  var moved = !stretch && typeof lens.__naqaLensX === "number" && Math.abs(nextX - lens.__naqaLensX) > 4;
  if(!stretch) lens.__naqaLensX = nextX;
  return moved;
}
function naqaPlaceDockLens(item, stretch){
  try{
    var dock = document.getElementById("dock");
    var lens = document.getElementById("dockLens");
    if(!dock || !lens) return;
    var target = item || dock.querySelector(".dock-item.on");
    if(!target) return;
    var d = dock.getBoundingClientRect();
    var r = target.getBoundingClientRect();
    if(!d.width || !r.width) return; /* dock hidden (sheet/desktop): retry on next set/resize */
    var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var nextX = (r.left - d.left) - (stretch ? 5 : 0);
    var moved = naqaDockLensMoved(lens, nextX, stretch);
    lens.style.width = (r.width + (stretch ? 10 : 0)) + "px";
    lens.style.setProperty("--lens-x", nextX + "px");
    /* Re-placing on the same item (render/resize after a tap) must not
       cancel the pending settle squash. */
    if(stretch || moved) naqaCancelDockSquash(lens);
    if(reduced){
      naqaCancelDockSquash(lens);
      lens.classList.remove("pressed");
      naqaSetLensPress("1", "1");
    } else if(stretch){
      /* grow a little under the finger while pressing/dragging */
      lens.classList.add("pressed");
      naqaSetLensPress("1.05", "1.14");
    } else {
      naqaSettleDockLens(lens, moved);
    }
  }catch(e){}
}
function naqaSetDockOn(which){
  try{
    document.querySelectorAll("#dock .dock-item").forEach(function(el){
      el.classList.toggle("on", el.getAttribute("data-dock")===which);
    });
    requestAnimationFrame(function(){ naqaPlaceDockLens(); });
  }catch(e){}
}
function naqaSyncDockLang(){
  try{
    var en = (typeof lang!=="undefined" && lang==="en");
    document.querySelectorAll("#dock .dock-lab").forEach(function(lab){
      var v = en ? lab.getAttribute("data-en") : lab.getAttribute("data-ar");
      if(v) lab.textContent = v;
    });
    var dock = document.getElementById("dock");
    if(dock) dock.setAttribute("aria-label", en ? "Quick navigation" : "تنقل سريع");
    requestAnimationFrame(function(){ naqaPlaceDockLens(); });
  }catch(e){}
}
function naqaSyncDockCartBadge(){
  try{
    var n = 0;
    if(typeof cart!=="undefined" && cart && cart.length){
      n = cart.reduce(function(s,i){ return s+(Number(i.qty)||0); }, 0);
    }
    var b = document.getElementById("dockCartBadge");
    if(!b) return;
    if(n>0){ b.hidden=false; b.textContent = n>99 ? "99+" : String(n); }
    else { b.hidden=true; b.textContent="0"; }
  }catch(e){}
}

function naqaListBrands(){
  var map = {};
  (products||[]).forEach(function(p){
    if(!p || p.hidden) return;
    var b = String(p.brand||"").trim();
    if(!b) return;
    map[b] = (map[b]||0) + 1;
  });
  return Object.keys(map).sort(function(a,b){
    return map[b]-map[a] || a.localeCompare(b);
  }).map(function(name){ return { name:name, count:map[name] }; });
}
function brandPanelShortName(name){
  var map = {
    "Makeup Revolution": "Revolution",
    "Beauty of Joseon": "Joseon",
    "La Roche-Posay": "La Roche",
    "BaByliss PRO": "BaByliss",
    "Nuova Donatella": "Donatella",
    "The Ordinary": "Ordinary",
    "Skin Doctor": "Skin Doctor",
    "Dr.Melaxin": "Dr.Melaxin",
    "EQQUALBERRY": "Eqqualberry",
    "LIANGYAN": "Liangyan",
    "Mary&May": "Mary&May",
    "Neutrogena": "Neutrogena",
    "Numbuzin": "Numbuzin",
    "ViveLab": "ViveLab"
  };
  return map[name] || name;
}
function brandPanelLogo(name){
  return (typeof resolveBrandLogo==="function") ? resolveBrandLogo(name) : ((typeof BRAND_LOGO!=="undefined" && BRAND_LOGO[name]) ? BRAND_LOGO[name] : "");
}
function brandPanelDomain(name){
  return (typeof resolveBrandDomain==="function") ? resolveBrandDomain(name) : ((typeof BRAND_DOMAIN!=="undefined" && BRAND_DOMAIN[name]) ? BRAND_DOMAIN[name] : "");
}
function brandPanelSrc(name){
  var logo = brandPanelLogo(name);
  var dom = brandPanelDomain(name);
  return (logo && typeof brandAssetUrl==="function" ? brandAssetUrl(logo) : logo) || (dom ? ("https://www.google.com/s2/favicons?domain="+encodeURIComponent(dom)+"&sz=256") : "");
}
function brandPanelTile(row, en){
  var initials = String(row.name||"?").replace(/[^A-Za-z\u0600-\u06FF0-9]/g,"").slice(0,2).toUpperCase() || "•";
  var src = brandPanelSrc(row.name);
  var showName = brandPanelShortName(row.name);
  var q = String.fromCharCode(39);
  var markHtml = src
    ? ('<span class="brands-logo-wrap"><img class="brand-logo" alt="'+esc(row.name)+'" width="64" height="64" loading="lazy" decoding="async" src="'+src+'" data-i="'+esc(initials)+'" onerror="this.onerror=null;this.replaceWith(Object.assign(document.createElement('+q+'span'+q+'),{className:'+q+'brand-mono'+q+',textContent:this.dataset.i}))"></span>')
    : ('<span class="brands-logo-wrap"><span class="brand-mono" aria-hidden="true">'+esc(initials)+'</span></span>');
  return '<button type="button" class="brands-tile" data-pick-brand="'+esc(row.name)+'" title="'+esc(row.name)+'">'
    + markHtml
    + '<span class="b-name">'+esc(showName)+'</span>'
    + '<span class="b-count">'+(en ? (row.count+" items") : (row.count+" منتج"))+'</span>'
    + '</button>';
}
function openBrandsPanelBody(panel){
  try{
    var bodyEl = panel.querySelector(".brands-panel-body");
    if(bodyEl){
      bodyEl.setAttribute("id", "brandsPanelBody");
      bodyEl.style.overflowY = "scroll";
      bodyEl.style.webkitOverflowScrolling = "touch";
      bodyEl.scrollTop = 0;
    }
  }catch(e){}
}
function openBrandsPanel(){
  var panel = document.getElementById("brandsPanel");
  var grid = document.getElementById("brandsPanelGrid");
  if(!panel || !grid) return;
  try{ if(typeof closeCatsPanel==="function") closeCatsPanel(true); }catch(e){}
  try{ if(typeof closeSectionsPanel==="function") closeSectionsPanel(true); }catch(e){}
  var en = (typeof lang!=="undefined" && lang==="en");
  var title = document.getElementById("brandsPanelTitle");
  if(title) title.textContent = en ? "Brands" : "الماركات";
  var list = naqaListBrands();
  grid.innerHTML = list.map(function(row){ return brandPanelTile(row, en); }).join("") || ('<p class="note">'+(en?"No brands":"لا ماركات")+'</p>');
  panel.hidden = false;
  panel.classList.add("show");
  document.body.classList.add("brands-open");
  /* Do NOT use naqaScrollLock here — it freezes iOS touch scroll inside the panel.
     Body scroll is blocked via CSS (overflow:hidden) only. */
  openBrandsPanelBody(panel);
  try{ naqaNav({naqa:"brands"}, "", "#brands"); }catch(e){}
  naqaSetDockOn("brands");
}
function closeBrandsPanel(fromRoute){
  var panel = document.getElementById("brandsPanel");
  if(!panel) return;
  panel.classList.remove("show");
  panel.hidden = true;
  document.body.classList.remove("brands-open");
  /* no scroll-lock unlock — brands panel no longer uses naqaScrollLock */
  if(!fromRoute){
    try{
      if((location.hash||"").replace(/^#/,"")==="brands") naqaNav({naqa:"shop"}, "", "#shop");
    }catch(e){}
  }
}

/* Categories panel — mirror brands panel (dock → dedicated space) */
var NAQA_CAT_TILES = [
  { id:"all", ar:"الكل", en:"All", em:"▣" },
  { id:"عناية", ar:"عناية", en:"Care", em:"✨" },
  { id:"وجه", ar:"وجه", en:"Face", em:"💄" },
  { id:"شفاه", ar:"شفاه", en:"Lips", em:"💋" },
  { id:"عيون", ar:"عيون", en:"Eyes", em:"👁" },
  { id:"حواجب", ar:"حواجب", en:"Brows", em:"✏️" },
  { id:"أدوات", ar:"أدوات", en:"Tools", em:"🔧" },
  { id:"شعر", ar:"شعر", en:"Hair", em:"🧴" }
];
function naqaCountCat(catId){
  var n = 0;
  (products||[]).forEach(function(p){
    if(!p || p.hidden) return;
    if(catId==="all"){ n++; return; }
    if(p.cat === catId) n++;
  });
  return n;
}
function openCatsPanel(){
  var panel = document.getElementById("catsPanel");
  var grid = document.getElementById("catsPanelGrid");
  if(!panel || !grid) return;
  try{ if(typeof closeBrandsPanel==="function") closeBrandsPanel(true); }catch(e){}
  var en = (typeof lang!=="undefined" && lang==="en");
  var title = document.getElementById("catsPanelTitle");
  if(title) title.textContent = en ? "Categories" : "الأقسام";
  grid.innerHTML = NAQA_CAT_TILES.map(function(row){
    var label = en ? row.en : row.ar;
    var count = naqaCountCat(row.id);
    return '<button type="button" class="cats-tile" data-pick-cat="'+esc(row.id)+'">'
      + '<span class="c-em" aria-hidden="true">'+row.em+'</span>'
      + '<span class="c-name">'+esc(label)+'</span>'
      + '<span class="c-count">'+(en ? (count+" items") : (count+" منتج"))+'</span>'
      + '</button>';
  }).join("");
  panel.hidden = false;
  panel.classList.add("show");
  document.body.classList.add("cats-open");
  try{
    var bodyEl = panel.querySelector(".brands-panel-body");
    if(bodyEl){
      bodyEl.setAttribute("id", "catsPanelBody");
      bodyEl.style.overflowY = "scroll";
      bodyEl.style.webkitOverflowScrolling = "touch";
      bodyEl.scrollTop = 0;
    }
  }catch(e){}
  try{ naqaNav({naqa:"cats"}, "", "#sections"); }catch(e){}
  naqaSetDockOn("cats");
}
function closeCatsPanel(fromRoute){
  var panel = document.getElementById("catsPanel");
  if(!panel) return;
  panel.classList.remove("show");
  panel.hidden = true;
  document.body.classList.remove("cats-open");
  try{
    var sp = document.getElementById("sectionsPanel");
    if(sp){ sp.classList.remove("show"); sp.hidden = true; }
    document.body.classList.remove("sections-open");
  }catch(e){}
  if(!fromRoute){
    try{
      if((location.hash||"").replace(/^#/,"")==="sections") naqaNav({naqa:"shop"}, "", "#shop");
    }catch(e){}
  }
}
function pickCatFromPanel(catId){
  if(!catId) return;
  closeCatsPanel(true);
  try{ if(typeof closeSectionsPanel==="function") closeSectionsPanel(true); }catch(e){}
  try{ if(typeof closeSheet==="function") closeSheet(true); }catch(e){}
  /* Prefer curated section page when available (care/face maps → catalogs) */
  if(typeof openSectionPage==="function" && catId !== "all"){
    openSectionPage(catId);
    naqaSetDockOn("home");
    return;
  }
  naqaSelectCategory(catId, { browse: catId !== "all", dock: true });
  if(catId !== "all"){
    var p = document.getElementById("products");
    if(p) p.scrollIntoView({behavior:"smooth", block:"start"});
  } else {
    window.scrollTo({top:0, behavior:"smooth"});
  }
}
window.openCatsPanel = openCatsPanel;
window.closeCatsPanel = closeCatsPanel;
window.pickCatFromPanel = pickCatFromPanel;
window.openSectionsPanel = openCatsPanel;
window.closeSectionsPanel = closeCatsPanel;
window.pickSectionFromPanel = pickCatFromPanel;


function pickBrandFromPanel(name){
  if(!name) return;
  closeBrandsPanel(true);
  currentBrand = name;
  currentCat = "all";
  currentCatalog = "";
  currentConcern = "";
  query = "";
  if(typeof wishView!=="undefined") wishView = false;
  catalogBrowse = true;
  window.__naqaShelfFilter = "";
  var s = document.getElementById("search"); if(s) s.value = "";
  document.querySelectorAll("#cats [data-cat]").forEach(function(b){
    b.classList.toggle("on", b.dataset.cat==="all");
  });
  try{ naqaNav({naqa:"brand"}, "", "#b/"+encodeURIComponent(name)); }catch(e){}
  if(typeof render==="function") render();
  var p = document.getElementById("products");
  if(p) p.scrollIntoView({behavior:"smooth", block:"start"});
  naqaSetDockOn("home");
}


function bindDockPanelClicks(){
  try{
    var bc = document.getElementById("brandsClose");
    if(bc && !bc.__naqa){ bc.__naqa=1; bc.onclick=function(){ closeBrandsPanel(); naqaSetDockOn("home"); }; }
    var bg = document.getElementById("brandsPanelGrid");
    if(bg && !bg.__naqa){
      bg.__naqa=1;
      bg.addEventListener("click", function(e){
        var t = e.target.closest("[data-pick-brand]");
        if(!t) return;
        pickBrandFromPanel(t.getAttribute("data-pick-brand"));
      });
    }
    var cc = document.getElementById("catsClose");
    if(cc && !cc.__naqa){ cc.__naqa=1; cc.onclick=function(){ closeCatsPanel(); naqaSetDockOn("home"); }; }
    var cg = document.getElementById("catsPanelGrid");
    if(cg && !cg.__naqa){
      cg.__naqa=1;
      cg.addEventListener("click", function(e){
        var t = e.target.closest("[data-pick-cat]");
        if(!t) return;
        pickCatFromPanel(t.getAttribute("data-pick-cat"));
      });
    }
  }catch(e){}
}
function dockGoHome(){
  naqaSetDockOn("home");
  try{ if(typeof closeSheet==="function") closeSheet(true); }catch(err){}
  try{ if(typeof closeCart==="function") closeCart(); }catch(err){}
  try{ if(typeof closeCatsPanel==="function") closeCatsPanel(true); }catch(err){}
  try{ if(typeof closeBrandsPanel==="function") closeBrandsPanel(true); }catch(err){}
  try{
    currentCat="all"; currentBrand=""; currentCatalog=""; currentConcern=""; query="";
    if(typeof wishView!=="undefined") wishView=false;
    catalogBrowse=false;
    var s=document.getElementById("search"); if(s) s.value="";
    var clr=document.getElementById("searchClear"); if(clr) clr.hidden=true;
    document.querySelectorAll("#cats [data-cat]").forEach(function(b){ b.classList.toggle("on", b.dataset.cat==="all"); });
    if(typeof render==="function") render();
    naqaNav({naqa:"home"},"","#shop");
  }catch(err){}
  window.scrollTo({top:0, behavior:"smooth"});
}
function dockItemClick(e){
  var dockEl = document.getElementById("dock");
  if(dockEl && dockEl.__naqaSuppressClick && Date.now() - dockEl.__naqaSuppressClick < 400) return;
  var item = e.target.closest("[data-dock]");
  if(!item) return;
  var k = item.getAttribute("data-dock");
  if(k==="wa"){ naqaSetDockOn("wa"); return; } /* link handles open */
  e.preventDefault();
  if(k==="home"){ dockGoHome(); return; }
  if(k==="cats"){
    naqaSetDockOn("cats");
    if(typeof openCatsPanel==="function") openCatsPanel();
    return;
  }
  if(k==="brands"){
    naqaSetDockOn("brands");
    if(typeof openBrandsPanel==="function") openBrandsPanel();
    return;
  }
  if(k==="cart"){
    naqaSetDockOn("cart");
    if(typeof openCart==="function") openCart();
  }
}
function naqaBindDock(){
  var dock = document.getElementById("dock");
  if(!dock || dock.__naqaBound) return;
  dock.__naqaBound = true;
  naqaSyncDockLang();
  bindDockPanelClicks();
  naqaSyncDockCartBadge();
  try{
    var wa = document.getElementById("dockWa");
    var n = (typeof naqaWaNumber==="function") ? naqaWaNumber() : "";
    if(wa && n) wa.href = "https://wa.me/"+String(n).replace(/\D/g,"");
  }catch(e){}
  dock.addEventListener("click", dockItemClick);
  /* Liquid-glass lens: press previews stretched, drag follows the finger,
     release on another item activates it; a plain tap keeps the click path. */
  var drag = null;
  function itemAt(x){
    var items = dock.querySelectorAll(".dock-item");
    for(var i=0;i<items.length;i++){
      var r = items[i].getBoundingClientRect();
      if(x >= r.left && x <= r.right) return items[i];
    }
    return null;
  }
  dock.addEventListener("pointerdown", function(e){
    var item = e.target.closest("[data-dock]");
    if(!item) return;
    drag = { start:item, cur:item, x:e.clientX, moved:false, id:e.pointerId };
    naqaPlaceDockLens(item, true);
  });
  dock.addEventListener("pointermove", function(e){
    if(!drag || e.pointerId !== drag.id) return;
    if(!drag.moved && Math.abs(e.clientX - drag.x) > 8){
      drag.moved = true;
      try{ dock.setPointerCapture(e.pointerId); }catch(err){}
    }
    if(drag.moved){
      var item = itemAt(e.clientX);
      if(item && item !== drag.cur){ drag.cur = item; naqaPlaceDockLens(item, true); }
    }
  });
  function endDrag(e, activate){
    if(!drag || e.pointerId !== drag.id) return;
    var d = drag; drag = null;
    if(activate && d.moved && d.cur && d.cur !== d.start){
      dock.__naqaSuppressClick = Date.now();
      d.cur.click();
    } else {
      naqaPlaceDockLens();
    }
  }
  dock.addEventListener("pointerup", function(e){ endDrag(e, true); });
  dock.addEventListener("pointercancel", function(e){ endDrag(e, false); });
  window.addEventListener("resize", function(){ naqaPlaceDockLens(); });
  window.addEventListener("orientationchange", function(){
    setTimeout(function(){ naqaPlaceDockLens(); }, 60);
  });
  requestAnimationFrame(function(){ naqaPlaceDockLens(); });
}
try{
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", naqaBindDock);
  else naqaBindDock();
}catch(e){}
