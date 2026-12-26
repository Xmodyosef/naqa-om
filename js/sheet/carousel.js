/* product sheet + carousel + lightbox */
function slideHTML(src, realIdx, p, eager, isClone){
  /* W-67: loop clones are decorative duplicates — hidden from AT and
     removed from tab order; their imgs carry empty alt. */
  return '<div class="carousel-slide" data-i="'+realIdx+'"'+(isClone?' aria-hidden="true" inert':'')+'>'
    +(src
      ? '<img src="'+esc(src)+'" srcset="'+naqaSrcset(src)+'" sizes="(max-width:600px) 92vw, 480px" alt="'+(isClone?'':esc(pname(p)))+'" data-full="'+esc(src)+'" loading="'+(eager?'eager':'lazy')+'"'+(isClone?' tabindex="-1"':'')+'>'
      : (p.em||'✨'))
    +'</div>';
}

function carouselHTML(p, start){
  let imgs=galleryList(p);
  if(!imgs.length) imgs=[''];
  const n=imgs.length;
  // circular: clone last + real slides + clone first
  let slides="";
  if(n>1){
    slides+=slideHTML(imgs[n-1], n-1, p, false, true); // clone of last at start
  }
  slides+=imgs.map((src,i)=>slideHTML(src, i, p, i===start, false)).join("");
  if(n>1){
    slides+=slideHTML(imgs[0], 0, p, false, true); // clone of first at end
  }
  return ''
    +'<div class="carousel" id="car" data-count="'+n+'" data-loop="'+(n>1?'1':'0')+'">'
    +'<div class="carousel-count"><bdi dir="ltr"><span id="carIdx">'+(start+1)+'</span> / '+n+'</bdi></div>'
    /* swipe only — no dots, no thumbnail buttons. Every photo stays in the track. */
    +'<div class="carousel-track" id="carTrack">'+slides+'</div>'
    +'</div>';
}


function naqaSheetBrowseClick(e){
  const browse=e.target.closest("[data-unavail-browse]");
  if(browse){ closeSheet(true); try{ location.hash="#shop"; }catch(err){} return true; }
  return false;
}
function naqaSheetNavClick(e){
  const nav=e.target.closest("[data-nav]");
  if(nav){
    if(typeof window.__naqaNavImg==="function"){ window.__naqaNavImg(+nav.dataset.nav); return true; }
  }
  const dot=e.target.closest("[data-dot]");
  if(dot){
    if(typeof window.__naqaGoImg==="function"){ window.__naqaGoImg(+dot.dataset.dot); return true; }
  }
  const full=e.target.closest("[data-full]");
  if(full){ openLightbox(full.dataset.full || full.getAttribute("src")); return true; }
  return false;
}
function naqaSheetQtyClick(e){
  const qbtn=e.target.closest("[data-q]");
  if(!qbtn) return false;
  let maxQ=20;
  if(openProductId!=null){
    const pp=products.find(x=>Number(x.id)===Number(openProductId));
    if(pp && pp.stock!=null) maxQ=Math.max(1, Math.min(20, Number(pp.stock)));
  }
  if(typeof pickQty==="undefined" || pickQty==null) pickQty=1;
  pickQty=Math.max(1, Math.min(maxQ, pickQty+(+qbtn.dataset.q||0)));
  const lab=document.getElementById("pickQty");
  if(lab) lab.textContent=String(pickQty);
  return true;
}
function naqaSheetWishClick(e){
  const wish=e.target.closest("[data-wish]");
  if(!wish) return false;
  e.preventDefault(); e.stopPropagation();
  if(typeof toggleWish==="function") toggleWish(+wish.dataset.wish);
  wish.classList.toggle("on", isWish(+wish.dataset.wish));
  return true;
}
function naqaCartQtyFor(pid){
  return ((typeof cart!=="undefined" && cart) ? (cart.find(function(i){ return Number(i.id)===pid; })||{}).qty : 0) || 0;
}
function naqaAddPairIds(ids){
  var added=0;
  ids.forEach(function(pid){
    var pp=(typeof products!=="undefined" && products) ? products.find(function(x){ return Number(x.id)===pid; }) : null;
    if(!pp || pp.hidden) return;
    var before=naqaCartQtyFor(pid);
    addToCart(pid, 1, true);
    var after=naqaCartQtyFor(pid);
    if(after>before) added++;
  });
  return added;
}
function naqaToastPairResult(added, total){
  if(typeof toast!=="function") return;
  if(added===total) toast(lang==="en" ? ("Added "+added+" products") : ("انضاف "+added+" منتجات"));
  else if(added>0) toast(lang==="en" ? ("Added "+added+" of "+total+" products") : ("انضاف "+added+" من "+total+" منتجات"));
  else toast(lang==="en" ? "These products are unavailable right now" : "هذه المنتجات غير متاحة حالياً");
}
function naqaSheetAddPairClick(e){
  const pair=e.target.closest("[data-add-pair]");
  if(!pair) return false;
  e.preventDefault(); e.stopPropagation();
  var ids=String(pair.dataset.addPair||"").split(",").map(function(x){ return +x; }).filter(Boolean);
  var added=naqaAddPairIds(ids);
  naqaToastPairResult(added, ids.length);
  try{ if(typeof refreshProductCartUI==="function") refreshProductCartUI(); }catch(err){}
  return true;
}
function naqaSheetIncClick(e){
  const inc=e.target.closest("[data-inc]");
  if(!inc) return false;
  e.preventDefault(); e.stopPropagation();
  var it=cart.find(function(i){ return Number(i.id)===Number(inc.dataset.inc); });
  if(it){
    var pp=products.find(function(x){ return Number(x.id)===Number(it.id); });
    if(pp && pp.stock!=null && it.qty>=Number(pp.stock)){
      if(typeof toast==="function") toast(T("stockLimit"));
    } else if(it.qty>=20){
      /* F-08: sheet +1 respects the same 20-per-product cap as checkout. */
      if(typeof toast==="function" && typeof cartQtyLimitMessage==="function") toast(cartQtyLimitMessage());
    } else { it.qty++; saveCart(); renderCart(); try{ if(typeof refreshProductCartUI==="function") refreshProductCartUI(); }catch(err){} }
  } else {
    addToCart(+inc.dataset.inc, 1);
  }
  return true;
}
function naqaSheetDecClick(e){
  const dec=e.target.closest("[data-dec]");
  if(!dec) return false;
  e.preventDefault(); e.stopPropagation();
  var it2=cart.find(function(i){ return Number(i.id)===Number(dec.dataset.dec); });
  if(it2){ it2.qty--; if(it2.qty<=0) cart=cart.filter(function(x){ return Number(x.id)!==Number(it2.id); }); }
  saveCart(); renderCart(); try{ if(typeof refreshProductCartUI==="function") refreshProductCartUI(); }catch(err){}
  return true;
}
function naqaSheetAddOpenCloseClick(e){
  const add=e.target.closest("[data-add]");
  if(add){
    e.preventDefault(); e.stopPropagation();
    var q = (typeof pickQty==="number" && pickQty>0) ? pickQty : 1;
    addToCart(+add.dataset.add, q);
    return true;
  }
  const open=e.target.closest("[data-open]");
  if(open){ openSheet(+open.dataset.open, "full"); return true; }
  const brand=e.target.closest("[data-brand]");
  if(brand && brand.dataset.brand){
    /* let document brand filter handle it — but ensure add was already checked */
    return true;
  }
  if(e.target.id==="closeSheet" || e.target.closest("#closeSheet")){ closeSheet(); return true; }
  return false;
}
function naqaBindSheetCardClicks(p){
  /* Delegate on #sheet (not #sheetCard): the sticky #sheetActions bar is a
     sibling of the card, so its wish/stepper/open/add buttons must bubble
     to the same handler. */
  const sheet=document.getElementById("sheet");
  if(!sheet) return;
  sheet.onclick = function(e){
    if(naqaSheetBrowseClick(e)) return;
    if(naqaSheetNavClick(e)) return;
    if(naqaSheetQtyClick(e)) return;
    if(naqaSheetWishClick(e)) return;
    if(naqaSheetAddPairClick(e)) return;
    if(naqaSheetIncClick(e)) return;
    if(naqaSheetDecClick(e)) return;
    if(naqaSheetAddOpenCloseClick(e)) return;
  };
}


function carouselRealToDom(loop, i){
  return loop ? (i + 1) : i;
}
function carouselSyncUI(n, i){
  galleryIndex = ((i % n) + n) % n;
  document.querySelectorAll("#carDots button, #carThumbs button").forEach(function (b, idx) {
    b.classList.toggle("on", idx === galleryIndex);
  });
  var el = $("#carIdx");
  if (el) el.textContent = String(galleryIndex + 1);
}
function carouselGoDom(track, domIdx, smooth){
  var slide = track.children[domIdx];
  if (!slide) return;
  track.style.direction = "ltr";
  if (smooth) track.scrollTo({ left: slide.offsetLeft, behavior: "smooth" });
  else track.scrollLeft = slide.offsetLeft;
}
function carouselSetIdx(track, n, loop, i, smooth){
  var real = ((i % n) + n) % n;
  carouselSyncUI(n, real);
  carouselGoDom(track, carouselRealToDom(loop, real), smooth !== false);
}
function carouselSettleLoop(st){
  var track = st.track, n = st.n, dom = st.dom;
  if (dom >= n + 1) {
    st.jumping = true;
    st.goDom(st.realToDom(0), false);
    st.syncUI(0);
    requestAnimationFrame(function () { st.jumping = false; });
    return;
  }
  if (dom <= 0) {
    st.jumping = true;
    st.goDom(st.realToDom(n - 1), false);
    st.syncUI(n - 1);
    requestAnimationFrame(function () { st.jumping = false; });
    return;
  }
  var target = track.children[dom];
  if (target) {
    var left = target.offsetLeft;
    if (Math.abs(track.scrollLeft - left) > 1) {
      st.jumping = true;
      track.scrollLeft = left;
      requestAnimationFrame(function () { st.jumping = false; });
    }
  }
  st.syncUI(dom - 1);
}
function carouselSettle(st){
  if (st.jumping) return;
  var track = st.track;
  var w = track.clientWidth || 1;
  if (w < 2) return;
  var n = st.n;
  var dom = Math.round(track.scrollLeft / w);
  if (!st.loop) {
    dom = Math.max(0, Math.min(n - 1, dom));
    var target = track.children[dom];
    if (target) {
      var left = target.offsetLeft;
      if (Math.abs(track.scrollLeft - left) > 1) track.scrollLeft = left;
    }
    st.syncUI(dom);
    return;
  }
  st.dom = dom;
  carouselSettleLoop(st);
}
function carouselKeyDir(key){
  if (key !== "ArrowLeft" && key !== "ArrowRight") return 0;
  var rtl = document.documentElement.dir !== "ltr";
  if (key === "ArrowLeft") return rtl ? 1 : -1;
  return rtl ? -1 : 1;
}
function bindCarouselKeys(car, setIdx){
  if (!car) return;
  car.setAttribute("tabindex", "0");
  car.setAttribute("role", "group");
  car.setAttribute("aria-label", (typeof lang !== "undefined" && lang === "en") ? "Product photos — use arrow keys" : "صور المنتج — استخدمي الأسهم");
  car.onkeydown = function (e) {
    var d = carouselKeyDir(e.key);
    if (!d) return;
    e.preventDefault();
    setIdx(galleryIndex + d, true);
  };
}
function bindCarousel(p){
  var track = $("#carTrack");
  var car = $("#car");
  /* Always bind sheet card clicks first — add-to-cart must not depend on carousel track */
  naqaBindSheetCardClicks(p);
  if (!track) return;
  var n = +(car && car.dataset.count) || 1;
  var loop = n > 1;
  var st = {
    jumping: false,
    track: track,
    n: n,
    loop: loop,
    realToDom: function (i) { return carouselRealToDom(loop, i); },
    syncUI: function (i) { carouselSyncUI(n, i); },
    goDom: function (dom, smooth) { carouselGoDom(track, dom, smooth); }
  };
  track.style.direction = "ltr";
  requestAnimationFrame(function () {
    carouselGoDom(track, carouselRealToDom(loop, galleryIndex || 0), false);
  });
  var scrollEndTimer = null;
  function settle(){ carouselSettle(st); }
  track.addEventListener("scroll", function () {
    if (st.jumping) return;
    clearTimeout(scrollEndTimer);
    scrollEndTimer = setTimeout(settle, 32);
  }, { passive: true });
  track.addEventListener("scrollend", settle, { passive: true });
  track.addEventListener("touchmove", function (e) {
    if (e.touches && e.touches.length > 1) return;
    e.stopPropagation();
  }, { passive: true });
  window.__naqaSetImg = function (i, smooth) { carouselSetIdx(track, n, loop, i, smooth); };
  window.__naqaGoImg = function (i) { carouselSetIdx(track, n, loop, i, true); };
  window.__naqaNavImg = function (d) { carouselSetIdx(track, n, loop, galleryIndex + (+d || 0), true); };
  /* W-67: arrow keys move the gallery while the sheet is open
     (RTL: ArrowLeft = next, ArrowRight = previous). */
  bindCarouselKeys(car, function (i, smooth) { carouselSetIdx(track, n, loop, i, smooth); });
}
