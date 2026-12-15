/* body scroll lock while sheet open — uses naqaScrollLock */
function lockBodyScroll(){
  document.documentElement.classList.add("sheet-open");
  document.body.classList.add("sheet-open");
  /* One lock for the sheet. Opening another product must not stack locks
     or the shop stays frozen after you go back. */
  if(window.__naqaSheetLocked) return;
  window.__naqaSheetLocked=true;
  if(window.naqaScrollLock) naqaScrollLock.lock();
}
function unlockBodyScroll(){
  document.documentElement.classList.remove("sheet-open");
  document.body.classList.remove("sheet-open");
  if(!window.__naqaSheetLocked) return;
  window.__naqaSheetLocked=false;
  if(window.naqaScrollLock) naqaScrollLock.unlock();
}
function naqaShopIsClear(){
  function on(id){ var el=document.getElementById(id); return !!(el && el.classList.contains("show")); }
  return !on("sheet") && !on("lightbox") && !on("drawer") && !on("checkoutModal") && !on("quizModal");
}
function naqaReleasePageScroll(){
  if(!naqaShopIsClear()) return;
  document.documentElement.classList.remove("sku-boot");
  document.documentElement.classList.remove("sheet-open");
  document.body.classList.remove("sheet-open");
  window.__naqaSheetLocked=false;
  if(window.naqaScrollLock && naqaScrollLock.forceUnlock){
    try{ naqaScrollLock.forceUnlock(); }catch(e){}
  }
}
function naqaRememberShopScroll(){
  if(window.__naqaReturnY != null) return;
  window.__naqaReturnY = window.scrollY || document.documentElement.scrollTop || 0;
  try{ if("scrollRestoration" in history) history.scrollRestoration = "manual"; }catch(e){}
}
function naqaRestoreShopScroll(){
  var y = window.__naqaReturnY;
  if(y == null) return;
  window.__naqaReturnY = null;
  function go(){ window.scrollTo(0, y); }
  go();
  requestAnimationFrame(go);
  setTimeout(go, 60);
  setTimeout(go, 180);
}
window.naqaRestoreShopScroll = naqaRestoreShopScroll;


/** نص المنتج للمطابقة (اسم + فئة) */
function naqaTextBlob(p){
  return String((p&&p.nameAr)||"")+" "+String((p&&p.nameEn)||"")+" "+String((p&&p.cat)||"")+" "+String((p&&p.brand)||"");
}
function naqaHasKW(blob, kws){
  var b=String(blob||"").toLowerCase();
  for(var i=0;i<kws.length;i++){ if(b.indexOf(String(kws[i]).toLowerCase())>=0) return true; }
  return false;
}
function pairVisible(p){
  return products.filter(function(x){
    return x && x.id!==p.id && !x.hidden && !(x.stock!=null && Number(x.stock)<=0);
  });
}
function pairCareRoles(blob){
  if(naqaHasKW(blob,["سيروم","serum","retinol","فيتامين","vitamin c","niacin","نياس"])){
    return [["واقي","sunscreen","spf","sun cream","suncream"],["مرطب","moistur","cream","كريم","lotion","هيالورون","hyaluron"],["تونر","toner"],["غسول","cleanser","wash"]];
  }
  if(naqaHasKW(blob,["غسول","cleanser","cleansing","foam wash","facial wash","wash"])){
    return [["تونر","toner"],["سيروم","serum"],["مرطب","moistur","كريم","cream"],["واقي","spf","sunscreen"]];
  }
  if(naqaHasKW(blob,["تونر","toner"])){
    return [["سيروم","serum"],["مرطب","moistur","كريم","cream"],["واقي","spf","sunscreen"],["غسول","cleanser"]];
  }
  if(naqaHasKW(blob,["واقي","spf","sunscreen","sun "])){
    return [["مرطب","moistur","كريم","cream"],["سيروم","serum"],["تونر","toner"],["غسول","cleanser"]];
  }
  return null;
}
function pairHairLipRoles(p, blob){
  if(naqaHasKW(blob,["شامبو","shampoo"])){
    return [["بلسم","conditioner","condit"],["زيت","oil","mask","ماسك"],["سيروم شعر","hair serum"],["غسول","wash"]];
  }
  if(naqaHasKW(blob,["بلسم","conditioner"])){
    return [["شامبو","shampoo"],["زيت","oil","mask","ماسك"],["سيروم شعر","hair serum"]];
  }
  if(p.cat==="شفاه" || naqaHasKW(blob,["lip","شفاه","أحمر","محدد","gloss","plumper"])){
    return [["محدد","liner"],["بلمبر","plumper","gloss","جلوس","أحمر"],["مرطب شفاه","lip balm","balm"]];
  }
  if(p.cat==="شعر" || naqaHasKW(blob,["hair","شعر"])){
    return [["شامبو","shampoo"],["بلسم","conditioner"],["زيت","oil","mask","ماسك"]];
  }
  return [["سيروم","serum"],["مرطب","moistur","كريم","cream"],["واقي","spf","sunscreen"],["تونر","toner"]];
}
function pairRoles(p, blob){
  return pairCareRoles(blob) || pairHairLipRoles(p, blob);
}
function pairTake(state, visible, pred){
  if(state.picked.length>=state.max) return;
  var hit=visible.find(function(x){ return !state.used[x.id] && pred(x); });
  if(hit){ state.used[hit.id]=1; state.picked.push(hit); }
}
function pairByRoles(state, visible, p, roles){
  /* 1) complementary roles — prefer same brand then any */
  roles.forEach(function(kws){
    pairTake(state, visible, function(x){ return x.brand===p.brand && naqaHasKW(naqaTextBlob(x), kws); });
    pairTake(state, visible, function(x){ return naqaHasKW(naqaTextBlob(x), kws); });
  });
}
function pairFill(state, visible, pred){
  visible.filter(function(x){ return !state.used[x.id] && pred(x); })
    .forEach(function(x){ if(state.picked.length<state.max){ state.used[x.id]=1; state.picked.push(x); } });
}
/** منتجان يناسبان المنتج الحالي (روتين بسيط حسب النوع) */
function naqaPairProducts(p){
  if(!p || !products || !products.length) return [];
  var blob=naqaTextBlob(p);
  var visible=pairVisible(p);
  var roles=pairRoles(p, blob);
  var state={ max:6, picked:[], used:{} };
  pairByRoles(state, visible, p, roles);
  /* 2) fill from same category */
  pairFill(state, visible, function(x){ return x.cat===p.cat; });
  /* 3) hot / any remaining */
  pairFill(state, visible, function(x){ return x.hot; });
  if(state.picked.length<4) pairFill(state, visible, function(){ return true; });
  return state.picked.slice(0, state.max);
}
function naqaPairSectionHTML(p){
  var pairs=naqaPairProducts(p);
  if(!pairs.length) return "";
  var en=(typeof lang!=="undefined" && lang==="en");
  var cards=pairs.map(function(s){
    return '<button class="pair-card" data-open="'+s.id+'" type="button">'
      +'<span class="pair-vis">'+visual(s,0)+'</span>'
      +'<span class="pair-name">'+esc(pname(s))+'</span>'
      +'<span class="pair-price">'+money(s.price)+'</span>'
      +'</button>';
  }).join("");
  var ids=pairs.map(function(s){ return s.id; }).join(",");
  var n=pairs.length;
  var btnLabel;
  if(n<=1) btnLabel = en ? "Add to cart" : "أضف للسلة";
  else if(n===2) btnLabel = en ? "Add both" : "أضف الاثنين";
  else btnLabel = en ? ("Add all · "+n) : ("أضف الكل · "+n);
  var title=en ? "Pairs with this" : "يناسب هذا المنتج";
  var lipsBtn = p.cat==="شفاه"
    ? '<button type="button" class="btn-add-pair ghost" data-cat-jump="شفاه">'+esc(en ? "Browse lips" : "تصفحي الشفاه")+'</button>'
    : "";
  return '<section class="sheet-pairs" aria-label="'+esc(title)+'">'
    +'<h4 class="block-h">'+esc(title)+'</h4>'
    +'<div class="pair-row" role="list">'+cards+'</div>'
    +'<button type="button" class="btn-add-pair" data-add-pair="'+ids+'">'+esc(btnLabel)+'</button>'
    +lipsBtn
    +'</section>';
}
function naqaSameBrandHTML(p){
  var same=(products||[]).filter(function(x){ return x.brand===p.brand && x.id!==p.id && !x.hidden; }).slice(0,4);
  if(!same.length) return "";
  var en=(typeof lang!=="undefined" && lang==="en");
  var title=en ? "More from this brand" : "من نفس الماركة";
  var cards=same.map(function(s){
    return '<button class="sug" data-open="'+s.id+'" type="button">'
      +'<span class="sug-vis">'+visual(s,0)+'</span>'
      +'<span class="sug-name">'+esc(pname(s))+'</span>'
      +'<span class="sug-price">'+money(s.price)+'</span>'
      +'</button>';
  }).join("");
  return '<section class="sheet-same" aria-label="'+esc(title)+'">'
    +'<h4 class="block-h">'+esc(title)+'</h4>'
    +'<div class="sug-row sug-row-sm">'+cards+'</div>'
    +'</section>';
}

function sheetKeepScroll(id){
  /* W-31: re-rendering the same open product (reviews/overrides refresh)
     must not throw the reader back to the top of the sheet. */
  var _sameOpen = openProductId === id && document.getElementById("sheet") && document.getElementById("sheet").classList.contains("show");
  return _sameOpen ? (document.getElementById("sheetCard") || {}).scrollTop || 0 : 0;
}
function sheetBrandBtn(p){
  const brandName = esc(p.brand||"");
  if(!brandName) return "";
  return `<button type="button" class="sheet-brand-link" data-brand="${esc(p.brand)}" aria-label="${lang==="en"?("All from "+p.brand):("كل منتجات "+p.brand)}">${brandName}</button>`;
}
function sheetActionsHtml(p, qv){
  const wishOn=typeof isWish==="function"&&isWish(p.id)?"on":"";
  const cartCtrl=typeof productCartControls==="function"?productCartControls(p.id,{sheet:true}):
    (`<button class="btn-add card-add sheet-add-cta" data-add="${p.id}" type="button">${T("add")}</button>`);
  if(!!p.hidden) return "";
  return `
    <div class="sheet-actions" id="sheetActions">
      <button class="btn-wish-sheet ${wishOn}" data-wish="${p.id}" type="button" aria-label="${lang==="en"?"Save":"حفظ"}">♥</button>
      ${cartCtrl}
      ${qv? `<button class="btn-open" data-open="${p.id}" type="button">${T("open")}</button>`:""}
    </div>`;
}
function sheetHiddenCard(p, brandBtn){
  return `
    <button class="text-back" id="closeSheet" type="button" aria-label="${T("back")}"><span class="back-ico" aria-hidden="true"></span>${T("back")}</button>
    ${carouselHTML(p, galleryIndex)}
    <div class="sheet-head">
      <h3 id="sheetTitle"><bdi>${esc(pname(p))}</bdi></h3>
      ${brandBtn}
    </div>
    <div class="sheet-unavailable" role="status">
      <p><b>${lang==="en"?"Currently unavailable":"غير متاح حالياً"}</b></p>
      <p>${lang==="en"?"This product is not available for purchase right now.":"هذا المنتج غير متاح للشراء حالياً."}</p>
      <button class="btn-add sheet-add-cta" data-unavail-browse type="button">${lang==="en"?"Browse the store":"تصفحي المتجر"}</button>
    </div>`;
}
function sheetCatLabel(p){
  if(typeof catLabel!=="undefined" && catLabel[p.cat]){
    return typeof T==="function" ? T(catLabel[p.cat]) : p.cat;
  }
  return p.cat||"—";
}
function sheetSkinLabel(p){
  return typeof pskin==="function" ? pskin(p) : (p.skinAr||p.skinEn||"—");
}
function sheetDetailGrid(p){
  return `
      <div class="sheet-detail-grid" aria-label="${lang==="en"?"Product details":"تفاصيل المنتج"}">
        <div class="sheet-detail"><b>${lang==="en"?"Brand":"الماركة"}</b><span>${esc(p.brand||"—")}</span></div>
        <div class="sheet-detail"><b>${lang==="en"?"Category":"التصنيف"}</b><span>${esc(sheetCatLabel(p))}</span></div>
        <div class="sheet-detail"><b>${typeof T==="function"?T("sku"):(lang==="en"?"SKU":"رمز المنتج")}</b><span>${esc(p.sku||"—")}</span></div>
        <div class="sheet-detail"><b>${lang==="en"?"Best for":"الأنسب لـ"}</b><span>${esc(sheetSkinLabel(p))}</span></div>
      </div>`;
}
function sheetAboutBlock(p, qv){
  if(qv) return `<p class="long" style="margin-top:12px">${esc(pdesc(p))}</p>`;
  return `
      <h4 class="block-h">${T("about")}</h4>
      <p class="long">${esc(pdesc(p))}</p>${sheetDetailGrid(p)}
      <h4 class="block-h">${T("how")}</h4>
      <p class="long steps">${typeof nl2br==="function"?nl2br(puse(p)):esc(puse(p))}</p>
      <div class="tip-box">${lang==="en"?"Tip: patch-test new actives and always pair brightening/acids with daytime SPF. Store in a cool place and close the cap well.":"نصيحة: اختبري المكوّنات الجديدة على منطقة صغيرة، وواقي الشمس ضروري مع التفتيح/التقشير. خزّني المنتج بمكان معتدل وأغلقي الغطاء جيداً."}</div>
      <div data-defer-sec="reviews"></div>
      <div data-defer-sec="pairs"></div>
      <div data-defer-sec="same"></div>
    `;
}
function sheetAvailableCard(p, qv, brandBtn){
  /* ترتيب: صورة أولاً → اسم+ماركة+تقييم → سعر → زر ثابت → تفاصيل */
  return `
    <button class="text-back" id="closeSheet" type="button" aria-label="${T("back")}"><span class="back-ico" aria-hidden="true"></span>${T("back")}</button>
    ${carouselHTML(p, galleryIndex)}
    <div class="sheet-head">
      <h3 id="sheetTitle"><bdi>${esc(pname(p))}</bdi></h3>
      ${brandBtn}
      ${typeof reviewHTML==="function"?reviewHTML(p):""}
    </div>
    ${priceHTML(p)}
    <span class="skin-pill">${T("skinT")}: ${esc(pskin(p))}</span>
    ${typeof shadeHTML==="function"?shadeHTML(p):""}
    ${typeof ingHTML==="function"?ingHTML(p):""}
    ${sheetAboutBlock(p, qv)}
`;
}
function mountSheetActions(actions){
  var sheetEl = document.getElementById("sheet");
  var stale = document.getElementById("sheetActions");
  if (stale) stale.remove();
  if (sheetEl) sheetEl.insertAdjacentHTML("beforeend", actions);
}
function deferSheetSections(p){
  /* W-33: heavy detail sections render after first paint */
  var fill = function(){
    if(openProductId !== p.id) return;
    var map = {
      reviews: typeof reviewsSection === "function" ? reviewsSection(p) : "",
      pairs: typeof naqaPairSectionHTML === "function" ? naqaPairSectionHTML(p) : "",
      same: typeof naqaSameBrandHTML === "function" ? naqaSameBrandHTML(p) : ""
    };
    document.querySelectorAll("[data-defer-sec]").forEach(function(el){
      var html = map[el.getAttribute("data-defer-sec")] || "";
      if(html) el.innerHTML = html; else el.remove();
    });
  };
  if(window.requestIdleCallback) requestIdleCallback(fill, { timeout: 800 });
  else setTimeout(fill, 60);
}
function sheetRoute(p, id){
  var rkey=(typeof productRouteKey==="function")?productRouteKey(p):String(p.sku||id);
  var wantUrl=(typeof siteBasePath==="function"?siteBasePath():"/")+"?sku="+rkey;
  return { rkey:rkey, wantUrl:wantUrl };
}
function sheetUrlHasSku(rkey){
  var cur=(location.pathname||"")+(location.search||"");
  return cur.indexOf("?sku="+rkey)>=0 || cur.indexOf("?sku="+encodeURIComponent(rkey))>=0;
}
function sheetRememberShopHash(rkey){
  var onProduct=(typeof productKeyFromSearch==="function" && productKeyFromSearch()===naqaSafeDecode(rkey));
  if(!onProduct){
    window.__naqaShopHash = (location.hash && location.hash!=="#") ? location.hash : "#shop";
  }
}
function sheetPushProduct(p, wantUrl, depth){
  if(window.__naqaLayerReleasedEntry){
    /* A layer (quiz) just closed and its entry is pending consume:
       reuse it for this product instead of letting the consume
       pop the product we are about to push. */
    clearTimeout(window.__naqaLayerReleaseTimer);
    window.__naqaLayerReleasedEntry="";
    naqaNavR({naqa:"product",id:p.id,sku:p.sku||"",depth:depth}, "", wantUrl);
    return;
  }
  /* One history entry per different product (owner 2026-12-10:
     swipe-back after opening several products must step to the
     previous product, not jump to the page start). Depth rides in
     the state so popstate can resync the counter exactly. */
  naqaNav({naqa:"product",id:p.id,sku:p.sku||"",depth:depth}, "", wantUrl);
}
function syncSheetHistory(p, id, qv){
  if(qv) return;
  var route=sheetRoute(p, id);
  sheetRememberShopHash(route.rkey);
  if(!sheetUrlHasSku(route.rkey)){
    var depth=(window.__naqaProductPushes||0)+1;
    sheetPushProduct(p, route.wantUrl, depth);
    window.__naqaProductPushes=depth;
    return;
  }
  if(location.hash){
    /* Same product already in the URL: replace only, keep depth. */
    naqaNavR({naqa:"product",id:p.id,sku:p.sku||"",depth:(window.__naqaProductPushes||0)}, "", route.wantUrl);
  }
}
async function openSheet(id, mode, reset){
  const p=products.find(x=>x.id===id); if(!p) return;
  var _keepScroll = sheetKeepScroll(id);
  naqaRememberShopScroll();
  openProductId=id; sheetMode=mode||"full";
  if(typeof pickQty==="undefined"){ try{ pickQty=1; }catch(e){} }
  if(reset!==false){ galleryIndex=0; pickQty=1; }
  const qv=sheetMode==="qv";
  $("#sheet").classList.toggle("qv", qv);
  const brandBtn = sheetBrandBtn(p);
  const actions = sheetActionsHtml(p, qv);
  const hiddenProduct = !!p.hidden;
  if(hiddenProduct){
    /* Hidden products stay reachable by link (barcode SEO snapshots) but
       present as unavailable: no price, no actions, no purchase path. */
    $("#sheetCard").innerHTML=sheetHiddenCard(p, brandBtn);
  } else {
    $("#sheetCard").innerHTML=sheetAvailableCard(p, qv, brandBtn);
  }
  mountSheetActions(actions);
  $("#sheet").classList.add("show");
  try{ document.documentElement.classList.remove("sku-boot"); }catch(err){}
  const sh=$("#sheet"); if(sh){ sh.setAttribute("aria-modal","true"); sh.setAttribute("aria-labelledby","sheetTitle"); }
  lockBodyScroll();
  $("#sheetCard").scrollTop=_keepScroll;
  bindCarousel(p);
  deferSheetSections(p);
  document.title=pname(p)+" · Naqa";
  try{
    syncSheetHistory(p, id, qv);
  }catch(e){}
}


function hideOpenLightbox(){
  /* Lightbox above the sheet owns the top history entry; hiding it here
     must count that entry so the chain exit below lands on the page. */
  var lbExtra=0;
  var lbEl=$("#lightbox");
  if(lbEl && lbEl.classList.contains("show")){
    lbEl.classList.remove("show");
    $("#lbImg").removeAttribute("src");
    document.body.classList.remove("lightbox-open");
    if(window.naqaScrollLock) naqaScrollLock.unlock();
    if(window.__naqaLayerEntry==="lightbox"){ window.__naqaLayerEntry=""; lbExtra=1; }
  }
  return lbExtra;
}
function hideProductSheet(){
  $("#sheet").classList.remove("show");
  const shx=$("#sheet"); if(shx) shx.setAttribute("aria-modal","false");
  $("#sheet").classList.remove("qv");
  unlockBodyScroll();
  openProductId=null;
  try{ naqaReleasePageScroll(); }catch(e){}
  document.title=T("docTitle");
  const card=$("#sheetCard");
  if(card){ card.style.transform=""; card.style.transition=""; }
}
function onProductPage(){
  return typeof isProductLocation==="function" ? isProductLocation() : (typeof isProductPath==="function" && isProductPath());
}
function exitProductChain(lbExtra){
  /* Explicit close exits the whole in-session product chain in one
     step (back/swipe steps product-by-product instead). Depth is
     exact, so go(-depth) lands on the page below the first product. */
  var pushes=window.__naqaProductPushes+lbExtra;
  window.__naqaProductPushes=0;
  try{ history.go(-pushes); }catch(e){}
}
function landOnShop(){
  /* Deep entry (external link / barcode page): back() would leave the
     store, so land on the shop instead. */
  try{
    var base=(typeof siteBasePath==="function")?siteBasePath():"/";
    naqaNavR({naqa:"home"}, "", base+"#shop");
  }catch(e){}
  try{ if(typeof applyRoute==="function") applyRoute(); }catch(e){}
}
function leaveProductRoute(fromRoute, lbExtra){
  if(fromRoute) return;
  if(!onProductPage()) return;
  if((window.__naqaProductPushes||0)>0){ exitProductChain(lbExtra); return; }
  landOnShop();
}
function scheduleShopScrollRestore(){
  setTimeout(function(){
    if(typeof isProductLocation==="function" ? isProductLocation() : false) return;
    if(typeof naqaRestoreShopScroll==="function") naqaRestoreShopScroll();
  }, 0);
}
function closeSheet(fromRoute){
  var lbExtra=hideOpenLightbox();
  hideProductSheet();
  leaveProductRoute(fromRoute, lbExtra);
  scheduleShopScrollRestore();
}


function openLightbox(src){
  if(!src) return;
  $("#lbImg").src=src;
  $("#lightbox").classList.add("show");
  document.body.classList.add("lightbox-open");
  if(window.naqaScrollLock) naqaScrollLock.lock();
  /* Own history entry: Back/swipe closes the lightbox only and stays on
     the product instead of consuming the product step. */
  if(typeof naqaLayerPush==="function") naqaLayerPush("lightbox");
}
function closeLightbox(){
  $("#lightbox").classList.remove("show");
  $("#lbImg").removeAttribute("src");
  document.body.classList.remove("lightbox-open");
  if(window.naqaScrollLock) naqaScrollLock.unlock();
  if(typeof naqaLayerRelease==="function") naqaLayerRelease("lightbox");
}
