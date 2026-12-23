/* Day / night / auto theme (Muscat-friendly hours) */
(function (w) {
  "use strict";
  var KEY = "naqa_theme"; // auto | day | night
  var mode = "auto";

  function hourMuscat() {
    try {
      var parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Asia/Muscat", hour: "numeric", hour12: false
      }).formatToParts(new Date());
      var h = parts.find(function (p) { return p.type === "hour"; });
      return h ? parseInt(h.value, 10) : new Date().getHours();
    } catch (e) {
      return new Date().getHours();
    }
  }

  function resolve(m) {
    if (m === "day" || m === "night") return m;
    // auto: day 6:00–17:59, night otherwise (Oman)
    var h = hourMuscat();
    return (h >= 6 && h < 18) ? "day" : "night";
  }

  function themeIsEn() {
    // Theme IIFE boots BEFORE let lang / const T in store.min.js — never touch them (TDZ crash).
    var isEn = false;
    try { isEn = (localStorage.getItem("naqa_lang") === "en"); } catch (e) {}
    try {
      if (!isEn && document.documentElement && document.documentElement.lang === "en") isEn = true;
    } catch (e2) {}
    return isEn;
  }
  function themeModeLabel(mode, isEn) {
    var en = mode === "night" ? "Night" : (mode === "day" ? "Day" : "Auto");
    var ar = mode === "night" ? "مسائي" : (mode === "day" ? "صباحي" : "تلقائي");
    return isEn ? en : ar;
  }
  function themeIcon(resolved) {
    return resolved === "night"
      ? '<svg class="naqa-ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>'
      : '<svg class="naqa-ico" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>';
  }
  function themePaintBtn(mode, resolved) {
    var btn = document.getElementById("themeBtn");
    if (!btn) return;
    var isEn = themeIsEn();
    var label = themeModeLabel(mode, isEn);
    btn.innerHTML = themeIcon(resolved);
    btn.setAttribute("aria-label", isEn
      ? ("Theme: " + label + " (tap to cycle day / night / auto)")
      : ("الثيم: " + label + " (اضغطي: صباحي / مسائي / تلقائي)"));
    btn.title = label;
  }
  function apply(m) {
    mode = m || mode;
    var resolved = resolve(mode);
    var root = document.documentElement;
    root.setAttribute("data-theme", resolved);
    root.setAttribute("data-theme-mode", mode);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", resolved === "night" ? "#1a1412" : "#8d3048");
    themePaintBtn(mode, resolved);
  }

  function load() {
    try {
      var s = localStorage.getItem(KEY);
      if (s === "day" || s === "night" || s === "auto") mode = s;
      else mode = "auto";
    } catch (e) { mode = "auto"; }
    apply(mode);
  }

  function cycle() {
    // auto → day → night → auto
    mode = mode === "auto" ? "day" : (mode === "day" ? "night" : "auto");
    try { localStorage.setItem(KEY, mode); } catch (e) {}
    apply(mode);
  }

  function bind() {
    var btn = document.getElementById("themeBtn");
    if (btn && !btn.__naqaTheme) {
      btn.__naqaTheme = true;
      btn.addEventListener("click", function (e) {
        e.preventDefault();
        cycle();
      });
    }
  }

  w.naqaTheme = { load: load, apply: apply, cycle: cycle, bind: bind, getMode: function () { return mode; }, resolve: resolve };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { load(); bind(); });
  } else {
    load(); bind();
  }
  // re-apply auto when hour might flip (every 15 min)
  setInterval(function () {
    if (mode === "auto") apply("auto");
  }, 15 * 60 * 1000);
})(window);
