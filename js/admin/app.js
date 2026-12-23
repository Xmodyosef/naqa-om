(function (w) {
  var A = w.NaqaAdmin;
  var TABS = ["home", "orders", "products", "reviews", "customers", "finance", "settings"];

  function paintSectionClearError(tab) {
    var el = document.getElementById(tab + "Tab");
    if (el) {
      var old = el.querySelector(".section-error");
      if (old) try { old.remove(); } catch (e0) {}
    }
    return el;
  }

  function paintSectionFallbackFn(tab) {
    if (tab === "products") return A.paintList;
    if (tab === "home") return A.paintDashboard;
    if (tab === "orders") return A.paintOrders;
    if (tab === "customers") return A.paintCustomers;
    if (tab === "finance") return A.paintFinance;
    if (tab === "settings") return A.paintSettings;
    if (tab === "reviews") return A.paintReviews;
    return null;
  }

  function paintSectionFallback(tab) {
    try {
      var fn = paintSectionFallbackFn(tab);
      if (!fn) return;
      if (tab === "products") fn("");
      else fn();
    } catch (err0) {
      try { console.error("naqa section fallback", tab, err0); } catch (e1) {}
    }
  }

  function paintSectionError(el, tab, err) {
    try { console.error("naqa section", tab, err); } catch (e) {}
    if (!el) return;
    var note = el.querySelector(".section-error");
    if (!note) {
      note = document.createElement("p");
      note.className = "note section-error";
      el.insertBefore(note, el.firstChild);
    }
    note.textContent = (A.lang === "en")
      ? "This section has an error. The other buttons still work."
      : "هذا القسم فيه خطأ. باقي الأزرار تشتغل.";
  }

  A.paintSection = function (tab) {
    var jobs = A._paints || {};
    var fn = jobs[tab];
    var el = paintSectionClearError(tab);
    if (!fn) {
      /* modules not loaded yet — try direct paints if present */
      paintSectionFallback(tab);
      return;
    }
    try { fn(); }
    catch (err) {
      paintSectionError(el, tab, err);
    }
  };


  A.ORDER_SUBS = ["new", "prep", "ship", "delivered", "cancel"];
  function bootAppState() {
    A.currentTab = A.currentTab || "home";
    A.customerQuery = A.customerQuery || "";
    A.financeOpenArea = A.financeOpenArea || "";
    A.financeOpenProd = A.financeOpenProd || "";
    A.reviewQuery = A.reviewQuery || "";
    A.currentSub = A.currentSub || "";
    A.productView = A.productView || "all";
    A.productPage = A.productPage || 1;
  }
  bootAppState();

  A.defaultSub = function (tab) {
    if (tab === "orders") return "all";
    if (tab === "products") return "all";
    if (tab === "settings") return "general";
    if (tab === "home") return "";
    return "all";
  };

  /* Nav mode: pills-top — parents #sideNav, children #childNav */

  /* Child counts — Zid status tabs + Shopify index views: number on each filter, not a new layout. */
  A.updateOrdersBadge = function () {
    var counts = { all: 0, new: 0, prep: 0, ship: 0, delivered: 0, cancel: 0 };
    (A.orders || []).forEach(function (o) {
      var st = "new";
      try { st = A.normalizeStatus(o.status); } catch (e) { st = o && o.status || "new"; }
      if (!Object.prototype.hasOwnProperty.call(counts, st)) st = "new";
      counts[st] += 1;
      counts.all += 1;
    });
    document.querySelectorAll('#childNav [data-for="orders"] .sub-count').forEach(function (el) {
      var k = el.getAttribute("data-for-sub") || "";
      el.textContent = String(counts[k] || 0);
    });
    var badge = document.getElementById("ordersBadge");
    if (badge) {
      /* Design lock: the parent badge counts new orders only. */
      var nNew = counts.new || 0;
      badge.textContent = String(nNew);
      badge.hidden = nNew <= 0;
      badge.title = (A.lang === "en" ? "New orders" : "الطلبات الجديدة") + ": " + nNew
        + " · " + (A.lang === "en" ? "All orders" : "كل الطلبات") + ": " + (counts.all || 0);
    }
    var shown = 0, hid = 0, allp = 0, stockAlert = 0;
    (A.products || []).forEach(function (p) {
      allp += 1;
      var m = p;
      try { if (A.merged) m = A.merged(p); } catch (e2) {}
      if (m && m.hidden) hid += 1;
      else shown += 1;
      if (m && m.stock !== "" && m.stock != null) {
        var sn = Number(m.stock);
        /* catalog default is 3 — «منخفض» = 0..2 only (not every product) */
        if (sn >= 0 && sn <= 2) stockAlert += 1;
      }
    });
    var pc = { all: allp, shown: shown, hidden: hid, stock: stockAlert };
    document.querySelectorAll('#childNav [data-for="products"] .sub-count').forEach(function (el) {
      var k = el.getAttribute("data-for-sub") || "";
      el.textContent = String(pc[k] || 0);
    });
  };

  A.refreshChildNav = function () {
    try { if (A.syncSearchPlaceholder) A.syncSearchPlaceholder(); } catch (eSp) {}
    var tab = A.currentTab || "home";
    var active = "all";
    if (tab === "orders") active = A.orderFilter || A.currentSub || "all";
    else if (tab === "products") active = A.productView || A.currentSub || "all";
    document.querySelectorAll("#childNav .side-sub, #sideNav .side-sub").forEach(function (b) {
      var bt = b.getAttribute("data-tab") || "";
      var bs = b.getAttribute("data-sub") || "";
      var on = bt === tab && bs === active;
      b.classList.toggle("on", on);
      b.setAttribute("aria-pressed", on ? "true" : "false");
      if (on) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
    if (A.updateOrdersBadge) A.updateOrdersBadge();
  };

  function syncDockMains(dockTab) {
    document.querySelectorAll("#sideNav .side-main").forEach(function (b) {
      var bt = b.getAttribute("data-tab");
      var on = bt === dockTab;
      b.classList.toggle("on", on);
      if (on) b.setAttribute("aria-current", "page");
      else b.removeAttribute("aria-current");
    });
  }
  function syncChildNav(tab) {
    var childNav = document.getElementById("childNav");
    var hasKids = (tab === "orders" || tab === "products");
    if (!childNav) return;
    childNav.hidden = !hasKids;
    if (hasKids) childNav.removeAttribute("hidden");
    childNav.classList.toggle("show", hasKids);
    childNav.querySelectorAll(".child-set").forEach(function (set) {
      var forTab = set.getAttribute("data-for") || "";
      var open = forTab === tab;
      set.hidden = !open;
      if (open) set.removeAttribute("hidden");
      set.classList.toggle("show", open);
    });
  }
  function syncExcelWrap(tab) {
    var excel = document.getElementById("excelWrap");
    if (!excel) return;
    excel.hidden = !(tab === "products" || tab === "reviews" || tab === "customers");
    var imp = document.getElementById("excelImportBtn");
    if (imp) imp.hidden = (tab === "reviews" || tab === "customers");
    if (tab !== "products" && tab !== "reviews" && tab !== "customers") {
      var em = document.getElementById("excelMenu");
      var eb = document.getElementById("excelMenuBtn");
      if (em) em.hidden = true;
      if (eb) eb.setAttribute("aria-expanded", "false");
    }
  }
  function syncSearchChrome(tab) {
    var show = (tab === "products" || tab === "orders" || tab === "reviews" || tab === "customers");
    var top = document.getElementById("topBar");
    if (top) top.hidden = !show;
    var add = document.getElementById("addProductBtn");
    if (add) add.hidden = tab !== "products";
    var search = document.getElementById("ordersSearchWrap");
    if (search) search.hidden = !show;
    var ot = document.getElementById("ordersTopTools");
    if (ot) ot.hidden = !show;
    var otSlot = document.getElementById("ordersTools");
    if (otSlot) otSlot.hidden = tab !== "orders";
  }
  A.syncNav = function () {
    try { document.body.classList.add("naqa-nav-pills"); document.body.classList.add("naqa-nav-dock"); } catch (e) {}
    var tab = A.currentTab || "home";
    var dockTab = tab;
    if (tab === "customers" || tab === "reviews" || tab === "finance") dockTab = "settings";
    syncDockMains(dockTab);
    /* Children: separate row — show set for orders/products only */
    syncChildNav(tab);
    if (A.refreshChildNav) A.refreshChildNav();
    if (A.updateOrdersBadge) A.updateOrdersBadge();
    syncExcelWrap(tab);
    syncSearchChrome(tab);
  };

  A.sectionHash = function () {
    var tab = A.currentTab || "home";
    if (tab === "orders") return "#/orders/" + (A.currentSub || "all");
    if (tab === "products") {
      if (A.editingId != null) return "#/products/edit/" + A.editingId;
      return "#/products/" + (A.productView || "all") + "/" + (A.productPage || 1);
    }
    if (tab === "home") return "#/home";
    return "#/" + tab + "/" + (A.currentSub || A.defaultSub(tab));
  };

  A.setTab = function (tab, opts) {
    opts = opts || {};
    A.go(tab, opts.sub || A.currentSub || A.defaultSub(tab), opts);
  };

  function goNormalizeSub(tab, sub, opts) {
    if (tab === "orders") {
      if (sub !== "all" && A.ORDER_SUBS.indexOf(sub) < 0) sub = "all";
      A.orderFilter = sub;
    } else if (tab === "products") {
      if (sub !== "all" && sub !== "shown" && sub !== "hidden" && sub !== "stock") sub = "all";
      if (A.productView !== sub && !opts.keepPage) A.productPage = opts.page || 1;
      A.productView = sub;
      if (opts.page) A.productPage = opts.page;
    } else if (tab === "home") {
      sub = "";
    } else if (!sub) {
      sub = A.defaultSub(tab);
    }
    return sub;
  }

  function goClearEditIfLeaving(tab) {
    if (A.editingId != null && tab !== "products") {
      A._editNavPushed = false;
      A.editingId = null;
      A._editImgs = [];
      var ev = document.getElementById("editView");
      var lv = document.getElementById("listView");
      if (ev) { ev.hidden = true; ev.innerHTML = ""; }
      if (lv) lv.hidden = false;
      document.body.classList.remove("naqa-editing");
      if (window.naqaScrollLock) try { naqaScrollLock.unlock(); } catch (e) {}
    }
  }

  function goShowTab(tab) {
    TABS.forEach(function (name) {
      var el = document.getElementById(name + "Tab");
      if (el) el.hidden = name !== tab;
    });
  }

  function goWriteHash(tab, sub, opts) {
    if (opts.fromPop) return;
    var hash = A.sectionHash();
    try {
      if (opts.push && location.hash !== hash) history.pushState({ naqa: "sec", tab: tab, sub: sub, page: A.productPage }, "", hash);
      else history.replaceState({ naqa: "sec", tab: tab, sub: sub, page: A.productPage }, "", hash);
    } catch (e) {}
  }

  A.go = function (tab, sub, opts) {
    opts = opts || {};
    if (TABS.indexOf(tab) < 0) return;
    sub = goNormalizeSub(tab, sub, opts);
    goClearEditIfLeaving(tab);
    A.currentTab = tab;
    A.currentSub = sub;
    A.syncNav();
    goShowTab(tab);
    A.paintSection(tab);
    goWriteHash(tab, sub, opts);
  };

  function applyRouteEdit(id) {
    A.currentTab = "products";
    A.syncNav();
    TABS.forEach(function (name) {
      var el = document.getElementById(name + "Tab");
      if (el) el.hidden = name !== "products";
    });
    if (A.openEdit) A.openEdit(isNaN(+id) ? id : +id, { fromPop: true });
  }
  function applyRouteParts(raw) {
    var parts = raw.split("/").filter(Boolean);
    var tab = parts[0] || "home";
    if (TABS.indexOf(tab) < 0) tab = "home";
    var sub = parts[1] || A.defaultSub(tab);
    var page = 1;
    if (tab === "products") {
      if (sub !== "all" && sub !== "shown" && sub !== "hidden" && sub !== "stock") sub = "all";
      page = parseInt(parts[2], 10) || 1;
    }
    A.go(tab, sub, { fromPop: true, page: page, keepPage: true });
  }
  A.applyRoute = function (raw) {
    raw = String(raw || (location.hash || "").replace(/^#\/?/, "") || "");
    var editMatch = raw.match(/^products\/edit\/([^/]+)/);
    if (editMatch) {
      applyRouteEdit(editMatch[1]);
      return;
    }
    applyRouteParts(raw);
  };

  function adminSessionOk() {
    /* Accept gate-validated fbUser even if isAuthed races */
    var ok = false;
    try { ok = !!(A.fbUser && A.fbUser.uid); } catch (e) {}
    try { if (!ok && A.isAuthed) ok = !!A.isAuthed(); } catch (e) {}
    if (!ok) {
      try {
        if (window.firebase && firebase.auth && firebase.auth().currentUser) ok = true;
      } catch (e) {}
    }
    return ok;
  }
  function adminRevealShell() {
    try {
      document.body.classList.remove("naqa-locked");
      document.body.classList.add("naqa-open");
    } catch (e) {}
    var pin = document.getElementById("pin");
    if (pin) pin.hidden = true;
    var tools = document.getElementById("tools");
    if (tools) tools.hidden = false;
    var tabs = document.getElementById("tabs");
    if (tabs) tabs.hidden = false;
    try {
      document.body.classList.remove("naqa-locked", "naqa-auth-pending");
      document.body.classList.add("naqa-open");
    } catch (e) {}
  }
  function adminWireWa() {
    var wa = document.getElementById("waOrders");
    if (!wa) return;
    var n = A.storeWaNumber ? A.storeWaNumber() : "";
    if (n) wa.href = "https://wa.me/" + n;
  }
  function adminPullOrders() {
    try { if (A.pullOrdersCloud) A.pullOrdersCloud().then(function (ok) { if (ok && A.paintOrders && A.currentTab === "orders") A.paintOrders(); if (A.updateOrdersBadge) A.updateOrdersBadge(); }); } catch (e) {}
  }
  function adminAfterData() {
    try {
      if (A.currentTab === "products" && A.paintList) A.paintList("");
      if (A.currentTab === "home" && A.paintDashboard) A.paintDashboard();
    } catch (e) {}
  }
  function adminDropDemo() {
    /* Drop any demo fixtures that were merged into local storage historically */
    try {
      if (A.orders && A.orders.length) {
        var before = A.orders.length;
        A.orders = A.orders.filter(function (o) { return !(o && (o.source === "demo" || o.demo === true)); });
        if (A.orders.length !== before && A.saveOrders) A.saveOrders();
        if (A.updateOrdersBadge) A.updateOrdersBadge();
      }
    } catch (e) {}
  }
  A.openAdmin = function () {
    if (!adminSessionOk()) return;
    A.touchSession();
    adminRevealShell();
    adminWireWa();
    /* Route/UI first so the shell feels instant */
    try { A.applyRoute((location.hash || "").replace(/^#\/?/, "")); } catch (e) {}
    /* Cloud + orders in background (do not block first paint) */
    adminPullOrders();
    if (A.loadOverridesCloud) {
      A.loadOverridesCloud().then(adminAfterData).catch(adminAfterData);
    }
    if (A.loadRemoteOrders) {
      setTimeout(function () {
        try { A.loadRemoteOrders(); } catch (e) {}
      }, 0);
    }
    adminDropDemo();
  };


  A.syncSearchPlaceholder = function () {
    var input = document.getElementById("globalSearch");
    if (!input) return;
    var tab = A.currentTab || "home";
    var en = A.lang === "en";
    function label(key, arText, enText) {
      var v = "";
      try { v = A.t ? A.t(key) : ""; } catch (e) { v = ""; }
      /* avoid showing raw keys like c_phoneSearch */
      if (!v || v === key || /^[a-z][a-z0-9_]*$/i.test(String(v))) v = en ? enText : arText;
      return v;
    }
    if (tab === "products") {
      var ph = label("p_search", "اسم أو SKU أو ماركة…", "Name, SKU, brand…");
      input.placeholder = ph;
      input.setAttribute("aria-label", ph);
      input.setAttribute("data-i18n-placeholder", "p_search");
      if (document.activeElement !== input) input.value = A.productQuery || "";
    } else if (tab === "reviews") {
      var ph3 = label("r_phoneSearch", "البحث برقم الجوال", "Search by mobile number");
      input.placeholder = ph3;
      input.setAttribute("aria-label", ph3);
      input.setAttribute("data-i18n-placeholder", "r_phoneSearch");
      if (document.activeElement !== input) input.value = A.reviewQuery || "";
    } else if (tab === "customers") {
      var ph4 = label("c_phoneSearch", "البحث برقم الجوال", "Search by mobile number");
      input.placeholder = ph4;
      input.setAttribute("aria-label", ph4);
      input.setAttribute("data-i18n-placeholder", "c_phoneSearch");
      if (document.activeElement !== input) input.value = A.customerQuery || "";
    } else if (tab === "orders") {
      var ph2 = label("o_search", "رقم أو اسم أو جوال", "Order, name, phone");
      input.placeholder = ph2;
      input.setAttribute("aria-label", ph2);
      input.setAttribute("data-i18n-placeholder", "o_search");
      if (document.activeElement !== input) input.value = A.orderQuery || "";
    }
  };

  /* PIN login removed — Firebase only */

  A.addProduct = function () {
    A.go("products", A.productView || "all", { push: true });
    if (A.openNewProduct) A.openNewProduct();
    else {
      var list = document.getElementById("listView") || document.getElementById("productsTab");
      if (list) {
        try { list.scrollIntoView({ block: "nearest" }); } catch (e) {}
      }
    }
  };

  A.runGlobalSearch = function () {
    var input = document.getElementById("globalSearch");
    var q = input ? input.value.trim() : "";
    var tab = A.currentTab || "home";
    if (tab === "products") {
      A.productQuery = q;
      A.productPage = 1;
      A.go("products", A.productView || "all", { push: true, keepPage: false, page: 1 });
      if (A.paintList) A.paintList(q);
      return;
    }
    if (tab === "reviews") {
      A.reviewQuery = q;
      if (A.paintReviews) A.paintReviews();
      return;
    }
    if (tab === "customers") {
      A.customerQuery = q;
      if (A.paintCustomers) A.paintCustomers();
      return;
    }
    A.orderQuery = q;
    A.go("orders", A.orderFilter || A.currentSub || "all", { push: true });
    if (A.paintOrders) A.paintOrders();
  };

  function adminBindGlobalSearch() {
    var gBtn = document.getElementById("globalSearchBtn");
    var gInput = document.getElementById("globalSearch");
    if (gBtn) gBtn.addEventListener("click", function () { A.runGlobalSearch(); });
    if (!gInput) return;
    gInput.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); A.runGlobalSearch(); }
    });
    var __prodSearchT = 0;
    gInput.addEventListener("input", function () {
      var tabNow = A.currentTab || "";
      if (tabNow !== "products" && tabNow !== "reviews" && tabNow !== "customers") return;
      clearTimeout(__prodSearchT);
      __prodSearchT = setTimeout(function () {
        if (tabNow === "reviews") {
          A.reviewQuery = gInput.value.trim();
          if (A.paintReviews) A.paintReviews();
          return;
        }
        if (tabNow === "customers") {
          A.customerQuery = gInput.value.trim();
          if (A.paintCustomers) A.paintCustomers();
          return;
        }
        A.productQuery = gInput.value.trim();
        A.productPage = 1;
        if (A.paintList) A.paintList(A.productQuery);
      }, 220);
    });
  }

  function adminBindChildNav() {
    /* Child pills clicks */
    var childNav = document.getElementById("childNav");
    if (!(childNav && childNav.getAttribute("data-sub-bound") !== "1")) return;
    childNav.setAttribute("data-sub-bound", "1");
    childNav.addEventListener("click", function (e) {
      var subBtn = e.target.closest(".side-sub");
      if (!subBtn || !childNav.contains(subBtn)) return;
      e.preventDefault();
      e.stopPropagation();
      var tab = subBtn.getAttribute("data-tab") || A.currentTab;
      var sub = subBtn.getAttribute("data-sub") || A.defaultSub(tab);
      if (tab === "products" && sub !== A.productView) A.productPage = 1;
      if (tab === "orders" && sub !== A.currentSub) A.orderPage = 1;
      var same = tab === A.currentTab && sub === A.currentSub;
      A.go(tab, sub, { push: !same, page: (tab === "products" && sub !== A.productView) ? 1 : A.productPage });
    });
  }

  function adminBindPopstate() {
    /* Browser back / edge-swipe: leave edit → list; else apply hash tab */
    window.addEventListener("popstate", function () {
      var editOpen = A.editingId != null || (document.getElementById("editView") && !document.getElementById("editView").hidden);
      var hash = (location.hash || "").replace(/^#\/?/, "");
      if (editOpen && hash.indexOf("products/edit/") !== 0) {
        A._editNavPushed = false;
        if (A.closeEdit) A.closeEdit(true);
      }
      A.applyRoute(hash);
    });
  }

  function adminLockPanel() {
    A.clearSession && A.clearSession();
    document.getElementById("tools").hidden = true;
    try {
      document.body.classList.add("naqa-locked");
      document.body.classList.remove("naqa-open");
    } catch (e) {}
    var pinEl = document.getElementById("pin");
    if (pinEl) pinEl.hidden = false;
    var fbLogin = document.getElementById("fbLogin");
    var pinRow = document.getElementById("pinRow");
    if (fbLogin) fbLogin.hidden = false;
    if (pinRow) pinRow.hidden = true;
    var msg = document.getElementById("pinMsg");
    if (msg) msg.textContent = A.t("fb_signedOut") || A.t("pinLead");
  }
  function adminSessionTick() {
    if (!(document.getElementById("tools") && !document.getElementById("tools").hidden)) return;
    if (A.sessionOk()) return;
    /* Firebase still signed in → keep panel open */
    var fbUser = null;
    try { fbUser = window.firebase && firebase.auth && firebase.auth().currentUser; } catch (e) {}
    if (fbUser) {
      A.touchSession();
      return;
    }
    adminLockPanel();
  }

  function adminBindUi() {
    var addBtn = document.getElementById("addProductBtn");
    adminBindGlobalSearch();
    if (addBtn) addBtn.addEventListener("click", function () { A.addProduct(); });
    adminBindChildNav();
    adminBindPopstate();
    var langBtn = document.getElementById("adminLang");
    if (langBtn) langBtn.onclick = function () { A.setLang(A.lang === "en" ? "ar" : "en"); };
    if (A.applyChrome) A.applyChrome();
    /* session heartbeat + idle lock */
    ["click", "keydown", "touchstart"].forEach(function (ev) {
      document.addEventListener(ev, function () {
        if (document.getElementById("tools") && !document.getElementById("tools").hidden) A.touchSession();
      }, { passive: true });
    });
    setInterval(adminSessionTick, 60000);
  }
  adminBindUi();

})(window);
