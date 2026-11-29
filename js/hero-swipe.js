/* Naqa hero: original product photos only.
   Premium autoplay: 2.5s dwell AFTER smooth slide (not a hard jump).
   - one timer; wait for transitionend before next dwell
   - pause: drag / hover / focus / off-screen / hidden tab / reduced-motion
   - GPU-friendly transform only; no layout thrash per tick
*/
function heroSwipeHTML() {
  var en = typeof lang !== "undefined" && lang === "en";
  var catalogs = ["hot", "eoy", "korean", "u10", "sheglam"];
  var allProducts = typeof products !== "undefined" && Array.isArray(products) ? products : [];
  var byId = {};
  allProducts.forEach(function (p) { if (p && p.id != null) byId[String(p.id)] = p; });
  var slides = [];

  catalogs.forEach(function (id) {
    var c = typeof catalogById === "function" ? catalogById(id) : null;
    if (!c || !c.cover || typeof catalogList !== "function") return;
    var available = [];
    try { available = catalogList(id, 1) || []; } catch (e) { available = []; }
    if (!available.length) return;

    var candidates = [];
    var curated = (typeof NAQA_BANNER_HEROES !== "undefined" && NAQA_BANNER_HEROES)
      ? (NAQA_BANNER_HEROES[id] || []) : [];
    curated.forEach(function (productId) {
      var p = byId[String(productId)];
      if (p && !p.hidden && typeof pimgs === "function") {
        var images = pimgs(p) || [];
        if (images[0] && candidates.length < 5) {
          var pic = (typeof naqaHeroImage === "function")
            ? naqaHeroImage(productId, images[0])
            : { image: images[0], fallback: "" };
          candidates.push({ product: p, image: pic.image, fallback: pic.fallback || "" });
        }
      }
    });
    if (candidates.length < 5) {
      var more = [];
      try { more = catalogList(id, 12) || []; } catch (e) { more = []; }
      more.forEach(function (p) {
        if (candidates.length >= 5 || !p || p.hidden || candidates.some(function (x) { return x.product.id === p.id; })) return;
        var images = typeof pimgs === "function" ? (pimgs(p) || []) : [];
        if (images[0]) {
          var pic2 = (typeof naqaHeroImage === "function")
            ? naqaHeroImage(p.id, images[0])
            : { image: images[0], fallback: "" };
          candidates.push({ product: p, image: pic2.image, fallback: pic2.fallback || "" });
        }
      });
    }
    if (!candidates.length) return;

    var title = en ? (c.en || c.ar || id) : (c.ar || c.en || id);
    var subtitle = en ? (c.subEn || "") : (c.subAr || "");
    var art = candidates.map(function (item, index) {
      var name = typeof pname === "function" ? pname(item.product) : (item.product.nameAr || item.product.nameEn || title);
      var loading = slides.length === 0 ? "eager" : "lazy";
      var priority = slides.length === 0 && index === 0 ? ' fetchpriority="high"' : "";
      var fb = item.fallback ? (' onerror="this.onerror=null;this.src=\'' + esc(item.fallback) + '\'"') : '';
      return '<img src="' + esc(item.image) + '" alt="' + esc(name) + '" loading="' + loading +
        '" decoding="async" width="520" height="520"' + priority + ' draggable="false"' + fb + '>';
    }).join("");

    slides.push(
      '<button type="button" class="hero-slide" data-tone="' + esc(c.tone || "all") +
        '" data-open-catalog="' + esc(c.id) + '" aria-label="' + esc(title) + '">' +
        '<span class="hero-slide-art" aria-hidden="true">' + art + '</span>' +
        '<span class="hero-slide-copy"><span class="hero-kicker">' + (en ? "Naqa" : "نقاء") + '</span><strong>' + esc(title) + '</strong>' +
        (subtitle ? '<small>' + esc(subtitle) + '</small>' : '') +
        '<em>' + (en ? "Explore collection" : "اكتشفي المجموعة") + '</em></span>' +
      '</button>'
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

function __naqaBindHeroEnhanced(force) {
  var root = document.getElementById("heroSwipe");
  var track = document.getElementById("heroSwipeTrack");
  if (!root || !track) return;

  root.hidden = false;
  root.removeAttribute("aria-hidden");

  var slides = Array.prototype.slice.call(track.querySelectorAll(".hero-slide"));
  if (!slides.length) return;

  track.style.display = "flex";
  track.style.width = "100%";
  track.style.overflow = "hidden";
  track.style.scrollSnapType = "none";
  track.style.backfaceVisibility = "hidden";
  track.style.webkitBackfaceVisibility = "hidden";
  slides.forEach(function (s) {
    s.style.flex = "0 0 100%";
    s.style.width = "100%";
    s.style.minWidth = "100%";
    s.style.flexShrink = "0";
    s.style.backfaceVisibility = "hidden";
  });
  track.classList.add("is-auto");

  if (!force && root.__naqaHeroUiBound) {
    if (root.__naqaHeroAuto && root.__naqaHeroAuto.kick) root.__naqaHeroAuto.kick();
    return;
  }
  root.__naqaHeroUiBound = true;

  /* --- motion tuning (owner feedback: too fast / laggy / no feel) --- */
  var EASE_MS = 1100; /* slower glide so motion is visible */
  var EASE_CSS = "transform 1.1s cubic-bezier(0.4, 0.0, 0.2, 1)";
  var DWELL_MS = 2500;
  var SWIPE_PX = 48; /* intentional swipe distance */
  var FLICK_V = 0.45; /* px/ms */

  var startX = 0, dx = 0, dragging = false, pointerId = null, suppress = 0;
  var animating = false;
  var dragBasePct = 0; /* track % when finger went down */
  var lastX = 0, lastT = 0, velocity = 0; /* px/ms */

  function n() {
    slides = Array.prototype.slice.call(track.querySelectorAll(".hero-slide"));
    return slides.length || 1;
  }
  function idx() { return Number(root.dataset.naqaIdx || 0) || 0; }
  function width() { return root.clientWidth || track.clientWidth || 1; }

  function clearWillChange() {
    try { track.style.willChange = "auto"; } catch (e) {}
  }

  function stopAutoHard() {
    if (root.__naqaHeroAuto && root.__naqaHeroAuto.clear) root.__naqaHeroAuto.clear();
  }

  /** Read live transform as % of width (freeze mid-animation). */
  function readPct() {
    var w = width();
    try {
      var tr = window.getComputedStyle(track).transform;
      if (tr && tr !== "none") {
        var m = new DOMMatrixReadOnly(tr);
        return (m.m41 / w) * 100;
      }
    } catch (e) {}
    return -idx() * 100;
  }

  function applyPct(pct, withEase) {
    if (withEase) {
      animating = true;
      track.style.willChange = "transform";
      track.style.transition = EASE_CSS;
    } else {
      track.style.transition = "none";
      animating = false;
    }
    track.style.transform = "translate3d(" + pct + "%,0,0)";
  }

  function markCurrent(i) {
    slides.forEach(function (s, j) {
      if (j === i) s.setAttribute("aria-current", "true");
      else s.removeAttribute("aria-current");
    });
  }

  function setIdx(i, animate) {
    var count = n();
    if (!count) return;
    i = ((i % count) + count) % count;
    root.dataset.naqaIdx = String(i);
    markCurrent(i);
    var target = -i * 100;
    if (!animate) {
      applyPct(target, false);
      clearWillChange();
      return;
    }
    /* Same frame: transition + target — no double-rAF lag (“needs time”) */
    applyPct(target, true);
  }

  function onTransitionEnd(e) {
    if (e.target !== track) return;
    if (e.propertyName && e.propertyName.indexOf("transform") === -1) return;
    animating = false;
    clearWillChange();
    /* snap exact to avoid sub-pixel drift */
    applyPct(-idx() * 100, false);
    if (root.__naqaHeroAuto && root.__naqaHeroAuto.onSettled) {
      root.__naqaHeroAuto.onSettled();
    }
  }
  track.addEventListener("transitionend", onTransitionEnd);

  function hold(ms) {
    root.dataset.naqaHoldUntil = String(Date.now() + (ms || 2000));
    if (root.__naqaHeroAuto && root.__naqaHeroAuto.schedule) {
      root.__naqaHeroAuto.schedule();
    }
  }

  setIdx(idx(), false);

  track.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    pointerId = e.pointerId;
    dragging = true;
    startX = e.clientX;
    lastX = e.clientX;
    lastT = performance.now();
    velocity = 0;
    dx = 0;
    /* Freeze wherever the slide is right now (even mid-autoplay) */
    dragBasePct = readPct();
    applyPct(dragBasePct, false);
    animating = false;
    stopAutoHard();
    hold(5000);
    track.style.willChange = "transform";
    try { track.setPointerCapture(e.pointerId); } catch (err) {}
  }, { passive: true });

  track.addEventListener("pointermove", function (e) {
    if (!dragging || e.pointerId !== pointerId) return;
    var now = performance.now();
    var x = e.clientX;
    var dt = Math.max(1, now - lastT);
    velocity = (x - lastX) / dt; /* px per ms */
    lastX = x;
    lastT = now;
    dx = x - startX;
    var w = width();
    /* 1:1 with finger — this is the “feel” of scrolling */
    var pct = dragBasePct + (dx / w) * 100;
    /* soft edge rubber at ends */
    var count = n();
    var min = -(count - 1) * 100;
    var max = 0;
    if (pct > max) pct = max + (pct - max) * 0.25;
    if (pct < min) pct = min + (pct - min) * 0.25;
    applyPct(pct, false);
  }, { passive: true });

  function endDrag(e) {
    if (!dragging) return;
    if (e && pointerId != null && e.pointerId !== pointerId) return;
    dragging = false;
    pointerId = null;

    var w = width();
    var count = n();
    var cur = readPct();
    var currentI = idx();
    var next = currentI;

    var distOk = Math.abs(dx) > SWIPE_PX;
    var flick = Math.abs(velocity) > FLICK_V;
    /* finger left (dx<0) → next; finger right → prev (track is LTR) */
    if (distOk || flick) {
      if (dx < 0 || (flick && velocity < 0)) next = currentI + 1;
      else next = currentI - 1;
    } else {
      /* nearest slide from free position */
      next = Math.round(-cur / 100);
    }
    if (next < 0) next = 0;
    if (next > count - 1) next = count - 1;

    if (next !== currentI) suppress = Date.now() + 500;
    setIdx(next, true);
    hold(3500);
    dx = 0;
    velocity = 0;
  }
  track.addEventListener("pointerup", endDrag, { passive: true });
  track.addEventListener("pointercancel", endDrag, { passive: true });

  track.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); stopAutoHard(); setIdx(idx() + 1, true); hold(3500); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); stopAutoHard(); setIdx(idx() - 1, true); hold(3500); }
  });

  track.addEventListener("click", function (e) {
    if (Date.now() < suppress) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  /* light pause on hover — was 9s and made autoplay feel “broken” */
  track.addEventListener("mouseenter", function () { hold(2800); }, { passive: true });
  track.addEventListener("mouseleave", function () { hold(800); }, { passive: true });
  track.addEventListener("focusin", function () { hold(4000); });
  track.addEventListener("focusout", function () { hold(1000); });

  root.__naqaSetIdx = setIdx;
  root.__naqaHold = hold;

  (function installAuto() {
    var timer = null;
    var inView = true;
    var reduced = false;
    try {
      reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (e) { reduced = false; }

    function clearT() {
      if (timer != null) { clearTimeout(timer); timer = null; }
    }

    function canRun() {
      if (reduced || document.hidden || !inView || root.hidden) return false;
      if (dragging || animating) return false;
      if (Date.now() < Number(root.dataset.naqaHoldUntil || 0)) return false;
      if (n() < 2) return false;
      return true;
    }

    function step() {
      try {
        if (!canRun()) { schedule(); return; }
        var count = n();
        setIdx((idx() + 1) % count, true);
        clearT();
        /* safety if transitionend missing */
        timer = setTimeout(function () {
          animating = false;
          clearWillChange();
          schedule();
        }, EASE_MS + 160);
      } catch (e) { schedule(); }
    }

    function schedule() {
      clearT();
      if (reduced) return;
      var wait = DWELL_MS;
      var left = Number(root.dataset.naqaHoldUntil || 0) - Date.now();
      if (left > 0) wait = Math.max(left + 40, 500);
      if (animating) wait = Math.max(wait, EASE_MS + 100);
      timer = setTimeout(step, wait);
    }

    function onSettled() { schedule(); }
    function kick() { schedule(); }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) clearT();
      else schedule();
    });

    if ("IntersectionObserver" in window) {
      try {
        var io = new IntersectionObserver(function (entries) {
          var e = entries && entries[0];
          inView = !!(e && e.isIntersecting && e.intersectionRatio > 0.25);
          if (inView) schedule();
          else clearT();
        }, { threshold: [0, 0.25, 0.5] });
        io.observe(root);
      } catch (e) { inView = true; }
    }

    try {
      if (window.matchMedia) {
        var mq = window.matchMedia("(prefers-reduced-motion: reduce)");
        var onMq = function () {
          reduced = !!mq.matches;
          if (reduced) clearT();
          else schedule();
        };
        if (mq.addEventListener) mq.addEventListener("change", onMq);
        else if (mq.addListener) mq.addListener(onMq);
      }
    } catch (e) {}

    root.__naqaHeroAuto = { schedule: schedule, kick: kick, clear: clearT, onSettled: onSettled };
    setTimeout(schedule, 1600);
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
