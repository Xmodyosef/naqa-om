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
function heroSwipeHTML() {
  var en = typeof lang !== "undefined" && lang === "en";
  var catalogs = ["hot", "korean", "hair"];
  var allProducts = typeof products !== "undefined" && Array.isArray(products) ? products : [];
  var byId = {};
  allProducts.forEach(function (p) { if (p && p.id != null) byId[String(p.id)] = p; });
  var slides = [];
  var posCls = ["pos-center", "pos-start", "pos-end"];

  catalogs.forEach(function (id) {
    var c = typeof catalogById === "function" ? catalogById(id) : null;
    if (!c || !c.cover || typeof catalogList !== "function") return;
    var available = [];
    try { available = catalogList(id, 1) || []; } catch (e) { available = []; }
    if (!available.length) return;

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
    if (candidates.length < 3) {
      var more = [];
      try { more = catalogList(id, 12) || []; } catch (e) { more = []; }
      more.forEach(function (p) {
        if (candidates.length >= 3 || !p || p.hidden || candidates.some(function (x) { return x.product.id === p.id; })) return;
        var images = typeof pimgs === "function" ? (pimgs(p) || []) : [];
        if (images[0]) candidates.push({ product: p, image: images[0] });
      });
    }
    if (!candidates.length) return;

    var title = en ? (c.en || c.ar || id) : (c.ar || c.en || id);
    var subtitle = en ? (c.subEn || "") : (c.subAr || "");
    /* support/disc from real data only: best actual discount in the
       catalog, else product count; never invent a number */
    var bestOff = 0, fullCount = 0;
    try {
      var full = catalogList(id) || [];
      fullCount = full.length;
      if (typeof naqaOffPct === "function") {
        full.forEach(function (p) { var o = naqaOffPct(p); if (o > bestOff) bestOff = o; });
      }
    } catch (e2) {}
    var disc = "", support = "";
    if (bestOff > 0) {
      var pct = Math.round(bestOff * 100);
      disc = '<span class="section-banner-disc" aria-hidden="true"><b>' + pct + (en ? '%' : '٪') + '</b><small>'
        + esc(en ? "up to off" : "خصم حتى") + '</small></span>';
      support = en ? ("Up to " + pct + "% off") : ("خصم حتى " + pct + "٪");
    } else if (fullCount > 0) {
      support = en ? (fullCount + " products") : (fullCount + " منتج");
    }

    var art = candidates.map(function (item, index) {
      var name = typeof pname === "function" ? pname(item.product) : (item.product.nameAr || item.product.nameEn || title);
      /* W-29: only the first hero image is eager/high-priority (LCP);
         the rest load lazily so they never compete with it. */
      var firstImg = slides.length === 0 && index === 0;
      var loading = firstImg ? "eager" : "lazy";
      var priority = firstImg ? ' fetchpriority="high"' : "";
      return '<img class="' + posCls[index] + '" src="' + esc(item.image) + '" srcset="' + naqaSrcset(item.image) + '" sizes="(max-width:700px) 150px, 300px" alt="' + esc(name) + '" loading="' + loading +
        '" decoding="async" width="800" height="800"' + priority + ' draggable="false">';
    }).join("");

    slides.push(
      '<div class="hero-slide' + (disc ? ' has-disc' : '') + '" role="button" tabindex="0" data-tone="' + esc(c.tone || "all") +
        '" data-open-catalog="' + esc(c.id) + '" aria-label="' + esc(title) + '">' +
        '<span class="hero-slide-copy"><span class="hero-kicker">' + (en ? "Naqa" : "نقاء") + '</span><strong>' + esc(title) + '</strong>' +
        (subtitle ? '<small>' + esc(subtitle) + '</small>' : '') +
        (support ? '<span class="hero-support">' + esc(support) + '</span>' : '') +
        '<em>' + (en ? "Explore collection" : "اكتشفي المجموعة") + '</em></span>' +
        '<span class="hero-slide-art" aria-hidden="true">' + art + disc + '</span>' +
      '</div>'
    );
  });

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

function __naqaBindHeroEnhanced(force) {
  var root = document.getElementById("heroSwipe");
  var track = document.getElementById("heroSwipeTrack");
  if (!root || !track) return;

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

  root.hidden = false;
  root.removeAttribute("aria-hidden");
  root.style.overflow = "hidden";
  track.style.display = "flex";
  track.style.overflow = "visible";
  track.style.scrollSnapType = "none";
  track.style.direction = "ltr";
  
  /* Real slides only, then a copy of the last in front and the first at the end
     so the strip can turn a full slide either way without jumping backwards. */
  if (track.dataset.looped !== "1") {
    var real = Array.prototype.slice.call(track.querySelectorAll(".hero-slide"));
    if (real.length > 1) {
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
  }

  var slides = Array.prototype.slice.call(track.querySelectorAll(".hero-slide"));
  if (!slides.length) return;
  /* W-29: keep only the first real slide's images eager; clones stay lazy. */
  slides.forEach(function (s, si) {
    if (s.getAttribute("data-clone")) return;
    var imgs = s.querySelectorAll("img");
    for (var i = 0; i < imgs.length; i++) imgs[i].loading = si <= 1 ? "eager" : "lazy";
  });

  function viewW() {
    var slot = document.getElementById("heroSlot");
    var w = (slot && slot.clientWidth) || root.clientWidth || root.getBoundingClientRect().width || 0;
    var vw = document.documentElement.clientWidth || window.innerWidth || 0;
    if (vw > 40 && w > vw) w = vw;
    return Math.round(w);
  }
  function layout() {
    var w = viewW();
    /* A zero-width measure used to freeze every slide at 1px, so the
       coloured shell showed and the product photos never appeared. */
    if (w < 40) {
      slides.forEach(function (s) {
        if (parseFloat(s.style.width) > 0 && parseFloat(s.style.width) < 40) {
          s.style.width = "";
          s.style.minWidth = "";
          s.style.maxWidth = "";
          s.style.flex = "";
        }
      });
      return false;
    }
    slides = Array.prototype.slice.call(track.querySelectorAll(".hero-slide"));
    slides.forEach(function (s) {
      s.style.boxSizing = "border-box";
      s.style.flex = "0 0 " + w + "px";
      s.style.width = w + "px";
      s.style.minWidth = w + "px";
      s.style.maxWidth = w + "px";
      s.style.flexShrink = "0";
    });
    track.style.width = (slides.length * w) + "px";
    track.style.maxWidth = "none";
    return true;
  }
  function n() { return slides.length || 1; }
  function realCount() { return track.dataset.looped === "1" ? Math.max(1, n() - 2) : n(); }
  function idx() { return Number(root.dataset.naqaIdx || 0) || 0; }

  function markCurrent() {
    var i = idx();
    slides.forEach(function (s, j) {
      var on = j === i && !s.getAttribute("data-clone");
      if (on) s.setAttribute("aria-current", "true");
      else s.removeAttribute("aria-current");
    });
  }

  layout();

  if (root.__naqaHeroUiBound || track.dataset.bound === "1") {
    if (viewW() >= 40) applyPx(-idx() * viewW(), false);
    if (root.__naqaHeroAuto && root.__naqaHeroAuto.kick) root.__naqaHeroAuto.kick();
    return;
  }
  root.__naqaHeroUiBound = true;
  track.dataset.bound = "1";

  var EASE_MS = 900;
  var EASE_CSS = "transform .9s cubic-bezier(0.22, 0.61, 0.36, 1)";
  var DWELL_MS = 2500;
  var SWIPE_PX = 36;
  var FLICK_V = 0.35;

  var startX = 0, dx = 0, dragging = false, pointerId = null, suppress = 0;
  var animating = false, dragBase = 0, lastX = 0, lastT = 0, velocity = 0;

  function applyPx(px, withEase) {
    if (withEase) {
      animating = true;
      track.style.transition = EASE_CSS;
    } else {
      track.style.transition = "none";
      animating = false;
    }
    track.style.transform = "translate3d(" + Math.round(px) + "px,0,0)";
  }

  function readPx() {
    try {
      var tr = window.getComputedStyle(track).transform;
      if (tr && tr !== "none") {
        var m = new DOMMatrixReadOnly(tr);
        return m.m41;
      }
    } catch (e) {}
    return -idx() * viewW();
  }
  /* percent of one slide — used while the finger is down */
  function readPct() {
    return (readPx() / viewW()) * 100;
  }

  function setIdx(i, animate) {
    var count = n();
    if (!count) return;
    if (i < 0) i = 0;
    if (i > count - 1) i = count - 1;
    root.dataset.naqaIdx = String(i);
    markCurrent();
    var w = viewW();
    if (w < 40) return;
    applyPx(-i * w, !!animate);
  }

  function settleLoop() {
    if (track.dataset.looped !== "1") return false;
    var i = idx();
    var lastReal = realCount();
    if (i === 0) { setIdx(lastReal, false); return true; }
    if (i === lastReal + 1) { setIdx(1, false); return true; }
    return false;
  }

  function onTransitionEnd(e) {
    if (e.target !== track) return;
    if (e.propertyName && e.propertyName.indexOf("transform") === -1) return;
    animating = false;
    settleLoop();
    if (root.__naqaHeroAuto && root.__naqaHeroAuto.onSettled) root.__naqaHeroAuto.onSettled();
  }
  track.addEventListener("transitionend", onTransitionEnd);

  function hold(ms) {
    root.dataset.naqaHoldUntil = String(Date.now() + (ms || 2000));
    if (root.__naqaHeroAuto && root.__naqaHeroAuto.schedule) root.__naqaHeroAuto.schedule();
  }

  setIdx(track.dataset.looped === "1" ? 1 : 0, false);

  var layoutTries = 0;
  function layoutWhenReady() {
    if (layout()) {
      setIdx(idx(), false);
      return;
    }
    if (layoutTries++ > 30) return;
    requestAnimationFrame(layoutWhenReady);
  }
  if (viewW() < 40) requestAnimationFrame(layoutWhenReady);


  if (window.ResizeObserver && !root.__naqaHeroRO) {
    root.__naqaHeroRO = new ResizeObserver(function () {
      if (!layout()) return;
      setIdx(idx(), false);
    });
    root.__naqaHeroRO.observe(root);
  }

  track.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    pointerId = e.pointerId;
    dragging = true;
    startX = e.clientX;
    lastX = e.clientX;
    lastT = performance.now();
    velocity = 0;
    dx = 0;
    dragBase = readPx();
    applyPx(dragBase, false);
    animating = false;
    if (root.__naqaHeroAuto && root.__naqaHeroAuto.clear) root.__naqaHeroAuto.clear();
    hold(5000);
    try { track.setPointerCapture(e.pointerId); } catch (err) {}
  }, { passive: true });

  track.addEventListener("pointermove", function (e) {
    if (!dragging || e.pointerId !== pointerId) return;
    var now = performance.now();
    var x = e.clientX;
    var dt = Math.max(1, now - lastT);
    velocity = (x - lastX) / dt;
    lastX = x;
    lastT = now;
    dx = x - startX;
    var px = dragBase + dx;
    var w = viewW();
    var min = -(n() - 1) * w;
    if (px > 0) px = px * 0.28;
    if (px < min) px = min + (px - min) * 0.28;
    applyPx(px, false);
  }, { passive: true });

  function endDrag(e) {
    if (!dragging) return;
    if (e && pointerId != null && e.pointerId !== pointerId) return;
    dragging = false;
    pointerId = null;
    var count = n();
    var currentI = idx();
    var next = currentI;
    var distOk = Math.abs(dx) > SWIPE_PX;
    var flick = Math.abs(velocity) > FLICK_V;
    if (distOk || flick) {
      if (dx < 0 || (flick && velocity < 0)) next = currentI + 1;
      else next = currentI - 1;
    } else {
      next = Math.round(-readPct() / 100);
    }
    if (next < 0) next = 0;
    if (next > count - 1) next = count - 1;
    if (Math.abs(dx) > 8) suppress = Date.now() + 420;
    setIdx(next, true);
    hold(3200);
    dx = 0;
    velocity = 0;
  }
  track.addEventListener("pointerup", endDrag, { passive: true });
  track.addEventListener("pointercancel", endDrag, { passive: true });

  track.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      var slide = document.activeElement && document.activeElement.classList && document.activeElement.classList.contains("hero-slide")
        ? document.activeElement
        : slides[idx()];
      if (slide && slide.getAttribute("data-open-catalog")) {
        e.preventDefault();
        slide.click();
      }
      return;
    }
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      if (root.__naqaHeroAuto && root.__naqaHeroAuto.clear) root.__naqaHeroAuto.clear();
      setIdx(idx() + (e.key === "ArrowRight" ? -1 : 1), true);
      hold(3200);
    }
  });

  track.addEventListener("click", function (e) {
    if (Date.now() < suppress) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  track.addEventListener("mouseenter", function () { hold(2800); }, { passive: true });
  track.addEventListener("mouseleave", function () { hold(800); }, { passive: true });
  track.addEventListener("focusin", function () { hold(4000); });
  track.addEventListener("focusout", function () { hold(1000); });

  root.__naqaHeroOnResize = function () {
    layout();
    setIdx(idx(), false);
  };
  __naqaInstallHeroGlobals();

  root.__naqaSetIdx = setIdx;
  root.__naqaHold = hold;

  (function installAuto() {
    var timer = null;
    var inView = true;
    var reduced = false;
    try {
      reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (e) { reduced = false; }
    function clearT() { if (timer != null) { clearTimeout(timer); timer = null; } }
    function canRun() {
      if (reduced || document.hidden || !inView || root.hidden || root.isConnected === false) return false;
      if (dragging || animating) return false;
      if (Date.now() < Number(root.dataset.naqaHoldUntil || 0)) return false;
      if (realCount() < 2) return false;
      return true;
    }
    function step() {
      try {
        if (!canRun()) { schedule(); return; }
        var next = idx() + 1;
        if (next > n() - 1) next = track.dataset.looped === "1" ? 1 : 0;
        setIdx(next, true);
        clearT();
        timer = setTimeout(function () {
          animating = false;
          settleLoop();
          schedule();
        }, EASE_MS + 180);
      } catch (e) { schedule(); }
    }
    function schedule() {
      clearT();
      if (reduced) return;
      var wait = DWELL_MS;
      var left = Number(root.dataset.naqaHoldUntil || 0) - Date.now();
      if (left > 0) wait = Math.max(left + 40, 500);
      if (animating) wait = Math.max(wait, EASE_MS + 80);
      timer = setTimeout(step, wait);
    }
    root.__naqaHeroOnVisibility = function () {
      if (document.hidden) clearT();
      else schedule();
    };
    if ("IntersectionObserver" in window) {
      try {
        var io = new IntersectionObserver(function (entries) {
          var e = entries && entries[0];
          inView = !!(e && e.isIntersecting && e.intersectionRatio > 0.2);
          if (inView) schedule();
          else clearT();
        }, { threshold: [0, 0.2, 0.5] });
        root.__naqaHeroIO = io;
        io.observe(root);
      } catch (e2) { inView = true; }
    }
    root.__naqaHeroAuto = {
      schedule: schedule,
      kick: schedule,
      clear: clearT,
      onSettled: schedule
    };
    setTimeout(schedule, 1400);
  })();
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
