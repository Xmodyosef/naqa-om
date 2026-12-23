/* Naqa scroll lock — stops background/body scroll under modals (iOS scroll bleed) */
(function (w) {
  "use strict";
  var depth = 0;
  var y = 0;
  var touchGuard = null;

  function scrollPanelId(id) {
    return id === "brandsPanel" || id === "catsPanel" || id === "sectionsPanel" ||
      id === "brandsPanelGrid" || id === "catsPanelGrid" || id === "sectionsPanelGrid" ||
      id === "brandsPanelBody" || id === "catsPanelBody";
  }
  function scrollPanelClass(node) {
    if (!node.classList) return false;
    return node.classList.contains("brands-panel") ||
      node.classList.contains("brands-panel-body") ||
      node.classList.contains("cats-panel") ||
      node.classList.contains("sections-panel") ||
      node.classList.contains("modal-card") ||
      node.classList.contains("drawer-body") ||
      node.classList.contains("sheet-card") ||
      node.classList.contains("carousel-track") ||
      node.classList.contains("hero-swipe-track") ||
      node.classList.contains("campaign-products");
  }
  function scrollOverflows(node) {
    var st = w.getComputedStyle(node);
    var oy = st.overflowY;
    return (oy === "auto" || oy === "scroll" || oy === "overlay") && node.scrollHeight > node.clientHeight + 1;
  }
  function scrollInnerId(id) {
    return id === "sheetCard" || id === "cartBody" || id === "quizBody";
  }
  function isScrollableTarget(el) {
    var node = el;
    while (node && node !== document.body && node !== document.documentElement) {
      if (node.nodeType === 1) {
        if (scrollPanelId(node.id)) return true;
        if (scrollPanelClass(node)) return true;
        if (scrollOverflows(node)) return true;
        if (scrollInnerId(node.id)) return true;
      }
      node = node.parentNode;
    }
    return false;
  }
  function onTouchMove(e) {
    if (!depth) return;
    if (e.touches && e.touches.length > 1) return;
    if (isScrollableTarget(e.target)) return;
    e.preventDefault();
  }

  function lock() {
    if (depth === 0) {
      y = w.scrollY || document.documentElement.scrollTop || 0;
      document.documentElement.classList.add("naqa-scroll-lock");
      document.body.classList.add("naqa-scroll-lock");
      document.body.style.position = "fixed";
      document.body.style.top = -y + "px";
      document.body.style.left = "0";
      document.body.style.right = "0";
      document.body.style.width = "100%";
      document.body.style.overflow = "hidden";
      document.documentElement.style.overflow = "hidden";
      if (!touchGuard) {
        touchGuard = onTouchMove;
        document.addEventListener("touchmove", touchGuard, { passive: false });
      }
    }
    depth++;
  }

  function unlock() {
    if (depth === 0) return;
    depth--;
    if (depth === 0) {
      document.documentElement.classList.remove("naqa-scroll-lock");
      document.body.classList.remove("naqa-scroll-lock");
      document.body.style.position = "";
      document.body.style.top = "";
      document.body.style.left = "";
      document.body.style.right = "";
      document.body.style.width = "";
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
      if (touchGuard) {
        document.removeEventListener("touchmove", touchGuard);
        touchGuard = null;
      }
      w.scrollTo(0, y);
    }
  }

  function forceUnlock() {
    depth = 1;
    unlock();
    depth = 0;
  }

  w.naqaScrollLock = { lock: lock, unlock: unlock, forceUnlock: forceUnlock, depth: function () { return depth; } };
})(window);
