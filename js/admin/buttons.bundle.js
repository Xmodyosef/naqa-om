/* ===== bind.js ===== */
/* كل زر يسجّل نفسه. ما في رجوع تلقائي للرئيسية. */
(function (w) {
  var A = w.NaqaAdmin;
  if (!A) return;
  A._paints = A._paints || {};
  A.bindTab = function (id, paint) {
    if (paint) A._paints[id] = paint;
    var btn = document.querySelector('#sideNav .side-main[data-tab="' + id + '"]');
    if (!btn || btn.getAttribute("data-bound") === "1") return;
    btn.setAttribute("data-bound", "1");
    btn.addEventListener("click", function (e) {
      e.preventDefault();
      e.stopPropagation();
      try {
        if (id === "products" && A.editingId != null && A.closeEdit) A.closeEdit(true);
        if (id === "products") A.productPage = 1;
        var sub = A.defaultSub ? A.defaultSub(id) : "";
        var same = id === A.currentTab;
        A.go(id, sub, { push: !same, page: id === "products" ? 1 : undefined });
      } catch (err) {
        try { console.error("naqa btn", id, err); } catch (e2) {}
      }
    });
  };
})(window);

/* ===== home.js ===== */
/* زر الرئيسية فقط */
(function (w) {
  var A = w.NaqaAdmin; if (!A || !A.bindTab) return;
  A.bindTab("home", function () { if (A.paintDashboard) A.paintDashboard(); });
})(window);

/* ===== orders.js ===== */
/* زر الطلبات: تأكيد الدفع وتغيير الحالة. عطل هنا ما يوقف باقي الأزرار. */
(function (w) {
  var A = w.NaqaAdmin;
  if (!A) return;
  function safe(fn) { try { fn(); } catch (err) { try { console.error("naqa orders btn", err); } catch (e) {} } }
  var ordersList = document.getElementById("ordersList");
  function ordToggleOpen(opener) {
    var oid = opener.getAttribute("data-open-order");
    A.openOrderIds = A.openOrderIds || {};
    A.openOrderIds[oid] = !A.openOrderIds[oid];
    var art = opener.closest(".order");
    var body = art && art.querySelector(".order-body");
    if (body) body.hidden = !A.openOrderIds[oid];
    opener.setAttribute("aria-expanded", A.openOrderIds[oid] ? "true" : "false");
  }
  function ordApplyStatus(id, next) {
    A.orders.forEach(function (o) {
      if (String(o.id) !== String(id)) return;
      var prev = A.normalizeStatus(o.status);
      o.status = next;
      if (next !== "cancel" && prev === "cancel") A.deductStockForOrder(o);
      else if (next !== "cancel" && !o.stockDeducted && (next === "prep" || next === "ship" || next === "delivered" || next === "new")) {
        if (next === "prep" || next === "ship" || next === "delivered") A.deductStockForOrder(o);
      }
    });
    A.saveOrders();
    A.paintOrders();
    A.setMsg("orderStatus", A.t("statusTo") + " " + id + " → " + (A.statusLabel(next) || next));
  }
  function ordListClick(e) {
    if (e.target.closest("[data-st-pick]")) return;
    if (e.target.closest(".order-pick-lab") || e.target.classList.contains("order-pick")) return;
    var opener = e.target.closest("[data-open-order]");
    if (opener && !e.target.closest("[data-st],[data-pay],a")) {
      ordToggleOpen(opener);
      return;
    }
    var payBtn = e.target.closest("[data-pay]");
    if (payBtn) {
      A.confirmPayment(payBtn.getAttribute("data-pay"));
      A.paintOrders();
      var cm = A.t("confirmedMsg") || ""; if (cm) A.setMsg("orderStatus", cm); else A.setMsg("orderStatus", "");
      return;
    }
    var st = e.target.closest("[data-st]");
    if (!st) return;
    var id = st.getAttribute("data-oid");
    var next = st.getAttribute("data-st");
    if (next === "cancel") {
      /* الإلغاء فقط بالضغط المطوّل — لا حذف طلب */
      if (A.toast) A.toast(A.lang === "en" ? "Use Hold to cancel" : "استخدمي «اضغطي مطوّلاً للإلغاء»", "warn");
      return;
    }
    ordApplyStatus(id, next);
  }
  if (ordersList) ordersList.addEventListener("click", function (e) {
    safe(function () { ordListClick(e); });
  });

  function ordPickChange(t) {
    A.selectedOrderIds = A.selectedOrderIds || {};
    var id = t.getAttribute("data-oid");
    if (id) A.selectedOrderIds[id] = !!t.checked;
    /* refresh export label without full repaint if possible */
    var exp = document.getElementById("exportOrdersCsv");
    if (exp) {
      var n = 0; Object.keys(A.selectedOrderIds).forEach(function (k) { if (A.selectedOrderIds[k]) n++; });
      exp.textContent = n ? ((A.t("exportSelected") || "تصدير المحدد") + " (" + n + ")") : (A.t("exportExcel") || A.t("exportCsv") || "تصدير Excel");
    }
    var all = document.getElementById("ordSelectAll");
    if (all) {
      var boxes = document.querySelectorAll("#ordersList .order-pick");
      var allOn = boxes.length && Array.prototype.every.call(boxes, function (b) { return b.checked; });
      all.checked = !!allOn;
    }
  }
  function ordStatusPick(pick) {
    var id = pick.getAttribute("data-oid");
    var next = pick.value;
    var prev = "new";
    A.orders.forEach(function (o) { if (String(o.id) === String(id)) prev = A.normalizeStatus(o.status); });
    if (next === prev) return;
    if (next === "cancel") {
      pick.value = prev;
      if (A.toast) A.toast(A.lang === "en" ? "Hold the cancel button" : "اضغطي مطوّلاً على زر الإلغاء تحت الطلب", "warn");
      return;
    }
    A.orders.forEach(function (o) {
      if (String(o.id) !== String(id)) return;
      o.status = next;
      if (next !== "cancel" && prev === "cancel") A.deductStockForOrder(o);
      else if (next !== "cancel" && !o.stockDeducted && (next === "prep" || next === "ship" || next === "delivered")) A.deductStockForOrder(o);
    });
    A.saveOrders();
    A.paintOrders();
    A.setMsg("orderStatus", A.t("statusTo") + " " + id + " → " + (A.statusLabel(next) || next));
  }
  function ordListChange(e) {
    if (e.target && e.target.classList && e.target.classList.contains("order-pick")) {
      ordPickChange(e.target);
      return;
    }
    var pick = e.target.closest("[data-st-pick]");
    if (!pick) return;
    ordStatusPick(pick);
  }
  if (ordersList) ordersList.addEventListener("change", function (e) {
    safe(function () { ordListChange(e); });
  });

  var statusBarEl = document.getElementById("statusBar");
  if (statusBarEl) statusBarEl.addEventListener("click", function (e) {
    safe(function () {
      var f = e.target.closest("[data-filter]");
      if (!f) return;
      A.orderFilter = f.getAttribute("data-filter") || "all";
      A.paintOrders();
    });
  });
})(window);

(function (w) {
  var A = w.NaqaAdmin; if (!A || !A.bindTab) return;
  A.bindTab("orders", function () { if (A.paintOrders) A.paintOrders(); });
})(window);

/* ===== products.js ===== */
/* Product list clicks live in js/admin/products.js (single handler — avoid double toggleHide). */
(function (w) {
  var A = w.NaqaAdmin; if (!A || !A.bindTab) return;
  A.bindTab("products", function () {
    if (A.paintList && A.editingId == null) A.paintList("");
    if (A.bindProductListClicks) A.bindProductListClicks();
  });
})(window);

/* ===== customers.js ===== */
/* زر العملاء فقط */
(function (w) {
  var A = w.NaqaAdmin; if (!A || !A.bindTab) return;
  A.bindTab("customers", function () { if (A.paintCustomers) A.paintCustomers(); });
})(window);

/* ===== finance.js ===== */
/* زر المالية فقط */
(function (w) {
  var A = w.NaqaAdmin; if (!A || !A.bindTab) return;
  A.bindTab("finance", function () { if (A.paintFinance) A.paintFinance(); });
})(window);

/* ===== reviews.js ===== */
/* زر التقييمات فقط */
(function (w) {
  var A = w.NaqaAdmin; if (!A || !A.bindTab) return;
  A.bindTab("reviews", function () { if (A.paintReviews) A.paintReviews(); });
})(window);

/* ===== settings.js ===== */
/* زر الإعدادات فقط */
(function (w) {
  var A = w.NaqaAdmin; if (!A || !A.bindTab) return;
  A.bindTab("settings", function () { if (A.paintSettings) A.paintSettings(); });
})(window);

