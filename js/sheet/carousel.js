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


function bindCarousel(p){
  const track=$("#carTrack");
  const car=$("#car");
  /* Always bind sheet card clicks first — add-to-cart must not depend on carousel track */
  naqaBindSheetCardClicks(p);
  if(!track) return;
  const n=+(car && car.dataset.count) || 1;
  const loop=n>1;
  // DOM order when loop: [cloneLast=0, real0=1, real1=2, ..., realN-1=n, cloneFirst=n+1]
  const realToDom=i=> loop ? (i+1) : i;
  const domToReal=dom=>{
    if(!loop) return Math.max(0, Math.min(n-1, dom));
    if(dom<=0) return n-1; // clone of last
    if(dom>=n+1) return 0; // clone of first
    return dom-1;
  };
  let jumping=false;

  const syncUI=(i)=>{
    galleryIndex=((i%n)+n)%n;
    document.querySelectorAll("#carDots button, #carThumbs button").forEach((b,idx)=>{
      b.classList.toggle("on", idx===galleryIndex);
    });
    const el=$("#carIdx"); if(el) el.textContent=String(galleryIndex+1);
  };

  const goDom=(domIdx, smooth)=>{
    const slide=track.children[domIdx];
    if(!slide) return;
    track.style.direction="ltr";
    if(smooth) track.scrollTo({left: slide.offsetLeft, behavior:"smooth"});
    else track.scrollLeft=slide.offsetLeft;
  };

  const setIdx=(i, smooth)=>{
    const real=((i%n)+n)%n;
    syncUI(real);
    goDom(realToDom(real), smooth!==false);
  };

  track.style.direction="ltr";
  // land on real start (not clone)
  requestAnimationFrame(()=>{
    goDom(realToDom(galleryIndex||0), false);
  });

  let scrollEndTimer=null;
  function settleCarousel(){
    if(jumping) return;
    const w=track.clientWidth||1;
    if(w < 2) return;
    let dom=Math.round(track.scrollLeft/w);
    if(!loop){
      dom=Math.max(0, Math.min(n-1, dom));
      // snap hard — no half-slide / empty gap
      const target = track.children[dom];
      if(target){
        const left = target.offsetLeft;
        if(Math.abs(track.scrollLeft - left) > 1) track.scrollLeft = left;
      }
      syncUI(dom);
      return;
    }
    // hit clone of first (past last real) → jump to real first
    if(dom >= n+1){
      jumping=true;
      goDom(realToDom(0), false);
      syncUI(0);
      requestAnimationFrame(function(){ jumping=false; });
      return;
    }
    // hit clone of last (before first real) → jump to real last
    if(dom <= 0){
      jumping=true;
      goDom(realToDom(n-1), false);
      syncUI(n-1);
      requestAnimationFrame(function(){ jumping=false; });
      return;
    }
    // snap to real slide center
    const target = track.children[dom];
    if(target){
      const left = target.offsetLeft;
      if(Math.abs(track.scrollLeft - left) > 1){
        jumping=true;
        track.scrollLeft = left;
        requestAnimationFrame(function(){ jumping=false; });
      }
    }
    syncUI(dom-1);
  }
  track.addEventListener("scroll", ()=>{
    if(jumping) return;
    clearTimeout(scrollEndTimer);
    scrollEndTimer=setTimeout(settleCarousel, 32);
  }, {passive:true});
  track.addEventListener("scrollend", settleCarousel, {passive:true});
  // block rubber-band chain into the sheet while finger is on the gallery
  track.addEventListener("touchmove", function(e){
    if(e.touches && e.touches.length > 1) return;
    e.stopPropagation();
  }, {passive:true});

  // sheet clicks bound via naqaBindSheetCardClicks at start
  window.__naqaSetImg=setIdx;
  window.__naqaGoImg=function(i){ setIdx(i, true); };
  window.__naqaNavImg=function(d){ setIdx(galleryIndex + (+d||0), true); };
  /* W-67: arrow keys move the gallery while the sheet is open
     (RTL: ArrowLeft = next, ArrowRight = previous). */
  if(car){
    car.setAttribute("tabindex", "0");
    car.setAttribute("role", "group");
    car.setAttribute("aria-label", (typeof lang !== "undefined" && lang === "en") ? "Product photos — use arrow keys" : "صور المنتج — استخدمي الأسهم");
    car.onkeydown = function(e){
      if(e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      var rtl = document.documentElement.dir !== "ltr";
      var d = (e.key === "ArrowLeft") ? (rtl ? 1 : -1) : (rtl ? -1 : 1);
      setIdx(galleryIndex + d, true);
    };
  }

}

