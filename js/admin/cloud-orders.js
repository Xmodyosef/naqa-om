/* Private order bag: Firestore naqa/orders_private (admin read/write only). */
(function (w) {
  "use strict";
  var A = w.NaqaAdmin = w.NaqaAdmin || {};
  var DOC = { col: "naqa", id: "orders_private" };
  var MAX = (typeof ORDERS_CAP === "number" && ORDERS_CAP > 0) ? ORDERS_CAP : 2000;

  function db() {
    try {
      if (!w.firebase || !firebase.apps || !firebase.apps.length) return null;
      if (!firebase.firestore) return null;
      return firebase.firestore();
    } catch (e) { return null; }
  }
  function uid() {
    try {
      var u = firebase.auth && firebase.auth().currentUser;
      return u && u.uid ? u.uid : "";
    } catch (e) { return ""; }
  }

  /* Visible sync state (deep audit 2 §4.2): every status change is painted
     in the orders tab and the settings sync card — failure is never silent. */
  A._ordersSync = A._ordersSync || { state: "", at: "", err: "" };
  function setOrdersSync(state, err) {
    A._ordersCloudStatus = state;
    A._ordersSync = {
      state: state,
      at: new Date().toISOString(),
      err: err ? String(err.code || err.message || err) : ""
    };
    if (A.paintOrdersSyncStatus) A.paintOrdersSyncStatus();
  }
  A.paintOrdersSyncStatus = function () {
    var els = [document.getElementById("ordersSyncStatus"), document.getElementById("settingsOrdersSync")];
    var s = A._ordersSync || {};
    var msg = "";
    if (s.state === "synced") msg = A.t("sync_orders_ok") + (s.at ? " · " + s.at.slice(11, 16) : "");
    else if (s.state === "waiting_pull" || s.state === "seeding") msg = A.t("sync_orders_wait");
    else if (s.state === "empty") msg = A.t("sync_orders_empty");
    else if (s.state) msg = A.t("sync_orders_err") + (s.err ? " (" + s.err + ")" : "");
    els.forEach(function (el) { if (el) el.textContent = msg; });
  };

  function cloudMergeOrder(by, o) {
    if (!o || !o.id) return;
    if (o.source === "demo" || o.demo === true) return;
    var cur = by[o.id];
    if (!cur) { by[o.id] = o; return; }
    var a = String(cur.updatedAt || cur.at || "");
    var b = String(o.updatedAt || o.at || "");
    var merged = b >= a ? Object.assign({}, cur, o) : Object.assign({}, o, cur);
    if (cur.stockDeducted || o.stockDeducted) merged.stockDeducted = true;
    if (cur.note && !merged.note) merged.note = cur.note;
    by[o.id] = merged;
  }

  function pullOrdersSeedLocal() {
    /* First admin device: seed Firestore from local live orders (no demo). */
    var local = (A.liveOrders ? A.liveOrders() : (A.orders || [])).filter(function (o) { return o && o.id; });
    if (local.length && A.pushOrdersCloud) {
      setOrdersSync("seeding");
      return A.pushOrdersCloud().then(function (ok) {
        setOrdersSync(ok ? "synced" : "local_only");
        A._ordersFromCloud = !!ok;
        return ok;
      });
    }
    setOrdersSync("empty");
    return false;
  }
  function pullOrdersApplyList(list) {
    var by = {};
    (A.orders || []).forEach(function (o) {
      if (cloudOrderLive(o)) by[o.id] = o;
    });
    list.forEach(function (o) { cloudMergeOrder(by, o); });
    A.orders = Object.keys(by).map(function (k) { return by[k]; });
    A.orders.sort(function (a, b) { return String(b.at || "").localeCompare(String(a.at || "")); });
    A.orders.forEach(function (o) { o.status = A.normalizeStatus(o.status); });
    A._ordersFromCloud = true;
    setOrdersSync("synced");
    A._ordersTotalCount = A.orders.length;
    if (A.settleOrderStock) A.settleOrderStock();
    if (A._snapshotOrders) A._snapshotOrders();
    if (A.saveOrders) {
      /* save local only without re-push loop: call underlying if needed */
      try {
        localStorage.setItem(A.ORDERS_KEY || "naqa_orders", JSON.stringify((A.orders || []).slice(0, MAX)));
      } catch (e) {}
    }
    if (A.updateOrdersBadge) A.updateOrdersBadge();
    return true;
  }
  function pullOrdersFromSnap(snap) {
    if (!snap.exists) return pullOrdersSeedLocal();
    var d = snap.data() || {};
    var list = d.list;
    if (!Array.isArray(list)) return false;
    return pullOrdersApplyList(list);
  }

  A.pullOrdersCloud = function () {
    var database = db();
    if (!database || !uid()) return Promise.resolve(false);
    return database.collection(DOC.col).doc(DOC.id).get().then(function (snap) {
      return pullOrdersFromSnap(snap);
    }).catch(function (err) {
      try { console.warn("[naqa] pullOrdersCloud", err && err.message ? err.message : err); } catch (e) {}
      setOrdersSync("error", err);
      return false;
    });
  };

  function cloudOrderStr(v) {
    return v || "";
  }
  function cloudOrderNum(v) {
    return v != null ? Number(v) : null;
  }
  function cloudOrderNote(o) {
    return o.note || o.t || "";
  }
  function cloudOrderPayment(o) {
    return o.payment || o.pay || "";
  }
  function cloudOrderItems(o) {
    return Array.isArray(o.items) ? o.items.slice(0, 40) : [];
  }
  function cloudOrderUpdatedAt(o) {
    return o.updatedAt || o.at || new Date().toISOString();
  }
  function cloudOrderLive(o) {
    return o && o.id && !(o.source === "demo" || o.demo === true);
  }
  function cloudOrderPayload(o) {
    return {
      id: String(o.id || ""),
      at: cloudOrderStr(o.at),
      status: A.normalizeStatus(o.status),
      name: cloudOrderStr(o.name),
      phone: cloudOrderStr(o.phone),
      area: cloudOrderStr(o.area),
      city: cloudOrderStr(o.city),
      address: cloudOrderStr(o.address),
      note: cloudOrderNote(o),
      total: cloudOrderNum(o.total),
      payment: cloudOrderPayment(o),
      paymentLabel: cloudOrderStr(o.paymentLabel),
      paid: !!o.paid,
      source: cloudOrderStr(o.source),
      itemsText: cloudOrderStr(o.itemsText),
      items: cloudOrderItems(o),
      subtotal: cloudOrderNum(o.subtotal),
      delivery: cloudOrderNum(o.delivery),
      codFee: cloudOrderNum(o.codFee),
      shipping: cloudOrderNum(o.shipping),
      vat: cloudOrderNum(o.vat),
      vatRate: cloudOrderNum(o.vatRate),
      stockDeducted: !!o.stockDeducted,
      importWarnings: Array.isArray(o.importWarnings) ? o.importWarnings.slice(0, 10) : [],
      claimedTotal: cloudOrderNum(o.claimedTotal),
      paymentStatus: cloudOrderStr(o.paymentStatus),
      updatedAt: cloudOrderUpdatedAt(o)
    };
  }

  function pushOrdersReady(id) {
    if (!id) { setOrdersSync("local_only", "not-signed-in"); return false; }
    if (w.naqaIsAdminUid && !naqaIsAdminUid(id)) { setOrdersSync("local_only", "not-admin"); return false; }
    /* Never overwrite the cloud list with a partial local one: orders are
       never deleted, so a shorter local list means pull has not merged yet. */
    if (!A._ordersFromCloud && A._ordersCloudStatus !== "seeding") {
      setOrdersSync("waiting_pull");
      return false;
    }
    var liveCount = (A.orders || []).filter(cloudOrderLive).length;
    if (A._ordersTotalCount && liveCount < A._ordersTotalCount) {
      setOrdersSync("waiting_pull");
      return false;
    }
    return true;
  }
  function pushOrdersBlocked(guard) {
    setOrdersSync("too_large", guard.bytes != null ? String(guard.bytes) : "bag");
    if (A.setMsg) A.setMsg("orderStatus", A.bagGuardMsg(guard));
    try { console.warn("[naqa] orders bag blocked", guard.bytes); } catch (e) {}
  }
  A.pushOrdersCloud = function () {
    var database = db();
    var id = uid();
    if (!database) { setOrdersSync("local_only", "not-signed-in"); return Promise.resolve(false); }
    if (!pushOrdersReady(id)) return Promise.resolve(false);
    var list = (A.orders || []).filter(cloudOrderLive).slice(0, MAX).map(cloudOrderPayload).filter(function (o) { return o.id; });
    var payload = { list: list, updatedAt: Date.now(), updatedBy: id };
    var guard = A.bagGuard ? A.bagGuard("orders_private", payload) : { level: "ok" };
    if (guard.level === "block") {
      pushOrdersBlocked(guard);
      return Promise.resolve(false);
    }
    if (guard.level === "warn" && A.setMsg) A.setMsg("orderStatus", A.bagGuardMsg(guard));
    return database.collection(DOC.col).doc(DOC.id).set(payload, { merge: true }).then(function () {
      setOrdersSync("synced");
      A._ordersTotalCount = list.length;
      return true;
    }).catch(function (err) {
      try { console.warn("[naqa] pushOrdersCloud", err && err.message ? err.message : err); } catch (e) {}
      setOrdersSync("error", err);
      return false;
    });
  };

  var _save = A.saveOrders;
  A.saveOrders = function () {
    if (_save) _save.apply(A, arguments);
    else {
      try {
        localStorage.setItem(A.ORDERS_KEY || "naqa_orders", JSON.stringify((A.orders || []).slice(0, MAX)));
      } catch (e) {}
    }
    /* debounce cloud push */
    clearTimeout(A._ordersCloudT);
    A._ordersCloudT = setTimeout(function () {
      A.pushOrdersCloud();
    }, 900);
  };

  /* Split a paste into orders on the order header, not blank lines: a single
     store message itself contains blank lines between its sections. */
  A.splitWhatsAppOrderBlocks = function (raw) {
    var text = String(raw || "");
    var headRe = /(?:نقاء\s*[—-]\s*طلب جديد|Naqa\s*[—-]\s*new order|رقم الطلب\s*[:：]|Order\s+NQ-)/g;
    var starts = [];
    var m;
    while ((m = headRe.exec(text)) !== null) starts.push(m.index);
    if (starts.length) {
      var blocks = [];
      for (var i = 0; i < starts.length; i++) {
        var slice = text.slice(starts[i], i + 1 < starts.length ? starts[i + 1] : text.length).trim();
        if (slice) blocks.push(slice);
      }
      return blocks;
    }
    return text.split(/\n{2,}|──────+|══════+/).map(function (s) { return s.trim(); }).filter(Boolean);
  };

  /* Structured path: decode the order.html# payload the store appends.
     F-02: the link is customer-controlled (base64, not signed), so NOTHING
     monetary in it is trusted. Every line is repriced from the admin catalog
     (A.products + overrides via A.merged), fees/VAT are recomputed with the
     store rules, and any mismatch is flagged on the order instead of being
     accepted silently. Claimed values are kept for admin review only. */
  var IMPORT_MAX_ITEMS = 40;
  var IMPORT_MAX_QTY = 20;
  function impStr(v, max) {
    return String(v == null ? "" : v).trim().slice(0, max);
  }
  function impRound3(n) {
    return Math.round((Number(n) || 0) * 1000) / 1000;
  }
  function impCatalog() {
    return Array.isArray(A.products) ? A.products : [];
  }
  function impFindProduct(x) {
    var list = impCatalog();
    var byId = null, bySku = null;
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (!p) continue;
      if (x.i != null && String(p.id) === String(x.i)) byId = p;
      if (x.s && p.sku && String(p.sku) === String(x.s)) bySku = p;
    }
    return byId || bySku;
  }
  function impEffective(prod) {
    return (prod && A.merged) ? A.merged(prod) : (prod || {});
  }
  function impQty(x, warn) {
    var qty = Math.floor(Number(x.q));
    if (!isFinite(qty) || qty < 1) { warn.push("qty"); return 1; }
    if (qty > IMPORT_MAX_QTY) { warn.push("qty"); return IMPORT_MAX_QTY; }
    return qty;
  }
  function impUnknownItem(x, qty, claimedPrice, warn) {
    var catalogLoaded = impCatalog().length > 0;
    warn.push(catalogLoaded ? "unknown-item" : "catalog-not-loaded");
    /* Unknown line: never let a claimed price into totals/finance/stock.
       With no catalog loaded at all we cannot reprice, so keep the claim
       but flag it loudly for the admin to verify before preparing. */
    var keep = !catalogLoaded && isFinite(claimedPrice) && claimedPrice > 0;
    return {
      id: x.i != null ? x.i : null, qty: qty,
      price: keep ? impRound3(claimedPrice) : 0,
      sku: impStr(x.s, 40),
      nameAr: impStr(x.na, 120), nameEn: impStr(x.ne, 120),
      name: impStr(x.na || x.ne, 120),
      line: keep ? impRound3(claimedPrice * qty) : 0,
      claimedPrice: isFinite(claimedPrice) ? claimedPrice : null,
      priceMismatch: true
    };
  }
  function impCatalogPrice(m, warn) {
    var unit = Number(m.price);
    if (!isFinite(unit) || unit <= 0) { warn.push("bad-catalog-price"); return 0; }
    return unit;
  }
  function impItemTax(item, prod, m) {
    item.taxMode = m.taxMode || prod.taxMode || "vat5";
    if (item.taxMode === "custom") {
      item.taxCustom = Number(m.taxCustom != null ? m.taxCustom : prod.taxCustom);
    }
    return item;
  }
  function impKnownItem(prod, qty, claimedPrice, warn) {
    var m = impEffective(prod);
    var unit = impCatalogPrice(m, warn);
    var mismatch = !isFinite(claimedPrice) || Math.abs(claimedPrice - unit) > 0.0005;
    if (mismatch) warn.push("price");
    if (m.hidden) warn.push("hidden-item");
    var nameAr = impStr(m.nameAr || prod.nameAr, 120);
    var nameEn = impStr(m.nameEn || prod.nameEn, 120);
    var item = impItemTax({
      id: prod.id, qty: qty, price: impRound3(unit),
      sku: impStr(m.sku || prod.sku, 40),
      nameAr: nameAr, nameEn: nameEn,
      name: nameAr || nameEn,
      line: impRound3(unit * qty)
    }, prod, m);
    if (m.was != null && Number(m.was) > unit) item.was = Number(m.was);
    if (mismatch) {
      item.claimedPrice = isFinite(claimedPrice) ? claimedPrice : null;
      item.priceMismatch = true;
    }
    return item;
  }
  function saveLinkItem(x, warn) {
    x = (x && typeof x === "object") ? x : {};
    var qty = impQty(x, warn);
    var claimedPrice = Number(x.pr);
    var prod = impFindProduct(x);
    return prod ? impKnownItem(prod, qty, claimedPrice, warn)
      : impUnknownItem(x, qty, claimedPrice, warn);
  }
  function impFees(subtotal, pay) {
    var delBase = (typeof DELIVERY_FEE === "number") ? DELIVERY_FEE : 2;
    var codBase = (typeof COD_FEE === "number") ? COD_FEE : 1.5;
    var min = (typeof FREE_SHIP_MIN === "number") ? FREE_SHIP_MIN : 30;
    var delivery = subtotal >= min ? 0 : delBase;
    var codFee = pay === "transfer" ? 0 : codBase;
    return { delivery: delivery, codFee: codFee };
  }
  function impVat(items, subtotal) {
    if (A.orderVatFromItems) return A.orderVatFromItems(items, subtotal);
    var rate = (typeof VAT_RATE === "number") ? VAT_RATE : 0.05;
    return rate > 0 ? impRound3(subtotal * rate / (1 + rate)) : 0;
  }
  function impDiffers(claimed, computed) {
    return isFinite(claimed) && Math.abs(claimed - computed) > 0.0005;
  }
  function impClaimedMismatch(compact, subtotal, fees, total) {
    return impDiffers(Number(compact.sub), subtotal) ||
      impDiffers(Number(compact.tot), total) ||
      impDiffers(Number(compact.del), fees.delivery) ||
      impDiffers(Number(compact.cod), fees.codFee);
  }
  function impFlagText() {
    var flag = A.t ? A.t("o_importPriceFlag") : "";
    if (flag && flag !== "o_importPriceFlag") return flag;
    return A.lang === "en"
      ? "⚠ Import check: prices/total in the link did not match the catalog — repriced from the catalog. Verify before preparing."
      : "⚠ فحص الاستيراد: أسعار/إجمالي الرابط ما طابقت الكتالوج — أُعيد التسعير من الكتالوج. تحقق قبل التجهيز.";
  }
  function impApplyWarnings(order, warn, compact, note) {
    if (!warn.length) return order;
    order.importWarnings = warn.filter(function (c, i) { return warn.indexOf(c) === i; });
    var claimedTot = Number(compact.tot), claimedSub = Number(compact.sub);
    order.claimedTotal = isFinite(claimedTot) ? claimedTot : null;
    order.claimedSubtotal = isFinite(claimedSub) ? claimedSub : null;
    order.note = (impFlagText() + (note ? "\n" + note : "")).slice(0, 600);
    return order;
  }
  function saveLinkOrder(compact) {
    var warn = [];
    var pay = compact.pay === "transfer" ? "transfer" : "cod";
    var rawItems = Array.isArray(compact.its) ? compact.its : [];
    if (rawItems.length > IMPORT_MAX_ITEMS) warn.push("too-many-items");
    var items = rawItems.slice(0, IMPORT_MAX_ITEMS).map(function (x) { return saveLinkItem(x, warn); });
    if (!items.length) warn.push("no-items");
    var subtotal = impRound3(items.reduce(function (s, it) { return s + it.price * it.qty; }, 0));
    var fees = impFees(subtotal, pay);
    var total = impRound3(subtotal + fees.delivery + fees.codFee);
    if (impClaimedMismatch(compact, subtotal, fees, total)) warn.push("total");
    var at = impStr(compact.at, 40);
    if (!at || isNaN(Date.parse(at))) at = new Date().toISOString();
    var note = impStr(compact.t, 300);
    var order = {
      id: impStr(compact.id, 40),
      at: at,
      status: "new",
      name: impStr(compact.n, 80),
      phone: impStr(compact.p, 20).replace(/[^+\d]/g, ""),
      area: impStr(compact.a, 80),
      note: note,
      payment: pay,
      paid: false,
      paymentStatus: pay === "transfer" ? "pending" : "cod",
      subtotal: subtotal,
      delivery: fees.delivery,
      codFee: fees.codFee,
      shipping: impRound3(fees.delivery + fees.codFee),
      total: total,
      vat: impVat(items, subtotal),
      vatRate: (typeof VAT_RATE === "number") ? VAT_RATE : 0.05,
      items: items,
      source: "whatsapp-paste"
    };
    return impApplyWarnings(order, warn, compact, note);
  }
  A.orderFromSaveLink = function (block) {
    var m = String(block || "").match(/order\.html#([A-Za-z0-9+/=]+)/);
    if (!m) return null;
    try {
      var compact = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
      if (!compact || !compact.id) return null;
      return saveLinkOrder(compact);
    } catch (e) { return null; }
  };

  function waNum(block, re) {
    var m = block.match(re);
    return m ? Number(m[1]) : null;
  }
  function waLineField(block, re, max) {
    var m = block.match(re);
    if (!m) return "";
    return m[1].trim().split(/\n/)[0].slice(0, max);
  }
  function waPhone(block) {
    var m = block.match(/(?:جوال|هاتف|phone|واتساب|wa)\s*[:：\-]\s*([+\d][\d\s\-]{6,})/i);
    if (m) return m[1].replace(/\s+/g, "").slice(0, 20);
    m = block.match(/(?:\+?968)?[79]\d{7,8}/);
    if (m) return m[0].replace(/\s+/g, "");
    return "";
  }
  function waOrderId(block) {
    var m = block.match(/(?:رقم الطلب|Order)\s*[:：]?\s*(NQ-[\w-]+)/i);
    return m ? m[1] : "";
  }
  function waAttachProduct(item, itemName) {
    var prod = (A.products || []).find(function (p) {
      return p && (p.nameAr === itemName || p.nameEn === itemName);
    });
    if (!prod) return;
    item.id = prod.id;
    item.sku = prod.sku || "";
    item.nameAr = prod.nameAr || "";
    item.nameEn = prod.nameEn || "";
    item.taxMode = prod.taxMode || "vat5";
    if (prod.taxMode === "custom") item.taxCustom = Number(prod.taxCustom);
  }
  function waItemFromLines(lines, li) {
    var nm = lines[li].match(/^\s*\d+\.\s+(.+)$/);
    if (!nm) return null;
    var qm = (lines[li + 1] || "").match(/×\s*(\d+)\s*·\s*([\d.]+)/);
    if (!qm) return null;
    var qty = Number(qm[1]) || 1;
    var lineTotal = Number(qm[2]) || 0;
    var itemName = nm[1].trim();
    var item = {
      name: itemName, qty: qty,
      price: qty > 0 ? Math.round(lineTotal / qty * 1000) / 1000 : lineTotal,
      line: lineTotal
    };
    waAttachProduct(item, itemName);
    return item;
  }
  function waItems(block) {
    var items = [];
    var lines = block.split(/\n/);
    for (var li = 0; li < lines.length; li++) {
      var item = waItemFromLines(lines, li);
      if (item) items.push(item);
    }
    return items;
  }
  function waDelivery(block) {
    var m = block.match(/(?:التوصيل|Delivery)\s*[:：\-]\s*(مجاني|free|[\d.]+)/i);
    if (!m) return null;
    return /مجاني|free/i.test(m[1]) ? 0 : Number(m[1]);
  }
  /* Text path: fields, numbered item lines, and totals (grand total wins). */
  A.parseWhatsAppOrderText = function (block) {
    var name = waLineField(block, /(?:الاسم|اسم|name)\s*[:：\-]\s*(.+)/i, 80);
    var phone = waPhone(block);
    var area = waLineField(block, /(?:المنطقة|منطقة|area|الولاية)\s*[:：\-]\s*(.+)/i, 80);
    var note = waLineField(block, /(?:ملاحظة|note)\s*[:：\-]\s*(.+)/i, 200);
    var id = waOrderId(block);
    var items = waItems(block);
    var subtotal = waNum(block, /(?:المجموع|Subtotal)\s*[:：\-]\s*([\d.]+)/i);
    var delivery = waDelivery(block);
    var codFee = waNum(block, /(?:رسوم الاستلام|Cash on delivery)\s*[:：\-]\s*([\d.]+)/i);
    var total = waNum(block, /(?:^|\n)\s*(?:الإجمالي|Total)\s*[:：\-]\s*([\d.]+)/i);
    if (total == null && subtotal != null) total = subtotal + (delivery || 0) + (codFee || 0);
    if (total == null) total = subtotal;
    var vat = waNum(block, /(?:ضريبة\s*٥٪|VAT)\s*\(([\d.]+)[^)]*\)/i);
    var transfer = /تحويل بنكي|Bank transfer/i.test(block);
    return {
      id: id,
      name: name, phone: phone, area: area, note: note,
      payment: transfer ? "transfer" : "cod",
      paid: false,
      paymentStatus: transfer ? "pending" : "cod",
      subtotal: subtotal,
      delivery: delivery != null ? delivery : 0,
      codFee: codFee != null ? codFee : 0,
      shipping: (delivery || 0) + (codFee || 0),
      total: total,
      vat: vat,
      items: items,
      itemsText: block.slice(0, 800),
      source: "whatsapp-paste"
    };
  };

  A.importWhatsAppOrdersText = function (raw) {
    raw = String(raw || "").trim();
    if (!raw) return 0;
    var blocks = A.splitWhatsAppOrderBlocks(raw);
    var added = 0;
    var warned = 0;
    var by = {};
    (A.orders || []).forEach(function (o) { if (o && o.id) by[o.id] = o; });
    blocks.forEach(function (block, i) {
      var order = A.orderFromSaveLink(block) || A.parseWhatsAppOrderText(block);
      if (!order.name && !order.phone) return;
      if (!order.id) order.id = "WA-" + Date.now().toString(36) + "-" + i + "-" + Math.random().toString(36).slice(2, 6);
      if (by[order.id]) return; /* duplicate paste: never overwrite a live order */
      order.at = order.at || new Date().toISOString();
      order.status = "new";
      if (!order.name) order.name = A.lang === "en" ? "WhatsApp customer" : "عميل واتساب";
      order.updatedAt = new Date().toISOString();
      by[order.id] = order;
      if (order.importWarnings && order.importWarnings.length) warned++;
      added++;
    });
    A._lastImportWarned = warned;
    if (!added) return 0;
    A.orders = Object.keys(by).map(function (k) { return by[k]; });
    A.orders.sort(function (a, b) { return String(b.at || "").localeCompare(String(a.at || "")); });
    if (A.saveOrders) A.saveOrders();
    return added;
  };
})(window);
