/* Naqa hero: original product photos only.
   Autoplay ON (owner request 2026-11-29) — premium controller:
   - single timer (no competing setIntervals)
   - pause: user drag/keys, tab hidden, off-screen, reduced-motion
   - resume after idle; smooth cubic ease; reverse-feel swipe kept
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
  var hint = en ? "Swipe or wait — slides advance automatically." : "اسحبي أو انتظري — الشرائح تتقدم تلقائياً";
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
  track.style.overflow = "visible";
  track.style.scrollSnapType = "none";
  slides.forEach(function (s) {
    s.style.flex = "0 0 100%";
    s.style.width = "100%";
    s.style.minWidth = "100%";
  });
  track.classList.add("is-auto");
  track.classList.remove("is-rev");

  /* Layout always; interaction handlers only once */
  if (!force && root.__naqaHeroUiBound) {
    if (root.__naqaHeroAuto && root.__naqaHeroAuto.kick) root.__naqaHeroAuto.kick();
    return;
  }
  root.__naqaHeroUiBound = true;

  var startX = 0, dx = 0, dragging = false, pointerId = null, suppress = 0;

  function n() { return slides.length || 1; }
  function idx() { return Number(root.dataset.naqaIdx || 0) || 0; }

  function setIdx(i, animate) {
    slides = Array.prototype.slice.call(track.querySelectorAll(".hero-slide"));
    if (!slides.length) return;
    i = ((i % n()) + n()) % n();
    root.dataset.naqaIdx = String(i);
    track.classList.add("is-paused");
    track.style.transition = animate
      ? "transform .55s cubic-bezier(.22,.61,.36,1)"
      : "none";
    track.style.transform = "translate3d(" + (-i * 100) + "%,0,0)";
    slides.forEach(function (s, j) {
      if (j === i) s.setAttribute("aria-current", "true");
      else s.removeAttribute("aria-current");
    });
  }

  function hold(ms) {
    root.dataset.naqaHoldUntil = String(Date.now() + (ms || 2200));
    track.classList.add("is-paused");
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
    hold(6500);
    track.style.transition = "none";
    try { track.setPointerCapture(e.pointerId); } catch (err) {}
  }, { passive: true });

  track.addEventListener("pointermove", function (e) {
    if (!dragging || e.pointerId !== pointerId) return;
    dx = e.clientX - startX;
    if (Math.abs(dx) < 3) return;
    var w = root.clientWidth || 1;
    track.style.transform = "translate3d(" + ((-idx() * 100) + (dx / w) * 100) + "%,0,0)";
  }, { passive: true });

  function endDrag(e) {
    if (!dragging) return;
    if (e && pointerId != null && e.pointerId !== pointerId) return;
    dragging = false;
    pointerId = null;
    if (Math.abs(dx) > 34) {
      suppress = Date.now() + 400;
      setIdx(idx() + (dx < 0 ? 1 : -1), true);
    } else {
      setIdx(idx(), true);
    }
    hold(4200);
    dx = 0;
  }
  track.addEventListener("pointerup", endDrag, { passive: true });
  track.addEventListener("pointercancel", endDrag, { passive: true });

  track.addEventListener("keydown", function (e) {
    if (e.key === "ArrowRight") { e.preventDefault(); setIdx(idx() + 1, true); hold(4200); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); setIdx(idx() - 1, true); hold(4200); }
  });

  track.addEventListener("click", function (e) {
    if (Date.now() < suppress) { e.preventDefault(); e.stopPropagation(); }
  }, true);

  track.addEventListener("mouseenter", function () { hold(9000); }, { passive: true });
  track.addEventListener("mouseleave", function () { hold(1200); }, { passive: true });
  track.addEventListener("focusin", function () { hold(9000); });
  track.addEventListener("focusout", function () { hold(1600); });

  root.__naqaSetIdx = setIdx;
  root.__naqaHold = hold;

  /* ---- Premium autoplay controller (one per page) ---- */
  (function installAuto() {
    var INTERVAL_MS = 3800;
    var EASE_MS = 550;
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
      if (dragging) return false;
      var holdUntil = Number(root.dataset.naqaHoldUntil || 0);
      if (Date.now() < holdUntil) return false;
      var list = track.querySelectorAll(".hero-slide");
      if (list.length < 2) return false;
      return true;
    }

    function step() {
      try {
        if (!canRun()) {
          schedule();
          return;
        }
        var list = track.querySelectorAll(".hero-slide");
        var count = list.length;
        if (count < 2) return;
        var i = Number(root.dataset.naqaIdx || 0) || 0;
        /* forward for a stronger “showcase” feel (RTL copy still fine; track is LTR) */
        i = (i + 1) % count;
        if (typeof root.__naqaSetIdx === "function") root.__naqaSetIdx(i, true);
        else setIdx(i, true);
      } catch (e) {}
      schedule();
    }

    function schedule() {
      clearT();
      if (reduced) return;
      var wait = INTERVAL_MS;
      var holdUntil = Number(root.dataset.naqaHoldUntil || 0);
      var left = holdUntil - Date.now();
      if (left > 0) wait = Math.max(left + 80, 900);
      timer = setTimeout(step, wait);
    }

    function kick() {
      schedule();
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) clearT();
      else schedule();
    });

    if ("IntersectionObserver" in window) {
      try {
        var io = new IntersectionObserver(function (entries) {
          var e = entries && entries[0];
          inView = !!(e && e.isIntersecting && e.intersectionRatio > 0.35);
          if (inView) schedule();
          else clearT();
        }, { threshold: [0, 0.35, 0.6] });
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

    root.__naqaHeroAuto = { schedule: schedule, kick: kick, clear: clearT };
    /* gentle first advance after paint */
    setTimeout(schedule, 2200);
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
