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
  var hint = en ? "Swipe or wait — slides glide automatically." : "اسحبي أو انتظري — الشرائح تتحرك بسلاسة";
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

  /* Layout once — avoid reflow every auto tick */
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
    s.style.backfaceVisibility = "hidden";
    s.style.webkitBackfaceVisibility = "hidden";
  });
  track.classList.add("is-auto");

  if (!force && root.__naqaHeroUiBound) {
    if (root.__naqaHeroAuto && root.__naqaHeroAuto.kick) root.__naqaHeroAuto.kick();
    return;
  }
  root.__naqaHeroUiBound = true;

  var startX = 0, dx = 0, dragging = false, pointerId = null, suppress = 0;
  var animating = false;
  var EASE_MS = 720; /* longer = less “snap / break” feel */
  /* Material-ish smooth decelerate — no overshoot that feels like a glitch */
  var EASE_CSS = "transform " + (EASE_MS / 1000).toFixed(2) + "s cubic-bezier(0.33, 0.0, 0.2, 1)";

  function n() {
    slides = Array.prototype.slice.call(track.querySelectorAll(".hero-slide"));
    return slides.length || 1;
  }
  function idx() { return Number(root.dataset.naqaIdx || 0) || 0; }

  function clearWillChange() {
    try { track.style.willChange = "auto"; } catch (e) {}
  }

  function setIdx(i, animate) {
    var count = n();
    if (!count) return;
    i = ((i % count) + count) % count;
    var prev = idx();
    root.dataset.naqaIdx = String(i);

    function paint() {
      if (animate && prev !== i) {
        animating = true;
        track.style.willChange = "transform";
        track.style.transition = EASE_CSS;
      } else {
        track.style.transition = "none";
        animating = false;
      }
      track.style.transform = "translate3d(" + (-i * 100) + "%,0,0)";
      slides.forEach(function (s, j) {
        if (j === i) s.setAttribute("aria-current", "true");
        else s.removeAttribute("aria-current");
      });
    }

    /* Double rAF: apply transition after browser commits “none” when needed */
    if (!animate) {
      track.style.transition = "none";
      paint();
      clearWillChange();
      return;
    }

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        paint();
      });
    });
  }

  function onTransitionEnd(e) {
    if (e.target !== track) return;
    if (e.propertyName && e.propertyName.indexOf("transform") === -1) return;
    animating = false;
    clearWillChange();
    if (root.__naqaHeroAuto && root.__naqaHeroAuto.onSettled) {
      root.__naqaHeroAuto.onSettled();
    }
  }
  track.addEventListener("transitionend", onTransitionEnd);

  function hold(ms) {
    root.dataset.naqaHoldUntil = String(Date.now() + (ms || 2200));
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
    dx = 0;
    animating = false;
    hold(6500);
    track.style.transition = "none";
    track.style.willChange = "transform";
    try { track.setPointerCapture(e.pointerId); } catch (err) {}
  }, { passive: true });

  track.addEventListener("pointermove", function (e) {
    if (!dragging || e.pointerId !== pointerId) return;
    dx = e.clientX - startX;
    if (Math.abs(dx) < 2) return;
    var w = root.clientWidth || 1;
    track.style.transform = "translate3d(" + ((-idx() * 100) + (dx / w) * 100) + "%,0,0)";
  }, { passive: true });

  function endDrag(e) {
    if (!dragging) return;
    if (e && pointerId != null && e.pointerId !== pointerId) return;
    dragging = false;
    pointerId = null;
    if (Math.abs(dx) > 34) {
      suppress = Date.now() + 450;
      setIdx(idx() + (dx < 0 ? 1 : -1), true);
    } else {
      setIdx(idx(), true);
    }
    hold(4000);
    dx = 0;
  }
  track.addEventListener("pointerup", endDrag, { passive: true });
  track.addEventListener("pointercancel", endDrag, { passive: true });

  track.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); setIdx(idx() + 1, true); hold(4000); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); setIdx(idx() - 1, true); hold(4000); }
  });

  track.addEventListener("click", function (e) {
    if (Date.now() < suppress) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  track.addEventListener("mouseenter", function () { hold(9000); }, { passive: true });
  track.addEventListener("mouseleave", function () { hold(1000); }, { passive: true });
  track.addEventListener("focusin", function () { hold(9000); });
  track.addEventListener("focusout", function () { hold(1400); });

  root.__naqaSetIdx = setIdx;
  root.__naqaHold = hold;

  (function installAuto() {
    var DWELL_MS = 2500; /* requested 2.5s rest on each slide after glide */
    var timer = null;
    var inView = true;
    var reduced = false;
    try {
      reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    } catch (e) { reduced = false; }

    function clearT() {
      if (timer != null) {
        clearTimeout(timer);
        timer = null;
      }
    }

    function canRun() {
      if (reduced) return false;
      if (document.hidden) return false;
      if (!inView) return false;
      if (root.hidden) return false;
      if (dragging || animating) return false;
      var holdUntil = Number(root.dataset.naqaHoldUntil || 0);
      if (Date.now() < holdUntil) return false;
      if (n() < 2) return false;
      return true;
    }

    function step() {
      try {
        if (!canRun()) {
          schedule();
          return;
        }
        var count = n();
        var i = (idx() + 1) % count;
        /* setIdx starts glide; next dwell waits for transitionend via onSettled */
        setIdx(i, true);
        /* safety: if transitionend missed, free lock + reschedule */
        clearT();
        timer = setTimeout(function () {
          animating = false;
          clearWillChange();
          schedule();
        }, EASE_MS + 120);
      } catch (e) {
        schedule();
      }
    }

    function schedule() {
      clearT();
      if (reduced) return;
      var wait = DWELL_MS;
      var holdUntil = Number(root.dataset.naqaHoldUntil || 0);
      var left = holdUntil - Date.now();
      if (left > 0) wait = Math.max(left + 40, 600);
      if (animating) wait = Math.max(wait, EASE_MS + 80);
      timer = setTimeout(step, wait);
    }

    function onSettled() {
      /* after smooth glide finishes → start 2.5s dwell */
      schedule();
    }

    function kick() { schedule(); }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) clearT();
      else schedule();
    });

    if ("IntersectionObserver" in window) {
      try {
        var io = new IntersectionObserver(function (entries) {
          var e = entries && entries[0];
          inView = !!(e && e.isIntersecting && e.intersectionRatio > 0.3);
          if (inView) schedule();
          else clearT();
        }, { threshold: [0, 0.3, 0.6] });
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
    setTimeout(schedule, 1800);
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
