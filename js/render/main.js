
function syncShipMarquee(){
  var bar=document.getElementById("shipBar");
  var bar2=document.getElementById("shipBar2");
  var mq=document.getElementById("shipMarquee");
  var wrap=document.getElementById("shipBarWrap");
  if(!bar||!bar2||!mq) return;
  var phrase=(typeof T==="function"?T("shipBar"):bar.textContent)||"";
  phrase=String(phrase).replace(/\s+/g," ").trim();
  if(!phrase) return;
  var dir=(typeof lang!=="undefined" && lang==="en")?"ltr":"rtl";
  bar.setAttribute("dir", dir);
  bar2.setAttribute("dir", dir);
  mq.classList.toggle("is-rtl", dir==="rtl");
  bar.textContent="";
  var probe=document.createElement("span");
  probe.className="ship-chunk";
  probe.textContent=phrase;
  bar.appendChild(probe);
  var unitW=probe.offsetWidth||1;
  var view=(wrap&&wrap.clientWidth)||window.innerWidth||390;
  var n=Math.max(2, Math.ceil(view/unitW)+1);
  function fillTrack(el){
    el.textContent="";
    for(var i=0;i<n;i++){
      var chunk=document.createElement("span");
      chunk.className="ship-chunk";
      chunk.textContent=phrase;
      el.appendChild(chunk);
    }
  }
  fillTrack(bar);
  fillTrack(bar2);
  var shift=Math.round(bar.getBoundingClientRect().width);
  if(shift<1) return;
  mq.style.setProperty("--ship-shift", (-shift)+"px");
  mq.style.setProperty("--ship-dur", Math.max(16, shift/48)+"s");
}
function applyLangCats(){
  document.querySelectorAll("#cats [data-cat]").forEach(a=>{
    const base=T(catLabel[a.dataset.cat]||"all");
    const n=a.dataset.cat==="all"?products.length:products.filter(x=>x.cat===a.dataset.cat).length;
    a.textContent=n?base:(base+" · "+(lang==="en"?"Soon":"قريباً"));
  });
}
function applyLangSearch(){
  const sEl=$("#search"); if(sEl) sEl.placeholder=T("searchHint")||T("search");
  const sg=$("#searchGo"); if(sg) sg.textContent=T("searchBtn")||(lang==="en"?"Search":"بحث");
}
function applyLangHeroButtons(){
  $("#heroTitle").innerHTML=T("heroTitle")+"<em>"+T("heroEm")+"</em>";
  $("#heroText").textContent=T("hero");
  $("#btnShop").textContent=T("shop");
  $("#waHero").textContent=T("wa");
}
function applyLangProductsHeader(){
  const prodH=$("#products");
  if(prodH){
    let base;
    if(typeof wishView!=="undefined" && wishView) base=T("saved");
    else if(query && String(query).trim()){
      // title filled after list length known in render(); temporary
      base=T("products");
    } else base=T("products");
    prodH.innerHTML=base;
  }
  const hb=$("#wishBtn"); if(hb){ hb.classList.toggle("on", typeof wishView!=="undefined" && !!wishView); hb.title=(typeof wishView!=="undefined" && wishView)?T("savedOn"):T("saved"); }
}
function applyLangShellChrome(){
  $("#cartTitle").textContent=T("cart");
  $("#totalLabel").textContent=T("total");
  $("#checkoutBtn").textContent=T("checkout");
  $("#langBtn").textContent=lang==="ar"?"EN":"AR";
  $("#logoName").textContent=T("logo");
  $("#logoTag").textContent=T("tag");
  $("#pillShip").textContent=T("ship");
  $("#pillWa").textContent=T("order");
  $("#footContact").textContent=T("contact");
  $("#footShop").textContent=T("shopH");
  $("#jumpCare").textContent=T("skin");
  $("#jumpFace").textContent=T("faceL");
  $("#jumpHair").textContent=T("hairL");
  $("#copyLine").textContent=T("copy");
  $("#waFooter").textContent=T("orders");
  $("#footBlurb").innerHTML=(T("footAbout")||T("blurb")||"")+"<br/>www.naqa.om";
}
function applyLangSeoMeta(){
  // SEO meta bilingual
  (function(){
    var descAr="نقاء — عناية ومكياج أصلية. توصيل لجميع ولايات عُمان. طلب سريع عبر واتساب.";
    var descEn="Naqa — authentic skincare & makeup. Delivery across Oman. Fast WhatsApp ordering.";
    var titleAr="نقاء · عناية ومكياج | www.naqa.om";
    var titleEn="Naqa · Skincare & Makeup | Oman";
    var md=document.getElementById("metaDesc");
    if(md) md.setAttribute("content", lang==="en"?descEn:descAr);
    var ogt=document.getElementById("ogTitle");
    if(ogt) ogt.setAttribute("content", lang==="en"?titleEn:titleAr);
    var ogd=document.getElementById("ogDesc");
    if(ogd) ogd.setAttribute("content", lang==="en"?descEn:descAr);
  })();
}
function applyLangBrandMarks(){
  const mark=document.querySelector(".logo-mark"); if(mark) mark.textContent = lang==="en" ? "N" : "ن";
  const fb=$("#footBrand"); if(fb) fb.innerHTML = lang==="en" ? "Na<span>qa</span>" : "ن<span>قاء</span>";
}
function applyLangCheckoutFields(){
  const setLab=(id,key)=>{ const el=document.querySelector('label[data-for="'+id+'"]'); if(el){ const input=el.querySelector("input,select,textarea"); const ph=T(key+"Ph"); if(input && input.placeholder!==undefined && key!=="coGov") input.placeholder=ph; el.firstChild.textContent=T(key); } };
  [["coName","coName"],["coPhone","coPhone"],["coAreaFind","coAreaFind"],["coRegion","coRegion"],["coPlace","coPlace"],["coNote","coNote"]].forEach(([id,key])=>{
    const lab=document.querySelector('label[data-field="'+id+'"]');
    if(!lab) return;
    const ctrl=lab.querySelector("input,select,textarea");
    if(!ctrl) return;
    Array.from(lab.childNodes).forEach(function(n){ if(n.nodeType===3) n.parentNode.removeChild(n); });
    lab.insertBefore(document.createTextNode(T(key)+" "), ctrl);
    if(ctrl.placeholder!==undefined && T(key+"Ph")) ctrl.placeholder=T(key+"Ph");
    ctrl.setAttribute("aria-label", T(key));
  });
}
function applyLangCheckout(){
  const co=$("#coTitle"); if(co){
    co.textContent=T("coTitle");
    const hint=document.querySelector(".co-hint"); if(hint) hint.textContent=T("coHint");
    applyLangCheckoutFields();
    const payCod=$("#payCod"); if(payCod) payCod.setAttribute("aria-label", T("payCod"));
    const payPaid=$("#payPaid"); if(payPaid) payPaid.setAttribute("aria-label", T("payPaid"));
    if(typeof fillAreas==="function") fillAreas();
    const cancel=$("#checkoutCancel"); if(cancel) cancel.textContent=T("coCancel");
    const send=$("#checkoutSend"); if(send) send.textContent=T("coSend");
  }
}
function applyLangPay(){
  const sf=$("#shipFree"); if(sf) sf.textContent=T("shipFree");
  /* vat bar removed */
    const pt=$("#payTitle"); if(pt) pt.textContent=T("payTitle");
  const pcl=$("#payCodLab"); if(pcl) pcl.textContent=T("payCod");
  const ph=$("#payHint"); if(ph) ph.textContent=T("payHint")||ph.textContent;
  const ppl=$("#payPaidLab"); if(ppl) ppl.textContent=T("payPaid");
  if(typeof updatePaySum==="function") updatePaySum();
}
function applyLangSort(){
  const sel=$("#sortSel");
  if(sel){
    const wishOpt=sel.querySelector('option[value="wish"]'); if(wishOpt) wishOpt.remove();
    const labels=[T("sortNew"),T("sortLow"),T("sortHigh"),T("sortOff")];
    for(let i=0;i<sel.options.length && i<labels.length;i++) sel.options[i].text=labels[i];
    if(currentSort==="wish") currentSort="new";
    sel.value=currentSort;
  }
}
function applyLang(){
  document.documentElement.lang=lang==="en"?"en":"ar";
  document.documentElement.dir=lang==="en"?"ltr":"rtl";
  applyLangSearch();
  applyLangCats();
  applyLangHeroButtons();
  applyLangProductsHeader();
  applyLangShellChrome();
  if(typeof syncShipMarquee==="function") syncShipMarquee();
  if(typeof refreshFaqLang==="function") refreshFaqLang();
  const quiz=$("#heroQuiz"); if(quiz) quiz.textContent=T("quizBtn");
  document.title = openProductId ? (pname(products.find(x=>x.id===openProductId)||{})+" · Naqa") : T("docTitle");
  applyLangSeoMeta();
  applyLangBrandMarks();
  applyLangCheckout();
  applyLangPay();
  applyLangSort();
  const qm=$("#quizModal");
  if(qm && qm.classList.contains("show") && typeof paintQuiz==="function") paintQuiz();
}


/* W-26: Eastern Arabic numerals (٠-٩, ۰-۹) → ASCII so SKU/size searches match. */
function naqaDigits(s){
  return String(s||"")
    .replace(/[\u0660-\u0669]/g, function(d){ return String(d.charCodeAt(0) - 0x0660); })
    .replace(/[\u06F0-\u06F9]/g, function(d){ return String(d.charCodeAt(0) - 0x06F0); });
}
function naqaNorm(s){
  return naqaDigits(s)
    .toLowerCase()
    .replace(/[أإآٱ]/g,"ا")
    .replace(/ة/g,"ه")
    .replace(/ى/g,"ي")
    .replace(/[\u064B-\u065F]/g,"")
    .replace(/[^\w\u0600-\u06FF]+/g," ")
    .replace(/\s+/g," ")
    .trim();
}
/* synonym groups: any token expands to the whole set */
var NAQA_SEARCH_SYN = [
  ["scrub","scurb","سكراب","سكرب","مقشر","تقشير","exfol","exfoliat"],
  ["serum","سيروم","أمبول","ampoule","ampule"],
  ["cream","كريم","مرطب","moisturizer","moisturiser"],
  ["cleanser","غسول","منظف","wash","foam","cleanser"],
  ["toner","تونر","تونر"],
  ["mask","ماسك","قناع","sheet mask"],
  ["spf","sunscreen","واقي","شمس","sun screen"],
  ["oil","زيت","face oil"],
  ["lip","شفاه","ليبس","lipstick","gloss"],
  ["eye","عيون","رموش","mascara","كحل"],
  ["brow","حواجب","eyebrow"],
  ["hair","شعر","شامبو","shampoo","conditioner"],
  ["perfume","عطر","fragrance","mist"]
];
function naqaExpandQuery(q){
  var n = naqaNorm(q);
  if(!n) return [];
  var terms = new Set([n]);
  // also each word
  n.split(" ").forEach(function(w){ if(w.length>=2) terms.add(w); });
  NAQA_SEARCH_SYN.forEach(function(group){
    var hit = group.some(function(g){ return n.indexOf(naqaNorm(g))>=0 || Array.from(terms).some(function(t){ return t.indexOf(naqaNorm(g))>=0 || naqaNorm(g).indexOf(t)>=0; }); });
    if(hit) group.forEach(function(g){ terms.add(naqaNorm(g)); });
  });
  return Array.from(terms).filter(Boolean);
}
function productSkuQueryHit(p, nq, digits){
  var sku = String(p.sku||"");
  if(!sku) return false;
  var skuN = naqaNorm(sku).replace(/ /g,"");
  var qN = nq.replace(/ /g,"");
  if(skuN && qN && (skuN === qN || (qN.length >= 4 && skuN.indexOf(qN) === 0))) return true;
  if(digits.length >= 4 && sku.indexOf(digits) === 0) return true;
  return false;
}
function productQueryBlob(p){
  return naqaNorm([
    p.nameAr, p.nameEn, p.brand, p.sku, p.cat,
    p.descAr, p.descEn, p.useAr, p.useEn, p.skinAr, p.skinEn, p.em
  ].join(" "));
}
function productWordHits(blob, terms, w){
  if(blob.indexOf(w) >= 0) return true;
  return terms.some(function(t){ return t.length >= 2 && (t === w || t.indexOf(w) >= 0) && blob.indexOf(t) >= 0; });
}
function productMatchesQuery(p, rawQ){
  if(!rawQ) return true;
  var q = String(rawQ).trim();
  if(!q) return true;
  var nq = naqaNorm(q);
  var digits = naqaDigits(q).replace(/\D/g,"");
  // W-26 barcode / SKU: exact or prefix only (loose includes gave false hits)
  if(productSkuQueryHit(p, nq, digits)) return true;
  /* W-26: a numeric query is a barcode lookup — no loose blob substring. */
  if(digits.length >= 4 && /^[\d ]+$/.test(nq)) return false;
  var terms = naqaExpandQuery(q);
  var brandN = naqaNorm(p.brand);
  // W-26 brand shortcut only when the query IS the brand; multi-word
  // queries fall through to AND matching (brand is part of the blob).
  if(brandN && brandN === nq) return true;
  var blob = productQueryBlob(p);
  // multi-word: every significant word must hit (AND). single token: OR over expanded synonyms.
  var words = nq.split(" ").filter(function(w){ return w.length >= 2; });
  if(words.length >= 2){
    return words.every(function(w){ return productWordHits(blob, terms, w); });
  }
  return terms.some(function(t){ return t.length >= 2 && blob.indexOf(t) >= 0; });
}


function searchSkuScore(p, q, nq){
  var sku = String(p.sku||"");
  var digits = naqaDigits(q).replace(/\D/g,"");
  var score = 0;
  if(sku){
    if(sku === q || naqaNorm(sku) === nq) score += 1000;
    else if(sku.indexOf(q) === 0 || (digits.length>=4 && sku.indexOf(digits)===0)) score += 800;
  }
  return score;
}
function searchBrandScore(p, nq){
  var brandN = naqaNorm(p.brand);
  if(!(brandN && nq)) return 0;
  if(brandN === nq) return 500;
  if(brandN.indexOf(nq) === 0 || nq.indexOf(brandN) === 0) return 350;
  if(brandN.indexOf(nq) >= 0 || nq.indexOf(brandN) >= 0) return 200;
  return 0;
}
function searchNameScore(p, nq){
  var nameN = naqaNorm((lang==="en"? (p.nameEn||p.nameAr) : (p.nameAr||p.nameEn))||"");
  if(!(nameN && nq)) return 0;
  if(nameN === nq) return 450;
  if(nameN.indexOf(nq) === 0) return 300;
  if(nameN.indexOf(nq) >= 0) return 180;
  return 0;
}
function searchTermScore(p, q){
  var terms = naqaExpandQuery(q);
  var blob = naqaNorm([p.nameAr,p.nameEn,p.brand,p.sku,p.cat,p.descAr,p.descEn,p.useAr,p.useEn,p.skinAr,p.skinEn].join(" "));
  var score = 0;
  terms.forEach(function(t){ if(t.length>=2 && blob.indexOf(t)>=0) score += 20; });
  return score;
}
function productSearchScore(p, rawQ){
  if(!rawQ) return 0;
  var q = String(rawQ).trim();
  var nq = naqaNorm(q);
  var score = searchSkuScore(p, q, nq);
  score += searchBrandScore(p, nq);
  score += searchNameScore(p, nq);
  score += searchTermScore(p, q);
  if(p.hot) score += 8;
  if(p.was && p.was > p.price) score += 5;
  return score;
}
function isExactProductMatch(p, rawQ){
  if(!rawQ) return false;
  var q = String(rawQ).trim();
  var sku = String(p.sku||"");
  if(sku && (sku === q || sku === q.replace(/\s/g,""))) return true;
  var nq = naqaNorm(q);
  var nameN = naqaNorm((p.nameAr||"")+" "+(p.nameEn||""));
  // whole name equality (either lang)
  if(naqaNorm(p.nameAr) === nq || naqaNorm(p.nameEn) === nq) return true;
  return false;
}

var __naqaRenderTimer = 0;
var __naqaLastOvSig = "";
function ovSigField(v) {
  return v != null ? v : "";
}
function ovSigStr(v) {
  return v || "";
}
function ovSigOne(id, o) {
  o = o || {};
  /* W-36: broader signature — any rendered field change re-renders */
  return id + ":" + (o.hidden ? 1 : 0) + ":" + (o._del ? 1 : 0) + ":" + ovSigField(o.price) + ":" + ovSigField(o.was) + ":" + ovSigField(o.stock) + ":" + ovSigStr(o.nameAr) + ":" + ovSigStr(o.nameEn) + ":" + ovSigStr(o.brand) + ":" + ovSigStr(o.cat) + ":" + ovSigStr(o.sku) + ":" + ovSigStr(o.addedAt) + ":" + (Array.isArray(o.imgs) ? o.imgs.join(",") : "") + ":" + String(o.descAr || "").length + ":" + String(o.descEn || "").length + ":" + ovSigStr(o.updatedAt);
}
function naqaOverridesSig(map) {
  try {
    if (!map || typeof map !== "object") return "";
    var keys = Object.keys(map).sort();
    var parts = [];
    for (var i = 0; i < keys.length; i++) {
      parts.push(ovSigOne(keys[i], map[keys[i]]));
    }
    return parts.join("|");
  } catch (e) { return String(Date.now()); }
}
/** Coalesce burst re-renders (cloud + detail + overrides) into one frame — kills FOUC thrash */
function naqaRequestRender(opts) {
  opts = opts || {};
  if (opts.force) {
    if (__naqaRenderTimer) { clearTimeout(__naqaRenderTimer); __naqaRenderTimer = 0; }
    if (typeof render === "function") render();
    return;
  }
  if (__naqaRenderTimer) return;
  __naqaRenderTimer = setTimeout(function () {
    __naqaRenderTimer = 0;
    if (typeof render === "function") render();
  }, opts.delay != null ? opts.delay : 32);
}
function passCat(p, searching){
  // أثناء البحث: لا نقيّد بالتصنيف/الماركة المختارة عشان SKU والماركة والكلمات تطلع كل المطابق
  return searching || currentCat==="all" || p.cat===currentCat;
}
function passBrand(p, searching){
  return searching || !currentBrand || p.brand===currentBrand;
}
function passConcern(p, searching){
  return searching || !currentConcern || (p.concerns&&p.concerns.indexOf(currentConcern)>=0);
}
function passWish(p){
  const viewingWish=(typeof wishView!=="undefined" && wishView);
  return !viewingWish || (typeof isWish==="function" && isWish(p.id));
}
function passPrice(p){
  return typeof priceOk!=="function" || priceOk(p);
}
function passText(p, q, searching){
  return !searching || productMatchesQuery(p, q);
}
function passCatalog(p, searching){
  return searching || !currentCatalog || typeof catalogMatch!=="function" || catalogMatch(p, currentCatalog);
}
function productVisible(p, q, searching){
  if(p.hidden) return false;
  if(!passCat(p, searching)) return false;
  if(!passBrand(p, searching)) return false;
  if(!passConcern(p, searching)) return false;
  if(!passWish(p)) return false;
  if(!passPrice(p)) return false;
  if(!passText(p, q, searching)) return false;
  return passCatalog(p, searching);
}
function renderVisibleList(){
  const q=query;
  const searching=!!(q && String(q).trim());
  const list=products.filter(function(p){ return productVisible(p, q, searching); });
  return { q:q, searching:searching, list:list };
}
function offOfProduct(p){
  return (p.was&&p.was>p.price)?(1-p.price/p.was):0;
}
function sortRenderedList(list, searching, q){
  list.sort((a,b)=>{
    if(searching){
      const sa=productSearchScore(a,q), sb=productSearchScore(b,q);
      if(sb!==sa) return sb-sa;
    }
    if(currentSort==="price-asc") return a.price-b.price;
    if(currentSort==="price-desc") return b.price-a.price;
    if(currentSort==="off") return offOfProduct(b)-offOfProduct(a)||a.price-b.price;
    if(currentSort==="wish") return ((typeof isWish==="function"&&isWish(b.id))?0:1)-((typeof isWish==="function"&&isWish(a.id))?0:1)||b.id-a.id;
    return b.id-a.id;
  });
}
function renderSearchTitle(searching, q, list){
  // Search results title + clear chip
  if(!searching) return;
  const prodH=$("#products");
  if(prodH && typeof T==="function" && T("searchResults")){
    prodH.innerHTML=esc(T("searchResults")(q, list.length));
  }
}
function clearWishChip(){ wishView=false; render(); }
function clearSearchChip(){
  query=""; const s=$("#search"); if(s) s.value="";
  const clr=$("#searchClear"); if(clr) clr.hidden=true;
  try{ naqaNav({naqa:"shop"}, "", "#shop"); }catch(e){}
  render();
}
function clearBrandChip(){ currentBrand=""; render(); }
function clearConcernChip(){ currentConcern=""; render(); }
function clearCatalogChip(){ if(typeof backToCatalogs==="function") backToCatalogs(); else { currentCatalog=""; render(); } }
function clearBrandHeroChip(){ currentBrand=""; try{ naqaNav({naqa:"shop"},"","#shop"); }catch(e){} render(); }
function backCatalogsClick(){ if(typeof backToCatalogs==="function") backToCatalogs(); }
function renderFilterBar(searching, q){
  const bar=$("#brandBar");
  let chips="";
  if(typeof wishView!=="undefined" && wishView) chips+='<button type="button" class="brand-chip" id="clearWish">'+T("saved")+' ×</button>';
  if(searching) chips+='<button type="button" class="brand-chip" id="clearSearch">⌕ '+esc(q)+' ×</button>';
  if(currentBrand) chips+='<button type="button" class="brand-chip" id="clearBrand">'+esc(currentBrand)+' ×</button>';
  if(currentConcern) chips+='<button type="button" class="brand-chip" id="clearConcern">'+esc(typeof concernLabel==="function"?concernLabel(currentConcern):currentConcern)+' ×</button>';
  if(currentCatalog) chips+='<button type="button" class="brand-chip" id="clearCatalog">'+esc(typeof catalogLabel==="function"?catalogLabel(currentCatalog):currentCatalog)+' ×</button>';
  if(chips){
    bar.hidden=false; bar.innerHTML=chips;
    const cw=$("#clearWish"); if(cw) cw.onclick=clearWishChip;
    const cs=$("#clearSearch"); if(cs) cs.onclick=clearSearchChip;
    const clear=$("#clearBrand"); if(clear) clear.onclick=clearBrandChip;
    const cc=$("#clearConcern"); if(cc) cc.onclick=clearConcernChip;
    const ccat=$("#clearCatalog"); if(ccat) ccat.onclick=clearCatalogChip;
    return;
  }
  bar.hidden=true; bar.innerHTML="";
}
function homeCatalogView(){
  return (typeof isHomeCatalogView==="function") ? isHomeCatalogView() : (!query && currentCat==="all" && !currentBrand && !currentConcern && !(typeof wishView!=="undefined" && wishView) && !currentCatalog);
}
function syncSectionChips(home){
  try {
    var map = window.NAQA_SECTION_PAGE || {};
    var chip = window.__naqaSectionChip || "";
    var cid = (typeof currentCatalog !== "undefined" && currentCatalog) ? currentCatalog : "";
    document.querySelectorAll("#cats [data-cat]").forEach(function(x){
      var cat = x.dataset.cat;
      var on = false;
      if (home) on = cat === "all";
      else if (chip) on = cat === chip;
      else if (cid && map[cat] === cid && cat !== "حواجب") on = true;
      else if (!cid && typeof currentCat !== "undefined") on = cat === currentCat;
      x.classList.toggle("on", !!on);
    });
  } catch (eChip) {}
}
function renderHomeMode(secHead, priceBar, gridEl, empty){
  document.body.classList.add("home-photo");
  /* Campaign homepage: one swipe banner + product rails (no auto-crawl) */
  if(secHead) secHead.hidden=true;
  if(priceBar) priceBar.hidden=true;
  if(gridEl){ gridEl.innerHTML=""; gridEl.hidden=true; }
  if(empty) empty.hidden=true;
}
function browseTitleLabel(){
  if(typeof wishView!=="undefined" && wishView) return T("saved");
  if(currentCatalog && typeof catalogLabel==="function") return catalogLabel(currentCatalog);
  if(currentBrand) return (lang==="en"?"Brand · ":"ماركة · ")+currentBrand;
  if(currentCat && currentCat!=="all") return T(catLabel[currentCat]||"all");
  return T("products");
}
function renderBrowseTitle(){
  /* title: catalog / brand / category + back to catalogs */
  var titleEl=$("#products");
  if(!(titleEl && !(query && String(query).trim()))) return;
  var label=browseTitleLabel();
  var backLab=lang==="en"?"Back":"رجوع";
  var backBtn='<button type="button" class="cat-back" id="backCatalogs" aria-label="'+(lang==="en"?"Back to catalogs":"رجوع للكتالوجات")+'"><span class="back-ico" aria-hidden="true"></span><span>'+backLab+'</span></button> ';
  titleEl.innerHTML=backBtn+esc(label);
  var bk=document.getElementById("backCatalogs");
  if(bk) bk.onclick=backCatalogsClick;
}
function ensureCatalogHero(hero, gridEl, className){
  if(hero) return hero;
  hero=document.createElement("div");
  hero.id="catalogHero";
  if(className) hero.className=className;
  if(gridEl && gridEl.parentNode) gridEl.parentNode.insertBefore(hero, gridEl);
  return hero;
}
function renderBrowseHero(hero, gridEl, list){
  if(currentCatalog && !query && typeof sectionBannerHTML==="function" && typeof catalogById==="function" && catalogById(currentCatalog)){
    hero=ensureCatalogHero(hero, gridEl, "");
    hero.className="section-banner-slot";
    hero.hidden=false;
    hero.innerHTML=sectionBannerHTML(catalogById(currentCatalog), list, lang==="en", {section:true});
    return hero;
  }
  if(currentBrand && !query && !currentCatalog){
    hero=ensureCatalogHero(hero, gridEl, "catalog-hero catalog-hero-soft");
    hero.hidden=false;
    hero.innerHTML='<div class="catalog-hero-inner">'
      +'<div class="catalog-hero-copy"><b>'+esc(currentBrand)+'</b>'
      +'<span>'+T("count")(list.length)+'</span></div>'
      +'<button type="button" class="catalog-hero-clear" id="clearBrandHero">'+(lang==="en"?"Clear":"مسح")+'</button>'
      +'</div>';
    var cb=document.getElementById("clearBrandHero");
    if(cb) cb.onclick=clearBrandHeroChip;
  }
  return hero;
}
function renderEmptyNote(empty, list){
  if(!empty) return;
  empty.hidden=list.length>0;
  const catTotal=currentCat==="all"?products.length:products.filter(x=>x.cat===currentCat).length;
  const soon=currentCat!=="all" && catTotal===0 && !currentCatalog;
  empty.textContent=soon
    ? (lang==="en"?"This section is coming soon. The other sections are ready.":"هذا القسم قريباً. باقي الأقسام فيها منتجات.")
    : ((typeof wishView!=="undefined" && wishView && !list.length)?T("wishEmpty"):T("empty"));
}
function productGridSig(list){
  var cartQty = {};
  (typeof cart !== "undefined" ? cart : []).forEach(function(it){ cartQty[it.id] = it.qty; });
  /* W-31: skip the 307-card rebuild when nothing visible changed */
  return lang + "|" + list.map(function(p){
    return p.id + ":" + p.price + ":" + (p.stock == null ? "" : p.stock) + ":" + (p.was || "") + ":" + ((typeof isWish === "function" && isWish(p.id)) ? 1 : 0) + ":" + (cartQty[p.id] || 0);
  }).join(",");
}
function renderGridIfChanged(gridEl, list){
  var gridSig = productGridSig(list);
  if(!(gridEl && gridSig !== window.__naqaGridSig)) return;
  window.__naqaGridSig = gridSig;
  gridEl.innerHTML=list.map(cardHTML).join("");
}
function renderBrowseMode(list, hero, secHead, priceBar, gridEl, empty){
  document.body.classList.remove("home-photo");
  if(secHead) secHead.hidden=false;
  if(gridEl) gridEl.hidden=false;
  if(priceBar) priceBar.hidden=false;
  renderBrowseTitle();
  renderBrowseHero(hero, gridEl, list);
  renderEmptyNote(empty, list);
  if(typeof renderPriceBar==="function") renderPriceBar();
  renderGridIfChanged(gridEl, list);
}
function paintCatalogBody(home, list){
  var hero=$("#catalogHero");
  if(hero){ hero.hidden=true; hero.innerHTML=""; }
  var secHead=document.querySelector(".section-head");
  var priceBar=$("#priceBar");
  var gridEl=$("#grid");
  var empty=$("#empty");
  document.body.classList.toggle("naqa-page", !home);
  syncSectionChips(home);
  if(home){
    renderHomeMode(secHead, priceBar, gridEl, empty);
    return;
  }
  renderBrowseMode(list, hero, secHead, priceBar, gridEl, empty);
}
function finishRender(){
  renderShelves();
  /* brands grid removed from home */
  if(typeof renderBundles==="function") renderBundles();
  if(typeof renderConcernBar==="function") renderConcernBar();
  if(typeof renderTrust==="function") renderTrust();
  renderCart();
  if(window.naqaTheme){ naqaTheme.bind(); naqaTheme.apply(); }
  if(openProductId) openSheet(openProductId, sheetMode, false);
}
function render(){
  try { document.documentElement.classList.add("naqa-hydrated"); } catch (e) {}
  try { if(typeof normalizeCart==="function") normalizeCart(); } catch (e) {}

  applyLang();
  var view=renderVisibleList();
  sortRenderedList(view.list, view.searching, view.q);
  renderSearchTitle(view.searching, view.q, view.list);
  renderFilterBar(view.searching, view.q);
  $("#countLabel").textContent=T("count")(view.list.length);
  var home = homeCatalogView();
  try{
    paintCatalogBody(home, view.list);
  }catch(e){
    try{ $("#empty").hidden=view.list.length>0; $("#grid").innerHTML=view.list.map(cardHTML).join(""); }catch(err){}
  }
  finishRender();
}


function galleryList(p){
  // up to 5 real photos only (thumbs stay small). Arabic card is separate optional first for AR.
  return pimgs(p).slice(0,6);
}

window.addEventListener("resize", function(){ if(window.__naqaShipResize) cancelAnimationFrame(window.__naqaShipResize); window.__naqaShipResize=requestAnimationFrame(function(){ if(typeof syncShipMarquee==="function") syncShipMarquee(); }); });
