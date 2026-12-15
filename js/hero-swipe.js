/* Naqa hero — «المشهد التحريري الفاخر» (owner pick 2026-12-11):
   editorial luxury matching the section banners — rich tone gradient
   on brand #8d3048, gold arc, cream arch stage, tilted gold discount
   disc, THREE real products composed BIG per slide (owner asked for
   bigger product images). Packshots are pure-white;
   mix-blend-mode:multiply melts the white into the light stage, no
   cutout files. Mechanics unchanged: premium autoplay (2.5s dwell
   AFTER smooth slide), pause on drag/hover/focus/off-screen/hidden
   tab/reduced-motion, GPU transform only, no dots/thumbnails.
   Picks: NAQA_HERO_SLIDES in js/features/catalogs.js (9 unique, zero
   overlap with the 48 banner heroes). */
function heroIsEn() {
  return typeof lang !== "undefined" && lang === "en";
}
function heroProductIndex(allProducts) {
  var byId = {};
  allProducts.forEach(function (p) { if (p && p.id != null) byId[String(p.id)] = p; });
  return byId;
}
function heroCatalogAvailable(id) {
  if (typeof catalogList !== "function") return [];
  try { return catalogList(id, 1) || []; } catch (e) { return []; }
}
function heroCuratedCandidates(id, byId) {
  var candidates = [];
  var curated = (typeof NAQA_HERO_SLIDES !== "undefined" && NAQA_HERO_SLIDES)
    ? (NAQA_HERO_SLIDES[id] || []) : [];
  curated.forEach(function (productId) {
    var p = byId[String(productId)];
    if (p && !p.hidden && typeof pimgs === "function") {
      var images = pimgs(p) || [];
      if (images[0] && candidates.length < 3) {
        candidates.push({ product: p, image: images[0] });
      }
    }
  });
  return candidates;
}
function heroFillCandidates(id, candidates) {
  if (candidates.length >= 3) return candidates;
  var more = [];
  try { more = catalogList(id, 12) || []; } catch (e) { more = []; }
  more.forEach(function (p) {
    if (candidates.length >= 3 || !p || p.hidden || candidates.some(function (x) { return x.product.id === p.id; })) return;
    var images = typeof pimgs === "function" ? (pimgs(p) || []) : [];
    if (images[0]) candidates.push({ product: p, image: images[0] });
  });
  return candidates;
}
function heroCandidatesForCatalog(id, byId) {
  var candidates = heroCuratedCandidates(id, byId);
  return heroFillCandidates(id, candidates);
}
function heroBestOffAndCount(id) {
  var bestOff = 0, fullCount = 0;
  try {
    var full = catalogList(id) || [];
    fullCount = full.length;
    if (typeof naqaOffPct === "function") {
      full.forEach(function (p) { var o = naqaOffPct(p); if (o > bestOff) bestOff = o; });
    }
  } catch (e2) {}
  return { bestOff: bestOff, fullCount: fullCount };
}
function heroSupportAndDisc(en, bestOff, fullCount) {
  var disc = "", support = "";
  if (bestOff > 0) {
    var pct = Math.round(bestOff * 100);
    disc = '<span class="section-banner-disc" aria-hidden="true"><b>' + pct + (en ? '%' : '٪') + '</b><small>'
      + esc(en ? "up to off" : "خصم حتى") + '</small></span>';
    support = en ? ("Up to " + pct + "% off") : ("خصم حتى " + pct + "٪");
  } else if (fullCount > 0) {
    support = en ? (fullCount + " products") : (fullCount + " منتج");
  }
  return { disc: disc, support: support };
}
function heroSlideArtHtml(candidates, slidesLen, posCls, title) {
  return candidates.map(function (item, index) {
    var name = typeof pname === "function" ? pname(item.product) : (item.product.nameAr || item.product.nameEn || title);
    /* W-29: only the first hero image is eager/high-priority (LCP);
       the rest load lazily so they never compete with it. */
    var firstImg = slidesLen === 0 && index === 0;
    var loading = firstImg ? "eager" : "lazy";
    var priority = firstImg ? ' fetchpriority="high"' : "";
    return '<img class="' + posCls[index] + '" src="' + esc(item.image) + '" srcset="' + naqaSrcset(item.image) + '" sizes="(max-width:700px) 150px, 300px" alt="' + esc(name) + '" loading="' + loading +
      '" decoding="async" width="800" height="800"' + priority + ' draggable="false">';
  }).join("");
}
function heroSlideHtml(c, id, en, candidates, slidesLen, posCls) {
  var title = en ? (c.en || c.ar || id) : (c.ar || c.en || id);
  var subtitle = en ? (c.subEn || "") : (c.subAr || "");
  var off = heroBestOffAndCount(id);
  var sd = heroSupportAndDisc(en, off.bestOff, off.fullCount);
  var art = heroSlideArtHtml(candidates, slidesLen, posCls, title);
  return (
    '<div class="hero-slide' + (sd.disc ? ' has-disc' : '') + '" role="button" tabindex="0" data-tone="' + esc(c.tone || "all") +
      '" data-open-catalog="' + esc(c.id) + '" aria-label="' + esc(title) + '">' +
      '<span class="hero-slide-copy"><span class="hero-kicker">' + (en ? "Naqa" : "نقاء") + '</span><strong>' + esc(title) + '</strong>' +
      (subtitle ? '<small>' + esc(subtitle) + '</small>' : '') +
      (sd.support ? '<span class="hero-support">' + esc(sd.support) + '</span>' : '') +
      '<em>' + (en ? "Explore collection" : "اكتشفي المجموعة") + '</em></span>' +
      '<span class="hero-slide-art" aria-hidden="true">' + art + sd.disc + '</span>' +
    '</div>'
  );
}
function heroBuildSlides(en) {
  var catalogs = ["hot", "korean", "hair"];
  var allProducts = typeof products !== "undefined" && Array.isArray(products) ? products : [];
  var byId = heroProductIndex(allProducts);
  var slides = [];
  var posCls = ["pos-center", "pos-start", "pos-end"];

  catalogs.forEach(function (id) {
    var c = typeof catalogById === "function" ? catalogById(id) : null;
    if (!c || !c.cover || typeof catalogList !== "function") return;
    var available = heroCatalogAvailable(id);
    if (!available.length) return;

    var candidates = heroCandidatesForCatalog(id, byId);
    if (!candidates.length) return;

    slides.push(heroSlideHtml(c, id, en, candidates, slides.length, posCls));
  });
  return slides;
}
function heroSwipeHTML() {
  var en = heroIsEn();
  var slides = heroBuildSlides(en);
  if (!slides.length) return "";
  var label = en ? "Featured collections" : "المجموعات المميزة";
  var hint = en ? "Drag slowly — slides follow your finger." : "اسحبي ببطء — الشريحة تتبع إصبعك ثم تثبت";
  return '<section class="hero-swipe" id="heroSwipe" role="region" aria-roledescription="' +
    (en ? "carousel" : "عارض") + '" aria-label="' + esc(label) + '">' +
    '<div class="hero-swipe-track is-auto" id="heroSwipeTrack" tabindex="0" role="group" aria-label="' +
    esc(hint) + '" aria-live="off">' + slides.join("") + '</div></section>';
}

/* W-64: window/document listeners are installed once and delegate to the
   current hero root, so rebinding after a home rebuild never stacks
   duplicate resize/visibility handlers. */
function __naqaInstallHeroGlobals() {
  if (window.__naqaHeroGlobalsBound) return;
  window.__naqaHeroGlobalsBound = true;
  window.addEventListener("resize", function () {
    var r = window.__naqaHeroCurrentRoot;
    if (r && r.isConnected !== false && r.__naqaHeroOnResize) r.__naqaHeroOnResize();
  });
  document.addEventListener("visibilitychange", function () {
    var r = window.__naqaHeroCurrentRoot;
    if (r && r.__naqaHeroOnVisibility) r.__naqaHeroOnVisibility();
  });
}

function heroTeardownPrev(root) {
  /* W-64: a home rebuild can replace the hero element. Tear the previous
     root down (observers + autoplay timer) so its listeners and timers do
     not accumulate against a detached node. */
  var prevRoot = window.__naqaHeroCurrentRoot || null;
  if (prevRoot && prevRoot !== root) {
    if (prevRoot.__naqaHeroIO) { try { prevRoot.__naqaHeroIO.disconnect(); } catch (e) {} prevRoot.__naqaHeroIO = null; }
    if (prevRoot.__naqaHeroRO) { try { prevRoot.__naqaHeroRO.disconnect(); } catch (e2) {} prevRoot.__naqaHeroRO = null; }
    if (prevRoot.__naqaHeroAuto && prevRoot.__naqaHeroAuto.clear) prevRoot.__naqaHeroAuto.clear();
  }
  window.__naqaHeroCurrentRoot = root;
}
function heroStyleShell(root, track) {
  root.hidden = false;
  root.removeAttribute("aria-hidden");
  root.style.overflow = "hidden";
  track.style.display = "flex";
  track.style.overflow = "visible";
  track.style.scrollSnapType = "none";
  track.style.direction = "ltr";
}
function heroEnsureLoop(root, track) {
  /* Real slides only, then a copy of the last in front and the first at the end
     so the strip can turn a full slide either way without jumping backwards. */
  if (track.dataset.looped === "1") return;
  var real = Array.prototype.slice.call(track.querySelectorAll(".hero-slide"));
  if (real.length <= 1) return;
  var head = real[real.length - 1].cloneNode(true);
  var tail = real[0].cloneNode(true);
  head.setAttribute("data-clone", "1");
  tail.setAttribute("data-clone", "1");
  head.setAttribute("aria-hidden", "true");
  tail.setAttribute("aria-hidden", "true");
  /* W-29: loop clones are visual only — inert, unfocusable, lazy imgs */
  [head, tail].forEach(function (c) {
    c.setAttribute("inert", "");
    c.removeAttribute("tabindex");
    c.querySelectorAll("img").forEach(function (im) { im.loading = "lazy"; im.removeAttribute("fetchpriority"); });
  });
  track.insertBefore(head, real[0]);
  track.appendChild(tail);
  track.dataset.looped = "1";
  root.dataset.naqaIdx = "1";
}
function heroMarkLoading(slides) {
  /* W-29: keep only the first real slide's images eager; clones stay lazy. */
  slides.forEach(function (s, si) {
    if (s.getAttribute("data-clone")) return;
    var imgs = s.querySelectorAll("img");
    for (var i = 0; i < imgs.length; i++) imgs[i].loading = si <= 1 ? "eager" : "lazy";
  });
}
function heroViewW(root) {
  var slot = document.getElementById("heroSlot");
  var w = (slot && slot.clientWidth) || root.clientWidth || root.getBoundingClientRect().width || 0;
  var vw = document.documentElement.clientWidth || window.innerWidth || 0;
  if (vw > 40 && w > vw) w = vw;
  return Math.round(w);
}
function heroLayout(st) {
  var w = heroViewW(st.root);
  /* A zero-width measure used to freeze every slide at 1px, so the
     coloured shell showed and the product photos never appeared. */
  if (w < 40) {
    st.slides.forEach(function (s) {
      if (parseFloat(s.style.width) > 0 && parseFloat(s.style.width) < 40) {
        s.style.width = "";
        s.style.minWidth = "";
        s.style.maxWidth = "";
        s.style.flex = "";
      }
    });
    return false;
  }
  st.slides = Array.prototype.slice.call(st.track.querySelectorAll(".hero-slide"));
  st.slides.forEach(function (s) {
    s.style.boxSizing = "border-box";
    s.style.flex = "0 0 " + w + "px";
    s.style.width = w + "px";
    s.style.minWidth = w + "px";
    s.style.maxWidth = w + "px";
    s.style.flexShrink = "0";
  });
  st.track.style.width = (st.slides.length * w) + "px";
  st.track.style.maxWidth = "none";
  return true;
}
function heroSlideCount(st) { return st.slides.length || 1; }
function heroRealCount(st) {
  return st.track.dataset.looped === "1" ? Math.max(1, heroSlideCount(st) - 2) : heroSlideCount(st);
}
function heroIdx(st) { return Number(st.root.dataset.naqaIdx || 0) || 0; }
function heroMarkCurrent(st) {
  var i = heroIdx(st);
  st.slides.forEach(function (s, j) {
    var on = j === i && !s.getAttribute("data-clone");
    if (on) s.setAttribute("aria-current", "true");
    else s.removeAttribute("aria-current");
  });
}
function heroApplyPx(st, px, withEase) {
  if (withEase) {
    st.animating = true;
    st.track.style.transition = st.EASE_CSS;
  } else {
    st.track.style.transition = "none";
    st.animating = false;
  }
  st.track.style.transform = "translate3d(" + Math.round(px) + "px,0,0)";
}
function heroReadPx(st) {
  try {
    var tr = window.getComputedStyle(st.track).transform;
    if (tr && tr !== "none") {
      var m = new DOMMatrixReadOnly(tr);
      return m.m41;
    }
  } catch (e) {}
  return -heroIdx(st) * heroViewW(st.root);
}
/* percent of one slide — used while the finger is down */
function readPct(st) {
  return (heroReadPx(st) / heroViewW(st.root)) * 100;
}
function heroSetIdx(st, i, animate) {
  var count = heroSlideCount(st);
  if (!count) return;
  if (i < 0) i = 0;
  if (i > count - 1) i = count - 1;
  st.root.dataset.naqaIdx = String(i);
  heroMarkCurrent(st);
  var w = heroViewW(st.root);
  if (w < 40) return;
  heroApplyPx(st, -i * w, !!animate);
}
function heroSettleLoop(st) {
  if (st.track.dataset.looped !== "1") return false;
  var i = heroIdx(st);
  var lastReal = heroRealCount(st);
  if (i === 0) { heroSetIdx(st, lastReal, false); return true; }
  if (i === lastReal + 1) { heroSetIdx(st, 1, false); return true; }
  return false;
}
function heroOnTransitionEnd(st, e) {
  if (e.target !== st.track) return;
  if (e.propertyName && e.propertyName.indexOf("transform") === -1) return;
  st.animating = false;
  heroSettleLoop(st);
  if (st.root.__naqaHeroAuto && st.root.__naqaHeroAuto.onSettled) st.root.__naqaHeroAuto.onSettled();
}
function heroHold(st, ms) {
  st.root.dataset.naqaHoldUntil = String(Date.now() + (ms || 2000));
  if (st.root.__naqaHeroAuto && st.root.__naqaHeroAuto.schedule) st.root.__naqaHeroAuto.schedule();
}
function heroLayoutWhenReady(st) {
  if (heroLayout(st)) {
    heroSetIdx(st, heroIdx(st), false);
    return;
  }
  if (st.layoutTries++ > 30) return;
  requestAnimationFrame(function () { heroLayoutWhenReady(st); });
}
function heroEndDrag(st, e) {
  if (!st.dragging) return;
  if (e && st.pointerId != null && e.pointerId !== st.pointerId) return;
  st.dragging = false;
  st.pointerId = null;
  var count = heroSlideCount(st);
  var currentI = heroIdx(st);
  var next = currentI;
  var distOk = Math.abs(st.dx) > st.SWIPE_PX;
  var flick = Math.abs(st.velocity) > st.FLICK_V;
  if (distOk || flick) {
    if (st.dx < 0 || (flick && st.velocity < 0)) next = currentI + 1;
    else next = currentI - 1;
  } else {
    next = Math.round(-readPct(st) / 100);
  }
  if (next < 0) next = 0;
  if (next > count - 1) next = count - 1;
  if (Math.abs(st.dx) > 8) st.suppress = Date.now() + 420;
  heroSetIdx(st, next, true);
  heroHold(st, 3200);
  st.dx = 0;
  st.velocity = 0;
}
function heroOnPointerDown(st, e) {
  if (e.pointerType === "mouse" && e.button !== 0) return;
  st.pointerId = e.pointerId;
  st.dragging = true;
  st.startX = e.clientX;
  st.lastX = e.clientX;
  st.lastT = performance.now();
  st.velocity = 0;
  st.dx = 0;
  st.dragBase = heroReadPx(st);
  heroApplyPx(st, st.dragBase, false);
  st.animating = false;
  if (st.root.__naqaHeroAuto && st.root.__naqaHeroAuto.clear) st.root.__naqaHeroAuto.clear();
  heroHold(st, 5000);
  try { st.track.setPointerCapture(e.pointerId); } catch (err) {}
}
function heroOnPointerMove(st, e) {
  if (!st.dragging || e.pointerId !== st.pointerId) return;
  var now = performance.now();
  var x = e.clientX;
  var dt = Math.max(1, now - st.lastT);
  st.velocity = (x - st.lastX) / dt;
  st.lastX = x;
  st.lastT = now;
  st.dx = x - st.startX;
  var px = st.dragBase + st.dx;
  var w = heroViewW(st.root);
  var min = -(heroSlideCount(st) - 1) * w;
  if (px > 0) px = px * 0.28;
  if (px < min) px = min + (px - min) * 0.28;
  heroApplyPx(st, px, false);
}
function heroOnKeyDown(st, e) {
  if (e.key === "Enter" || e.key === " ") {
    var slide = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains("hero-slide")
      ? document.activeElement
      : st.slides[heroIdx(st)];
    if (slide && slide.getAttribute("data-open-catalog")) {
      e.preventDefault();
      slide.click();
    }
    return;
  }
  if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    e.preventDefault();
    if (st.root.__naqaHeroAuto && st.root.__naqaHeroAuto.clear) st.root.__naqaHeroAuto.clear();
    heroSetIdx(st, heroIdx(st) + (e.key === "ArrowRight" ? -1 : 1), true);
    heroHold(st, 3200);
  }
}
function heroAutoClear(auto) {
  if (auto.timer != null) { clearTimeout(auto.timer); auto.timer = null; }
}
function heroAutoCanRun(st, auto) {
  if (auto.reduced || document.hidden || !auto.inView || st.root.hidden || st.root.isConnected === false) return false;
  if (st.dragging || st.animating) return false;
  if (Date.now() < Number(st.root.dataset.naqaHoldUntil || 0)) return false;
  if (heroRealCount(st) < 2) return false;
  return true;
}
function heroAutoSchedule(st, auto) {
  heroAutoClear(auto);
  if (auto.reduced) return;
  var wait = st.DWELL_MS;
  var left = Number(st.root.dataset.naqaHoldUntil || 0) - Date.now();
  if (left > 0) wait = Math.max(left + 40, 500);
  if (st.animating) wait = Math.max(wait, st.EASE_MS + 80);
  auto.timer = setTimeout(function () { heroAutoStep(st, auto); }, wait);
}
function heroAutoStep(st, auto) {
  try {
    if (!heroAutoCanRun(st, auto)) { heroAutoSchedule(st, auto); return; }
    var next = heroIdx(st) + 1;
    if (next > heroSlideCount(st) - 1) next = st.track.dataset.looped === "1" ? 1 : 0;
    heroSetIdx(st, next, true);
    heroAutoClear(auto);
    auto.timer = setTimeout(function () {
      st.animating = false;
      heroSettleLoop(st);
      heroAutoSchedule(st, auto);
    }, st.EASE_MS + 180);
  } catch (e) { heroAutoSchedule(st, auto); }
}
function heroInstallAuto(st) {
  var auto = { timer: null, inView: true, reduced: false };
  try {
    auto.reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  } catch (e) { auto.reduced = false; }
  st.root.__naqaHeroOnVisibility = function () {
    if (document.hidden) heroAutoClear(auto);
    else heroAutoSchedule(st, auto);
  };
  if ("IntersectionObserver" in window) {
    try {
      var io = new IntersectionObserver(function (entries) {
        var e = entries && entries[0];
        auto.inView = !!(e && e.isIntersecting && e.intersectionRatio > 0.2);
        if (auto.inView) heroAutoSchedule(st, auto);
        else heroAutoClear(auto);
      }, { threshold: [0, 0.2, 0.5] });
      st.root.__naqaHeroIO = io;
      io.observe(st.root);
    } catch (e2) { auto.inView = true; }
  }
  st.root.__naqaHeroAuto = {
    schedule: function () { heroAutoSchedule(st, auto); },
    kick: function () { heroAutoSchedule(st, auto); },
    clear: function () { heroAutoClear(auto); },
    onSettled: function () { heroAutoSchedule(st, auto); }
  };
  setTimeout(function () { heroAutoSchedule(st, auto); }, 1400);
}
function heroWireUi(st) {
  var root = st.root;
  var track = st.track;
  track.addEventListener("transitionend", function (e) { heroOnTransitionEnd(st, e); });
  heroSetIdx(st, track.dataset.looped === "1" ? 1 : 0, false);
  st.layoutTries = 0;
  if (heroViewW(root) < 40) requestAnimationFrame(function () { heroLayoutWhenReady(st); });
  if (window.ResizeObserver && !root.__naqaHeroRO) {
    root.__naqaHeroRO = new ResizeObserver(function () {
      if (!heroLayout(st)) return;
      heroSetIdx(st, heroIdx(st), false);
    });
    root.__naqaHeroRO.observe(root);
  }
  track.addEventListener("pointerdown", function (e) { heroOnPointerDown(st, e); }, { passive: true });
  track.addEventListener("pointermove", function (e) { heroOnPointerMove(st, e); }, { passive: true });
  track.addEventListener("pointerup", function (e) { heroEndDrag(st, e); }, { passive: true });
  track.addEventListener("pointercancel", function (e) { heroEndDrag(st, e); }, { passive: true });
  track.addEventListener("keydown", function (e) { heroOnKeyDown(st, e); });
  track.addEventListener("click", function (e) {
    if (Date.now() < st.suppress) { e.preventDefault(); e.stopPropagation(); }
  }, true);
  track.addEventListener("mouseenter", function () { heroHold(st, 2800); }, { passive: true });
  track.addEventListener("mouseleave", function () { heroHold(st, 800); }, { passive: true });
  track.addEventListener("focusin", function () { heroHold(st, 4000); });
  track.addEventListener("focusout", function () { heroHold(st, 1000); });
  root.__naqaHeroOnResize = function () {
    heroLayout(st);
    heroSetIdx(st, heroIdx(st), false);
  };
  __naqaInstallHeroGlobals();
  root.__naqaSetIdx = function (i, animate) { heroSetIdx(st, i, animate); };
  root.__naqaHold = function (ms) { heroHold(st, ms); };
  heroInstallAuto(st);
}
function heroMakeState(root, track, slides) {
  return {
    root: root,
    track: track,
    slides: slides,
    EASE_MS: 900,
    EASE_CSS: "transform .9s cubic-bezier(0.22, 0.61, 0.36, 1)",
    DWELL_MS: 2500,
    SWIPE_PX: 36,
    FLICK_V: 0.35,
    startX: 0, dx: 0, dragging: false, pointerId: null, suppress: 0,
    animating: false, dragBase: 0, lastX: 0, lastT: 0, velocity: 0,
    layoutTries: 0
  };
}
function __naqaBindHeroEnhanced(force) {
  var root = document.getElementById("heroSwipe");
  var track = document.getElementById("heroSwipeTrack");
  if (!root || !track) return;

  heroTeardownPrev(root);
  heroStyleShell(root, track);
  heroEnsureLoop(root, track);

  var slides = Array.prototype.slice.call(track.querySelectorAll(".hero-slide"));
  if (!slides.length) return;
  heroMarkLoading(slides);

  var st = heroMakeState(root, track, slides);
  heroLayout(st);

  if (root.__naqaHeroUiBound || track.dataset.bound === "1") {
    if (heroViewW(root) >= 40) heroApplyPx(st, -heroIdx(st) * heroViewW(root), false);
    if (root.__naqaHeroAuto && root.__naqaHeroAuto.kick) root.__naqaHeroAuto.kick();
    return;
  }
  root.__naqaHeroUiBound = true;
  track.dataset.bound = "1";
  heroWireUi(st);
}

window.__naqaBindHeroEnhanced = __naqaBindHeroEnhanced;
function bindHeroSwipe(force) { __naqaBindHeroEnhanced(force); }

(function installNaqaHero() {
  function go(force) {
    try { bindHeroSwipe(!!force); } catch (e) {}
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { go(true); }, { once: true });
  } else {
    go(true);
  }
  setTimeout(function () { go(true); }, 0);
  setTimeout(function () { go(false); }, 1000);
})();
