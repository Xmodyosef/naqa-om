(function (w) {
  var A = w.NaqaAdmin = w.NaqaAdmin || {};
  A.I18N = A.I18N || {};
  /* F-08 keys (kept here so dict files stay single-line JSON). */
  A.I18N["ar"] = A.I18N["ar"] || {};
  A.I18N["ar"]["o_waImportPh"] = "الصقي رسالة طلب واتساب هنا…";
  A.I18N["ar"]["o_waImportGo"] = "استيراد الطلبات";
  A.I18N["ar"]["o_waImportDone"] = "تم استيراد {n} طلب";
  A.I18N["ar"]["o_waImportNone"] = "ما لقينا طلبات صالحة في النص";
  A.I18N["ar"]["o_pdfGross"] = "قيمة المنتجات قبل الخصم";
  A.I18N["ar"]["impConfirm"] = "تطبيق {n} صف؟ تُنزَّل نسخة احتياطية أولاً.";
  A.I18N["ar"]["impCancelled"] = "أُلغي الاستيراد";
  A.I18N["ar"]["fb_needEmail"] = "أدخلي الإيميل أولاً.";
  A.I18N["ar"]["fb_resetNeutral"] = "إن كان هذا البريد مسجلاً كحساب أدمن فسيصله رابط الاستعادة.";
  A.I18N["ar"]["fb_timeout"] = "انتهت مهلة الاتصال. تحققي من النت وحدّثي الصفحة.";
  A.I18N["ar"]["o_waImportWarn"] = "⚠ {n} طلب أُعيد تسعيره من الكتالوج لعدم مطابقة الرابط — تحقق قبل التجهيز";
  A.I18N["ar"]["o_importPriceFlag"] = "⚠ فحص الاستيراد: أسعار/إجمالي الرابط ما طابقت الكتالوج — أُعيد التسعير من الكتالوج. تحقق قبل التجهيز.";
  A.I18N["en"] = A.I18N["en"] || {};
  A.I18N["en"]["o_waImportPh"] = "Paste a WhatsApp order message here…";
  A.I18N["en"]["o_waImportGo"] = "Import orders";
  A.I18N["en"]["o_waImportDone"] = "Imported {n} order(s)";
  A.I18N["en"]["o_waImportNone"] = "No valid orders found in the text";
  A.I18N["en"]["o_pdfGross"] = "Items before discount";
  A.I18N["en"]["impConfirm"] = "Apply {n} row(s)? A backup file downloads first.";
  A.I18N["en"]["impCancelled"] = "Import cancelled";
  A.I18N["en"]["fb_needEmail"] = "Enter your email first.";
  A.I18N["en"]["fb_resetNeutral"] = "If this email is registered as an admin account, it will receive a reset link.";
  A.I18N["en"]["fb_timeout"] = "Connection timed out. Check your network and refresh the page.";
  A.I18N["en"]["o_waImportWarn"] = "⚠ {n} order(s) repriced from the catalog — link did not match. Verify before preparing.";
  A.I18N["en"]["o_importPriceFlag"] = "⚠ Import check: prices/total in the link did not match the catalog — repriced from the catalog. Verify before preparing.";
  A.lang = "ar";
  try { if (localStorage.getItem("naqa_admin_lang") === "en") A.lang = "en"; } catch (e) {}
  /* Dictionaries: dict-ar.js + dict-en.js loaded as defer scripts in admin.html (before this file). */
  A.t = function (k, fallback) {
    /* C3/W-36: current lang first; explicit fallback before other-language pack
       so EN never silently shows Arabic when a key is missing. */
    try {
      var packs = A.I18N || {};
      var pack = packs[A.lang] || {};
      if (pack && pack[k] != null) return pack[k];
    } catch (e) {}
    if (fallback != null) return fallback;
    try {
      if (A.I18N && A.I18N.ar && A.I18N.ar[k] != null) return A.I18N.ar[k];
    } catch (e2) {}
    /* F-08: missing key returns "" so `A.t("x") || "fallback"` fallbacks
       stay alive and raw key names never reach the UI. */
    return "";
  };
  A.statusLabel = function (k) { return A.t("st_" + k); };
  A.payState = function (o) {
    if (!o) return "cod";
    if (o.paymentStatus === "confirmed") return "confirmed";
    if (o.payment === "transfer" || o.payment === "paid") return "pending";
    return "cod";
  };
  A.isOrderPaid = function (o) {
    if (!o) return false;
    if (o.paymentStatus === "confirmed" || o.paid === true) return true;
    return false;
  };
  A.paidLabel = function (o) {
    return A.isOrderPaid(o) ? A.t("paidYes", "مدفوع") : A.t("paidNo", "غير مدفوع");
  };
  A.payText = function (o) {
    var s = A.payState(o);
    if (s === "confirmed") return A.t("payConfirmed");
    if (s === "pending") return A.t("payPending");
    return A.t("payCod");
  };
  /* Store fee rules mirror (js/cart.js feeBreakdown): transfer waives the COD
     fee only; delivery is free at FREE_SHIP_MIN+, otherwise DELIVERY_FEE. */
  A.transferFees = function (subtotal) {
    var delBase = (typeof DELIVERY_FEE === "number") ? DELIVERY_FEE : 2;
    var min = (typeof FREE_SHIP_MIN === "number") ? FREE_SHIP_MIN : 30;
    var sub = Number(subtotal) || 0;
    var delivery = sub >= min ? 0 : delBase;
    return { delivery: delivery, codFee: 0, shipping: delivery, total: sub + delivery };
  };
  /* VAT-inclusive extraction per line, mirroring js/core.js
     productTaxRate + vatOf + cartVatFromLines (exempt 0, custom %, else VAT_RATE). */
  A.orderVatFromItems = function (items, subtotal) {
    var baseRate = (typeof VAT_RATE === "number") ? VAT_RATE : 0.05;
    function rateOf(x) {
      var m = (x && x.taxMode) || "vat5";
      if (m === "exempt") return 0;
      if (m === "custom") {
        var r = Number(x.taxCustom);
        return (isFinite(r) && r >= 0) ? (r / 100) : baseRate;
      }
      return baseRate;
    }
    var vat;
    if (Array.isArray(items) && items.length) {
      vat = items.reduce(function (s, x) {
        var r = rateOf(x);
        var line = r <= 0 ? 0 : (Number(x.price) || 0) * r / (1 + r);
        return s + line * (Number(x.qty) || 0);
      }, 0);
    } else {
      vat = baseRate <= 0 ? 0 : (Number(subtotal) || 0) * baseRate / (1 + baseRate);
    }
    return Math.round(vat * 1000) / 1000;
  };
  A.confirmPayment = function (id) {
    A.orders.forEach(function (o) {
      if (String(o.id) !== String(id)) return;
      if (A.payState(o) !== "pending") return;
      var sub;
      if (Array.isArray(o.items) && o.items.length) {
        sub = o.items.reduce(function (s, x) { return s + (Number(x.price) || 0) * (Number(x.qty) || 0); }, 0);
      } else {
        sub = Number(o.subtotal);
        if (!isFinite(sub)) sub = Number(o.total) || 0;
      }
      var f = A.transferFees(sub);
      o.payment = "transfer";
      o.paid = true;
      o.paymentStatus = "confirmed";
      o.subtotal = sub;
      o.delivery = f.delivery;
      o.codFee = f.codFee;
      o.shipping = f.shipping;
      o.total = f.total;
      o.vat = A.orderVatFromItems(o.items, sub);
      o.vatRate = (typeof VAT_RATE === "number") ? VAT_RATE : 0.05;
      o.updatedAt = new Date().toISOString();
      o.paymentLabel = A.payText(o);
    });
    A.saveOrders();
  };
  /* —— stock (central via published overrides) —— */
  A.applyStockDelta = function (order, sign) {
    if (!order || !Array.isArray(order.items)) return;
    order.items.forEach(function (it) {
      var id = it.id;
      if (id == null) return;
      var p = A.products.find(function (x) { return String(x.id) === String(id); });
      if (!p) return;
      var m = A.merged(p);
      var base = m.stock;
      if (base === "" || base == null || isNaN(Number(base))) return;
      var next = Math.max(0, Number(base) + sign * (Number(it.qty) || 0));
      var o = A.overrides[id] || A.overrides[String(id)] || {};
      o = Object.assign({}, o, { stock: next });
      A.overrides[id] = o;
      A.overrides[String(id)] = o;
    });
    try { localStorage.setItem(A.KEY, JSON.stringify(A.overrides)); } catch (e) {}
  };
  A.deductStockForOrder = function (order) {
    if (!order || order.stockDeducted) return;
    if (!A.products || !A.products.length) return;
    A.applyStockDelta(order, -1);
    order.stockDeducted = true;
  };
  A.settleOrderStock = function () {
    if (!A.products || !A.products.length) return;
    var changed = false;
    (A.orders || []).forEach(function (o) {
      var st = A.normalizeStatus(o.status);
      if (!o.stockDeducted && (st === "prep" || st === "ship" || st === "delivered")) {
        A.deductStockForOrder(o);
        if (o.stockDeducted) changed = true;
      }
    });
    if (changed) {
      if (A.saveOrders) A.saveOrders();
      try { if (A.syncOverridesCloud) A.syncOverridesCloud(); } catch (e) {}
      if (A.paintList && A.currentTab === "products") A.paintList("");
      if (A.paintDashboard && A.currentTab === "home") A.paintDashboard();
      if (A.updateOrdersBadge) A.updateOrdersBadge();
    }
  };
  A.restoreStockForOrder = function (order) {
    if (!order || !order.stockDeducted) return;
    A.applyStockDelta(order, +1);
    order.stockDeducted = false;
  };
  /* —— session (Firebase login) —— */
  A.SESSION = "naqa_admin_session";
  A.SESSION_MS = 30 * 60 * 1000;
  A.touchSession = function () {
    try { localStorage.setItem(A.SESSION, String(Date.now())); } catch (e) {}
  };
  A.sessionOk = function () {
    var t = Number(localStorage.getItem(A.SESSION) || 0);
    return t && (Date.now() - t) < A.SESSION_MS;
  };
  A.clearSession = function () {
    try { localStorage.removeItem(A.SESSION); } catch (e) {}
    try {
      sessionStorage.removeItem("naqa_gh_token");
      localStorage.removeItem("naqa_gh_token");
      if (A.TOKEN) {
        sessionStorage.removeItem(A.TOKEN);
        localStorage.removeItem(A.TOKEN);
      }
    } catch (e) {}
  };
  function chromeDoc(en) {
    document.documentElement.lang = en ? "en" : "ar";
    document.documentElement.dir = en ? "ltr" : "rtl";
    document.title = A.t("title");
    var h1 = document.querySelector(".admin-top h1");
    if (h1) h1.textContent = A.t("title");
  }

  function chromeDataI18n() {
    document.querySelectorAll("[data-i18n]").forEach(function (b) {
      var k = b.getAttribute("data-i18n");
      if (k) b.textContent = A.t(k);
    });
  }

  function chromeAuthPin() {
    var lead = document.getElementById("pinLead");
    var note = document.getElementById("pinNote");
    if (lead) lead.textContent = A.t("fb_welcome");
    if (note) note.textContent = A.t("fb_welcomeNote");
    var langBtn = document.getElementById("adminLang");
    if (langBtn) langBtn.textContent = A.t("langBtn");
    var store = document.querySelector(".admin-top a.store");
    if (store) store.textContent = A.t("storeLink");
    if (A.fbApplyLabels) A.fbApplyLabels();
  }

  function chromeSearch() {
    /* product search removed */
    var gBtn = document.getElementById("globalSearchBtn");
    if (gBtn) { gBtn.textContent = "⌕"; gBtn.setAttribute("aria-label", A.lang === "en" ? "Search" : "بحث"); }
    if (A.syncSearchPlaceholder) A.syncSearchPlaceholder();
  }

  function chromeListNotes() {
    var oLead = document.getElementById("ordersLead");
    if (oLead) {
      var lead = A.t("o_lead") || "";
      oLead.textContent = lead;
      oLead.hidden = !lead;
    }
    var oWa = document.getElementById("waOrders");
    if (oWa) {
      var waTxt = A.t("o_waOpen") || "";
      oWa.textContent = waTxt;
      oWa.hidden = !waTxt;
    }
    var pNote = document.getElementById("productsListNote");
    if (pNote) {
      var pn = A.t("p_listNote") || "";
      pNote.textContent = pn;
      pNote.hidden = !pn;
    }
    var addBtn = document.getElementById("addProductBtn");
    if (addBtn) addBtn.textContent = A.t("p_add");
  }

  function chromeOrderTools() {
    var oTitle = document.querySelector("#ordersTab .wa-box strong");
    if (oTitle) oTitle.textContent = A.t("o_tab");
    // refresh order tool buttons if already built
    var ca = document.getElementById("copyAllOrders");
    if (ca) ca.textContent = A.t("o_copyAll");
    var cn = document.getElementById("copyNewOrders");
    if (cn) cn.textContent = A.t("o_copyNew");
    var ow = document.getElementById("waOrdersReport");
    if (ow) ow.textContent = A.t("o_waSum");
  }

  A.applyChrome = function () {
    var en = A.lang === "en";
    chromeDoc(en);
    chromeDataI18n();
    if (A.syncOrdersTab) A.syncOrdersTab();
    chromeAuthPin();
    chromeSearch();
    chromeListNotes();
    chromeOrderTools();
  };
  A.ensureLang = function (lang, done) {
    if (A.I18N && A.I18N[lang]) { done(); return; }
    var s = document.createElement("script");
    s.src = "js/admin/i18n/dict-" + lang + ".js?v=1.4.40";
    s.onload = function () { done(); };
    s.onerror = function () { done(); };
    document.head.appendChild(s);
  };
  A.setLang = function (next) {
    A.lang = next === "en" ? "en" : "ar";
    localStorage.setItem("naqa_admin_lang", A.lang);
    A.ensureLang(A.lang, function () {
      A.applyChrome();
      var editingId = A.editingId;
      if (document.getElementById("tools") && !document.getElementById("tools").hidden && A.setTab) {
        if (A.go) A.go(A.currentTab || "home", A.currentSub || (A.defaultSub ? A.defaultSub(A.currentTab || "home") : ""), { fromPop: true, keepPage: true, page: A.productPage });
        else if (A.setTab) A.setTab(A.currentTab || "home");
      }
      /* re-open product edit so image/save UI is fully AR or EN */
      if (editingId != null && A.openEdit) {
        try { A.openEdit(editingId, { fromPop: true }); } catch (e) {}
      }
    });
  };
  /* token stays on this device so product save can publish */
})(window);
