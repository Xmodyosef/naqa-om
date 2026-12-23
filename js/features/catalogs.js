/* Editorial banner scenes (owner pick 2026-12-11): exactly 3 products per
   banner, ZERO repeats across all 16 banners (48 unique). Order =
   [center hero, inline-start side, inline-end side]. Picks are the
   strongest per section (real discount depth, hot flag, recognizable
   brand) with clean packshots only — infographics/shade charts excluded
   after visual check. Mirror: data/banner-heroes.json. */
var NAQA_BANNER_HEROES = {"hot": [303, 330, 203], "eoy": [259, 254, 253], "u10": [260, 262, 124], "korean": [1, 66, 22], "care": [18, 2, 108], "face": [325, 64, 242], "lips": [125, 145, 202], "eyes": [274, 100, 327], "hair": [251, 166, 296], "straight": [328, 334, 332], "serum": [24, 56, 23], "new": [301, 306, 280], "tools": [331, 74, 333], "sheglam": [84, 159, 83], "olaplex": [299, 302, 171], "all": [206, 210, 97]};
/* Editorial main hero (owner pick 2026-12-11): 3 slides, exactly 3 BIG
   products each [center, inline-start, inline-end], 9 unique with ZERO
   overlap against the 48 banner heroes above. Clean packshots only
   (visual check; infographics/shade charts/wrong-image p180 excluded).
   Packshots melt into the cream arch stage via mix-blend-mode:multiply,
   so no cutout files are needed. */
var NAQA_HERO_SLIDES = {"hot": [279, 329, 240], "korean": [196, 151, 58], "hair": [300, 323, 250]};
var catalogBrowse = false;
/* Home catalogs — clean tile grid (Nice One / Nazih style). No product dumps on home. */
var currentCatalog = "";
var NAQA_K_BEAUTY = {
  "Anua":1,"Medicube":1,"Cosrx":1,"Celimax":1,"AXIS-Y":1,"Dr.Althea":1,"Numbuzin":1,
  "Beauty of Joseon":1,"SKIN1004":1,"Purito":1,"HaruHaru":1,"Laneige":1,"LANEIGE":1,
  "MISSHA":1,"TIRTIR":1,"TOCOBO":1,"EQQUALBERRY":1,"Abib":1,"Mary&May":1,"Biodance":1,
  "Centellian24":1,"Arencia":1,"Aromatica":1
};

function naqaOffPct(p){
  if(!(p && p.was > p.price)) return 0;
  return (1 - p.price / p.was);
}
function naqaBlob(p){
  return [p.nameAr, p.nameEn, p.descAr, p.descEn, p.brand, p.cat, p.em].join(" ");
}
function naqaIsStraightener(p){
  if(!p || p.hidden) return false;
  var b = naqaBlob(p);
  if(/straight|استشوار|مملس|مكواة فرد|flat.?iron|ghd|babyliss|donatella|hair.?tool|straightener/i.test(b)) return true;
  if(p.cat === "أدوات" && /شعر|hair|ghd|babyliss|pro/i.test(b)) return true;
  return false;
}
function naqaIsSerum(p){
  return /سيروم|serum|ampoule|أمبول/i.test(naqaBlob(p));
}

/**
 * Curated catalogs. Order = homepage order.
 * featured:true → large hero tiles row
 * group: "deal" | "shop" for section headers
 */
function getNaqaCatalogs(){
  return [
    /* Homepage banners only — full width; products open after click */
    { id:"hot", cover:"media/catalogs/hot.webp", ar:"الأكثر طلباً", en:"Bestsellers", em:"★", tone:"hot", home:true, group:"deal",
      subAr:"الأكثر طلباً هذا الأسبوع — جاهزة للشحن", subEn:"This week's most wanted — ready to ship",
      sort:"new", match:function(p){ return !!p.hot; } },
    { id:"eoy", cover:"media/catalogs/eoy.webp", ar:"عروض وتخفيضات", en:"Deals & offers", em:"٪", tone:"deal", home:true, group:"deal",
      subAr:"أسعار مشطوبة لفترة محدودة", subEn:"Marked-down prices for a limited time",
      sort:"off", match:function(p){ return p.was > p.price; } },
    { id:"u10", cover:"media/catalogs/u10.webp", ar:"تحت ١٠ ر.ع", en:"Under 10 OMR", em:"١٠", tone:"price", home:true, group:"deal",
      subAr:"قطع مختارة بأقل من ١٠ ر.ع", subEn:"Curated picks under 10 OMR",
      sort:"price-asc", match:function(p){ return Number(p.price) < 10; } },
    { id:"korean", cover:"media/catalogs/korean.webp", ar:"عناية كورية", en:"K-beauty", em:"🌸", tone:"care", home:true, group:"deal",
      subAr:"سيروم وماسكات كورية بنتائج واضحة", subEn:"Korean serums & masks with clear results",
      sort:"new", match:function(p){ return !!NAQA_K_BEAUTY[p.brand]; } },
    { id:"care", cover:"media/catalogs/care.webp", ar:"عناية بالبشرة", en:"Skincare", em:"✨", tone:"care", home:true, group:"shop",
      subAr:"غسول · سيروم · مرطب — روتين كامل", subEn:"Cleanse · treat · moisturise — full routine",
      sort:"new", match:function(p){ return p.cat === "عناية"; } },
    { id:"face", cover:"media/catalogs/face.webp", ar:"مكياج الوجه", en:"Face makeup", em:"💄", tone:"makeup", home:true, group:"shop",
      subAr:"فاونديشن وكونسيلر لمظهر طبيعي", subEn:"Foundation & concealer for a natural finish",
      sort:"new", match:function(p){ return p.cat === "وجه"; } },
    { id:"lips", cover:"media/catalogs/lips.webp", ar:"الشفاه", en:"Lips", em:"💋", tone:"makeup", home:true, group:"shop",
      subAr:"أحمر وملمع وليب كير بدرجات متنوعة", subEn:"Colour, gloss & care in everyday shades",
      sort:"new", match:function(p){ return p.cat === "شفاه"; } },
    { id:"eyes", cover:"media/catalogs/eyes.webp", ar:"العيون والحواجب", en:"Eyes & brows", em:"👁", tone:"makeup", home:true, group:"shop",
      subAr:"مسكرة وآيلاينر وظلال بتثبيت يومي", subEn:"Mascara, liner & shadow that holds",
      sort:"new", match:function(p){ return p.cat === "عيون" || p.cat === "حواجب"; } },
    { id:"hair", cover:"media/catalogs/hair.webp", ar:"العناية بالشعر", en:"Hair care", em:"🧴", tone:"hair", home:true, group:"shop",
      subAr:"Olaplex وCantu وL'Oréal لإصلاح وترطيب", subEn:"Olaplex, Cantu & L'Oréal repair & moisture",
      sort:"new", match:function(p){ return p.cat === "شعر"; } },
    { id:"straight", cover:"media/catalogs/straight.webp", ar:"استشوارات وفرد", en:"Straighteners", em:"💇", tone:"tools", home:true, group:"shop",
      subAr:"استشوارات وأدوات حرارية بجودة عالية", subEn:"Straighteners & heat tools, pro quality",
      sort:"price-desc", match:function(p){ return naqaIsStraightener(p); } },

    /* Extra catalogs (openable, not on the 10-banner home strip) */
    /* +5 extra home banners */
    { id:"serum", cover:"media/catalogs/serum.webp", ar:"سيرومات", en:"Serums", em:"💧", tone:"care", home:true, group:"shop",
      subAr:"نضارة وتصبغ وترطيب في خطوة واحدة", subEn:"Glow, spots & hydration in one step",
      sort:"new", match:function(p){ return naqaIsSerum(p); } },
    { id:"new", cover:"media/catalogs/new.webp", ar:"وصل حديثاً", en:"New arrivals", em:"✦", tone:"new", home:true, group:"shop",
      subAr:"آخر الإضافات وصلت للمتجر", subEn:"Latest drops just landed",
      sort:"new", match:function(p){ return typeof naqaIsNewArrival === "function" ? naqaIsNewArrival(p) : Number(p.id) >= 250; } },
    { id:"tools", cover:"media/catalogs/tools.webp", ar:"أدوات التجميل", en:"Beauty tools", em:"🔧", tone:"tools", home:true, group:"shop",
      subAr:"فرش وأجهزة تكمّل روتينك", subEn:"Brushes & devices for your routine",
      sort:"new", match:function(p){ return p.cat === "أدوات"; } },
    { id:"sheglam", cover:"media/catalogs/sheglam.webp", ar:"ماركة SHEGLAM", en:"SHEGLAM", em:"💎", tone:"makeup", home:true, group:"shop",
      subAr:"مكياج ترندي بأسعار مناسبة يومياً", subEn:"Trendy makeup at everyday prices",
      sort:"new", match:function(p){ return /sheglam/i.test(String(p.brand||"")); } },
    { id:"olaplex", cover:"media/catalogs/olaplex.webp", ar:"Olaplex للشعر", en:"Olaplex hair", em:"🧪", tone:"hair", home:true, group:"shop",
      subAr:"إصلاح الروابط وحماية من الحرارة", subEn:"Bond repair & heat protection",
      sort:"new", match:function(p){ return /olaplex/i.test(String(p.brand||"")); } },

    { id:"all", cover:"media/catalogs/all.webp", ar:"كل المنتجات", en:"All products", em:"▣", tone:"all", group:"shop",
      subAr:"تصفّحي الكتالوج الكامل", subEn:"Browse the full catalog",
      sort:"new", match:function(){ return true; } }
  ];
}

function catalogById(id){
  return getNaqaCatalogs().find(function(c){ return c.id === id; }) || null;
}
function catalogMatch(p, id){
  if(!id) return true;
  var c = catalogById(id);
  if(!c || !c.match) return true;
  try{ return !!c.match(p); }catch(e){ return true; }
}
function catalogLabel(id){
  var c = catalogById(id);
  if(!c) return id || "";
  return (typeof lang !== "undefined" && lang === "en") ? c.en : c.ar;
}
function catalogList(id, limit){
  var list = (typeof products !== "undefined" ? products : []).filter(function(p){
    return p && !p.hidden && catalogMatch(p, id);
  });
  var c = catalogById(id);
  var offOf = function(p){ return naqaOffPct(p); };
  if(c && c.sort === "off") list.sort(function(a,b){ return offOf(b)-offOf(a) || a.price-b.price; });
  else if(c && c.sort === "price-asc") list.sort(function(a,b){ return a.price-b.price; });
  else if(c && c.sort === "price-desc") list.sort(function(a,b){ return b.price-a.price; });
  else list.sort(function(a,b){ return b.id - a.id; });
  if(limit) list = list.slice(0, limit);
  return list;
}

/* Section banner — «المشهد التحريري الفاخر» (owner pick 2026-12-11):
   rich section-tinted gradient on brand #8d3048, gold arc, three real
   products composed as one scene on a cream arch stage (packshots are
   pure-white, so CSS mix-blend-mode:multiply melts the white into the
   light stage — no cutout files needed), discount as a tilted gold
   disc, HTML title/support/button beside the scene. Support is computed
   from real data only (actual discount, else product count); never
   invent a number. No image -> tinted title+count fallback. */
function sectionBannerOffer(c, list, en){
  list = list || [];
  var full = [];
  try{ full = catalogList(c.id) || []; }catch(e){ full = list; }
  var bestOff = 0;
  full.forEach(function(p){ var off = naqaOffPct(p); if(off > bestOff) bestOff = off; });
  var support = "";
  var disc = "";
  if(bestOff > 0){
    var pct = Math.round(bestOff * 100);
    disc = '<span class="section-banner-disc" aria-hidden="true"><b>' + pct + (en ? '%' : '٪') + '</b><small>'
      + esc(en ? "up to off" : "خصم حتى") + '</small></span>';
    support = en ? ("Up to " + pct + "% off") : ("خصم حتى " + pct + "٪");
  } else if(full.length > 0){
    support = en ? (full.length + " products") : (full.length + " منتج");
  }
  return { support: support, disc: disc };
}
function sectionBannerCandidates(c, list){
  /* scene: 3 curated heroes [center, side, side]; rail fills only if a
     curated product is hidden/missing (uniqueness is in the curated data) */
  var heroIds = (typeof NAQA_BANNER_HEROES !== "undefined" && NAQA_BANNER_HEROES[c.id]) || [];
  var cands = [];
  heroIds.forEach(function(id){
    var hp = (typeof products !== "undefined" && products)
      ? products.find(function(x){ return Number(x.id) === Number(id) && !x.hidden; }) : null;
    if(hp) cands.push(hp);
  });
  list.forEach(function(p){ if(cands.indexOf(p) < 0) cands.push(p); });
  return cands;
}
function sectionBannerSceneImgs(c, list){
  var cands = sectionBannerCandidates(c, list);
  var sceneImgs = [];
  for(var i = 0; i < cands.length && sceneImgs.length < 3; i++){
    try{
      var imgs = (typeof pimgs === "function") ? pimgs(cands[i]) : (cands[i].imgs || []);
      if(imgs && imgs[0]) sceneImgs.push(imgs[0]);
    }catch(e){}
  }
  return sceneImgs;
}
function sectionBannerMedia(sceneImgs, disc){
  if(!sceneImgs.length) return '';
  var posCls = ["pos-center", "pos-start", "pos-end"];
  return '<span class="section-banner-scene" aria-hidden="true">'
    + sceneImgs.map(function(src, ix){
        return '<img class="' + posCls[ix] + '" src="' + esc(src) + '" srcset="' + naqaSrcset(src)
          + '" sizes="(max-width:768px) 120px, 170px" alt="" loading="lazy" decoding="async" width="800" height="800">';
      }).join("")
    + disc + '</span>';
}
function sectionBannerCta(c, en, opts){
  if(opts.section) return "";
  return '<button type="button" class="campaign-all section-banner-all" data-open-catalog="' + esc(c.id) + '">'
    + esc(en ? "View all" : "شاهدي الكل") + '</button>';
}
function sectionBannerHTML(c, list, en, opts){
  if(!c) return "";
  opts = opts || {};
  list = list || [];
  var title = en ? c.en : c.ar;
  var sub = en ? (c.subEn || "") : (c.subAr || "");
  var offer = sectionBannerOffer(c, list, en);
  var support = offer.support;
  var disc = offer.disc;
  var sceneImgs = sectionBannerSceneImgs(c, list);
  var media = sectionBannerMedia(sceneImgs, disc);
  var cta = sectionBannerCta(c, en, opts);
  return '<div class="section-banner tone-' + esc(c.tone || "all") + (sceneImgs.length ? '' : ' no-media') + (disc ? ' has-disc' : '') + '" data-section-banner="' + esc(c.id) + '">'
    + media
    + '<div class="section-banner-copy"><h2>' + esc(title) + '</h2>'
    + (sub ? '<p class="section-banner-sub">' + esc(sub) + '</p>' : '')
    + (support ? '<p class="section-banner-support">' + esc(support) + '</p>' : '')
    + '</div>' + cta + '</div>';
}
window.sectionBannerHTML = sectionBannerHTML;

function isHomeCatalogView(){
  try{
    if(typeof query !== "undefined" && query && String(query).trim()) return false;
    if(typeof currentBrand !== "undefined" && currentBrand) return false;
    if(typeof currentConcern !== "undefined" && currentConcern) return false;
    if(typeof wishView !== "undefined" && wishView) return false;
    if(typeof currentCat !== "undefined" && currentCat !== "all") return false;
    if(typeof currentCatalog !== "undefined" && currentCatalog) return false;
    return true;
  }catch(e){ return false; }
}

/* Section chip → the catalog page that is its pair. Eyes banner is «العيون والحواجب», so both eye and brow chips open that same page. */
var NAQA_SECTION_PAGE = {
  "عناية": "care",
  "وجه": "face",
  "شفاه": "lips",
  "عيون": "eyes",
  "حواجب": "eyes",
  "أدوات": "tools",
  "شعر": "hair"
};
window.NAQA_SECTION_PAGE = NAQA_SECTION_PAGE;
window.openSectionPage = openSectionPage;
window.openCatalog = openCatalog;
window.backToCatalogs = backToCatalogs;
window.naqaOpenPageTop = naqaOpenPageTop;

function naqaOpenPageTop(){
  try { window.scrollTo(0, 0); } catch (e) {}
}

function openCatalogState(c, opts){
  currentCatalog = c.id === "all" ? "all" : c.id;
  currentBrand = "";
  currentConcern = "";
  if(typeof wishView !== "undefined") wishView = false;
  query = "";
  currentCat = "all";
  currentPrice = "all";
  currentSort = c.sort || "new";
  window.__naqaSectionChip = opts.section || "";
}
function openCatalogUI(){
  var s = document.getElementById("search"); if(s) s.value = "";
  var clr = document.getElementById("searchClear"); if(clr) clr.hidden = true;
  var sel = document.getElementById("sortSel"); if(sel) sel.value = currentSort;
}
function openCatalog(id, opts){
  opts = opts || {};
  var c = catalogById(id) || { id: id || "all", sort: "new" };
  openCatalogState(c, opts);
  openCatalogUI();
  try{ naqaNav({ naqa: "catalog", section: window.__naqaSectionChip }, "", "#cat/"+encodeURIComponent(currentCatalog)); }catch(e){}
  if(typeof closeSheet === "function") closeSheet(true);
  if(typeof render === "function") render();
  if(opts.section && typeof naqaScrollChipIntoRow === "function") naqaScrollChipIntoRow(opts.section);
  /* A catalog is its own page: start at the top. Never jump down the homepage. */
  naqaOpenPageTop();
  try{
    var prod = document.getElementById("products") || document.getElementById("grid");
    if(prod){ prod.setAttribute("data-naqa-scroll-products","1"); }
  }catch(e){}
}

function openSectionPage(cat){
  if(!cat || cat === "all"){
    if(typeof backToCatalogs === "function") backToCatalogs();
    return;
  }
  var id = (typeof NAQA_SECTION_PAGE !== "undefined" && NAQA_SECTION_PAGE) ? NAQA_SECTION_PAGE[cat] : null;
  if(id){ openCatalog(id, { section: cat }); return; }
  /* fallback: filter by product category so a chip never does nothing */
  naqaSelectCategory(cat, { sectionChip: true, closeSheet: true, scroll: "top" });
}

function backToCatalogs(){
  currentCatalog = "";
  currentBrand = "";
  currentConcern = "";
  if(typeof wishView !== "undefined") wishView = false;
  query = "";
  currentCat = "all";
  currentPrice = "all";
  currentSort = "new";
  var s = document.getElementById("search"); if(s) s.value = "";
  document.querySelectorAll("#cats [data-cat]").forEach(function(x){
    x.classList.toggle("on", x.dataset.cat === "all");
  });
  var sel = document.getElementById("sortSel"); if(sel) sel.value = "new";
  try{ naqaNav({ naqa: "shop" }, "", "#shop"); }catch(e){}
  window.__naqaSectionChip = "";
  if(typeof render === "function") render();
  try {
    var hero = document.getElementById("heroSwipe");
    if (hero) { hero.hidden = false; hero.removeAttribute("aria-hidden"); }
    var shelves = document.getElementById("shelves");
    if (shelves) shelves.hidden = false;
    if (typeof bindHeroSwipe === "function") bindHeroSwipe(true);
  } catch (e) {}
  naqaOpenPageTop();
}

/** Mosaic cover: 1 big + up to 3 small, or single if few images */
function campCartBtn(p, en){
  if (typeof productCartControls === "function") {
    return productCartControls(p.id, { short: true });
  }
  return '<button class="btn-add card-add-cta" data-add="'+p.id+'" type="button">' + (typeof naqaIcoPlus === "function" ? naqaIcoPlus() : "") + (en?"Add":"أضف")+'</button>';
}
function campPriceOld(p){
  if(!(p.was > p.price)) return "";
  return (typeof money === "function") ? money(p.was) : (p.was + "");
}
function campMedia(p, src, name){
  return '<a class="camp-product-media" href="'+esc(productHref(p))+'" data-open="'+p.id+'" aria-label="'+esc(name)+'">'
    + (src
        ? '<img src="'+esc(src)+'" srcset="'+naqaSrcset(src)+'" sizes="180px" alt="" loading="lazy" decoding="async" width="180" height="180">'
        : '<span class="camp-product-em">'+(p.em||"✨")+'</span>')
    + '</a>';
}
function campaignProductHTML(p){
  if(!p) return "";
  var imgs = (typeof pimgs === "function") ? pimgs(p) : (p.imgs || []);
  var src = imgs[0] || "";
  var name = (typeof pname === "function") ? pname(p) : (p.nameAr || p.nameEn || "");
  var brand = p.brand || "";
  var price = (typeof money === "function") ? money(p.price) : (p.price + "");
  var old = campPriceOld(p);
  var en = (typeof lang !== "undefined" && lang === "en");
  var cartBtn = campCartBtn(p, en);
  return '<article class="camp-product" data-id="'+p.id+'">'
    + campMedia(p, src, name)
    + '<div class="camp-product-body">'
    + (brand ? '<small>'+esc(brand)+'</small>' : '')
    + '<a class="camp-product-name" href="'+esc(productHref(p))+'" data-open="'+p.id+'">'+esc(name)+'</a>'
    + '<span class="camp-product-price">'+price
    + (old ? ' <i class="camp-old">'+old+'</i>' : '')
    + '</span>'
    + '<div class="camp-actions">'
    + cartBtn
    + '<button type="button" class="camp-qv" data-qv="'+p.id+'">'+(en?"Quick view":"نظرة سريعة")+'</button>'
    + '</div></div></article>';
}

/** 15 campaigns: banner then product rail (Nice One style) */
function homeBannerUsed(){
  var used = {};
  if(typeof NAQA_BANNER_HEROES !== "undefined" && NAQA_BANNER_HEROES){
    Object.keys(NAQA_BANNER_HEROES).forEach(function(k){
      (NAQA_BANNER_HEROES[k] || []).forEach(function(id){ used[id] = 1; });
    });
  }
  return used;
}
function homeCampaignPool(c){
  try{ return catalogList(c.id, 80) || []; }catch(e){ return []; }
}
function homeCampaignList(c, used){
  var pool = homeCampaignPool(c);
  var heroes = (typeof NAQA_BANNER_HEROES !== "undefined" && NAQA_BANNER_HEROES[c.id]) || [];
  var onBanner = {};
  heroes.forEach(function(id){ onBanner[id] = 1; });
  var fresh = [];
  var again = [];
  pool.forEach(function(p){
    if(!p || onBanner[p.id]) return;
    if(used[p.id]) again.push(p);
    else fresh.push(p);
  });
  var list = fresh.slice(0, 8);
  list.forEach(function(p){ used[p.id] = 1; });
  /* tiny brands (Olaplex) may have nothing left — fill without repeating this banner */
  if(list.length < 6){
    again.forEach(function(p){
      if(list.length >= 8) return;
      if(list.some(function(x){ return x.id === p.id; })) return;
      list.push(p);
    });
  }
  return list;
}
function homeCampaignArt(c, list){
  var art = c.cover || "";
  if(!art){
    try{
      var g0 = (typeof pimgs === "function") ? pimgs(list[0]) : (list[0].imgs||[]);
      if(g0 && g0[0]) art = g0[0];
    }catch(e){}
  }
  return art;
}
function getHomeCampaigns(){
  var out = [];
  /* a product appears once on the whole homepage — never in a banner and a rail, never in two rails */
  var used = homeBannerUsed();
  getNaqaCatalogs().forEach(function(c){
    if(!c.home) return;
    var list = homeCampaignList(c, used);
    if(!list.length) return;
    var art = homeCampaignArt(c, list);
    out.push({
      id: c.id,
      tone: c.tone || "all",
      ar: c.ar, en: c.en,
      subAr: c.subAr || "", subEn: c.subEn || "",
      eyeAr: c.em || "✦", eyeEn: c.em || "✦",
      ctaAr: "شاهدي الكل", ctaEn: "View all",
      art: art,
      cover: c.cover || "",
      banner: c.banner || null,
      list: list
    });
  });
  return out;
}


/* R-hero + W-64: heroSwipeHTML and bindHeroSwipe live only in js/hero-swipe.js
   (loaded after the store bundle). Catalogs calls them via typeof guards so a
   missing hero script degrades safely; no local duplicate remains. */

function homeProdSig(p){
  if (!p || p.id == null) return "";
  var img = (p.imgs && p.imgs[0]) || "";
  return [p.id, p.price, p.was || "", p.stock, p.hidden ? 1 : 0, p.nameAr || "", p.nameEn || "", img].join(":");
}
function homeCampaignSigParts(parts){
  if (typeof getHomeCampaigns !== "function") return;
  getHomeCampaigns().forEach(function (c) {
    var ids = (c.list || []).slice(0, 8).map(homeProdSig).join(",");
    parts.push(String(c.id) + ":" + ids);
  });
}
function homeBannerSigParts(parts){
  getNaqaCatalogs().forEach(function (c) {
    if (!c.home) return;
    var lst = catalogList(c.id);
    var best = 0;
    lst.forEach(function (p) { var o = naqaOffPct(p); if (o > best) best = o; });
    parts.push("sb:" + c.id + ":" + lst.length + ":" + Math.round(best * 100));
  });
}
function homeHeroSigParts(parts){
  if (typeof NAQA_HERO_SLIDES === "object" && NAQA_HERO_SLIDES) {
    ["hot","korean","hair"].forEach(function (k) {
      var segs = (NAQA_HERO_SLIDES[k] || []).map(function (id) {
        var p = (typeof products !== "undefined" && products)
          ? products.find(function (x) { return Number(x.id) === Number(id); })
          : null;
        return homeProdSig(p) || String(id);
      }).join(",");
      parts.push(k + ":" + segs);
    });
  }
}
function homeHiddenSig(){
  if (typeof products === "undefined" || !products) return "";
  var hid = 0;
  for (var i = 0; i < products.length; i++) if (products[i] && products[i].hidden) hid++;
  return "h" + hid;
}
function naqaHomeSurfaceSig(){
  /* Stable signature for home rails + hero — skip rebuild when unchanged (kills FOUC).
     Per-product segment carries everything a rail card paints (price, was,
     stock, names, first image, hidden) so override edits repaint the home. */
  try {
    var en = (typeof lang !== "undefined" && lang === "en") ? "1" : "0";
    var parts = [en];
    homeCampaignSigParts(parts);
    try { homeBannerSigParts(parts); } catch (eSb) {}
    homeHeroSigParts(parts);
    if (typeof NAQA_BANNER_HEROES === "object" && NAQA_BANNER_HEROES) {
      parts.push("bh:" + JSON.stringify(NAQA_BANNER_HEROES));
    }
    var hid = homeHiddenSig();
    if (hid) parts.push(hid);
    return parts.join("|");
  } catch (e) { return String(Date.now()); }
}

function parkHomeSurface(box){
  /* Park the home surface — never destroy the banner (return was broken). */
  var parked = document.getElementById("heroSwipe");
  if (parked) {
    parked.hidden = true;
    parked.setAttribute("aria-hidden", "true");
    if (parked.dataset) parked.dataset.naqaHoldUntil = String(Date.now() + 400);
  }
  var slot = document.getElementById("heroSlot");
  if (slot) slot.hidden = true;
  box.hidden = true;
}
function homeCampaignRails(en){
  var rails = '<div class="home-campaigns home-rails" id="homeCatalog">';
  getHomeCampaigns().forEach(function(c){
    var list = c.list || [];
    if(!list.length) return;
    var head = sectionBannerHTML(c, list, en);
    rails += '<section class="campaign" id="camp-'+esc(c.id)+'">'
      + head
      + '<div class="campaign-rail" data-camp="'+esc(c.id)+'">'
      + '<div class="campaign-products" role="list">'
      + list.slice(0, 8).map(campaignProductHTML).join("")
      + '</div></div>'
      + '</section>';
  });
  rails += '</div>';
  return rails;
}
function revealKeptHome(box, hero, slot){
  box.hidden = false;
  hero.hidden = false;
  hero.removeAttribute("aria-hidden");
  if (hero.dataset) hero.dataset.naqaHoldUntil = String(Date.now() + 200);
  if (slot && hero.parentNode !== slot) slot.appendChild(hero);
  if (!document.getElementById("homeCatalog")) {
    var enKeep = (typeof lang !== "undefined" && lang === "en");
    box.innerHTML = homeCampaignRails(enKeep);
  }
  try { if (typeof bindHeroSwipe === "function") bindHeroSwipe(true); } catch (e) {}
}
function mountRebuiltHero(slot, heroMarkup){
  if (heroMarkup && slot) slot.innerHTML = heroMarkup;
  var swipe = document.getElementById("heroSwipe");
  if (swipe && slot) {
    swipe.hidden = false;
    swipe.removeAttribute("aria-hidden");
    if (swipe.dataset) swipe.dataset.naqaHoldUntil = String(Date.now() + 200);
    if (swipe.parentNode !== slot) slot.appendChild(swipe);
    return;
  }
  var main = document.getElementById("main");
  if (swipe && main && swipe.parentNode !== main) main.insertBefore(swipe, main.firstChild);
}
function homeHeroNeedsRebuild(hero, force){
  return !!(hero && (force || !hero.querySelector(".hero-slide-art")));
}
function homeKeptSignature(box, hero, force, sig){
  return !force && hero && hero.querySelector(".hero-slide-art") && box.__naqaHomeSig === sig;
}
function homeHeroMarkup(){
  var keepHero = document.getElementById("heroSwipe");
  if (keepHero && keepHero.querySelector(".hero-slide-art")) return "";
  return (typeof heroSwipeHTML === "function") ? heroSwipeHTML() : "";
}
function renderHomeCatalogs(force){
  var box = document.getElementById("shelves");
  if(!box) return;
  var slot = document.getElementById("heroSlot");
  if(!isHomeCatalogView()){
    parkHomeSurface(box);
    return;
  }
  if (slot) slot.hidden = false;
  var sig = naqaHomeSurfaceSig();
  var hero = document.getElementById("heroSwipe");
  if (homeKeptSignature(box, hero, force, sig)) {
    /* Already painted — unhide banner + rails, keep the same carousel node. */
    revealKeptHome(box, hero, slot);
    return;
  }
  /* Full rebuild — keep a healthy parked hero if present (unless force). */
  if (homeHeroNeedsRebuild(hero, force)) hero.remove();
  box.hidden = false;
  box.__naqaHomeSig = sig;
  var en = (typeof lang !== "undefined" && lang === "en");
  var heroMarkup = homeHeroMarkup();
  box.innerHTML = homeCampaignRails(en);
  mountRebuiltHero(slot, heroMarkup);
  try{ bindHeroSwipe(true); }catch(e){}
}

function renderShelves(){
  if(typeof renderHomeCatalogs === "function") renderHomeCatalogs();
  else {
    var box = document.getElementById("shelves");
    if(box){ box.innerHTML = ""; box.hidden = true; }
  }
}
