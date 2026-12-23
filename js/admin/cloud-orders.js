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

  /* Structured path: decode the order.html# payload the store appends. */
  function saveLinkStr(v) {
    return v || "";
  }
  function saveLinkNumOrNull(v) {
    return v != null ? Number(v) : null;
  }
  function saveLinkItem(x) {
    var pr = Number(x.pr) || 0, q = Number(x.q) || 0;
    return {
      id: x.i, qty: q, price: pr, sku: saveLinkStr(x.s),
      nameAr: saveLinkStr(x.na), nameEn: saveLinkStr(x.ne),
      name: x.na || x.ne || "", line: pr * q
    };
  }
  function saveLinkOrder(compact) {
    var pay = compact.pay || "cod";
    var del = Number(compact.del) || 0;
    var cod = Number(compact.cod) || 0;
    return {
      id: String(compact.id),
      at: compact.at || new Date().toISOString(),
      status: "new",
      name: saveLinkStr(compact.n),
      phone: saveLinkStr(compact.p),
      area: saveLinkStr(compact.a),
      note: saveLinkStr(compact.t),
      payment: pay,
      paid: false,
      paymentStatus: pay === "transfer" ? "pending" : "cod",
      subtotal: saveLinkNumOrNull(compact.sub),
      delivery: del,
      codFee: cod,
      shipping: compact.ship != null ? Number(compact.ship) : del + cod,
      total: saveLinkNumOrNull(compact.tot),
      vat: saveLinkNumOrNull(compact.vat),
      items: (compact.its || []).map(saveLinkItem),
      source: "whatsapp-paste"
    };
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
      added++;
    });
    if (!added) return 0;
    A.orders = Object.keys(by).map(function (k) { return by[k]; });
    A.orders.sort(function (a, b) { return String(b.at || "").localeCompare(String(a.at || "")); });
    if (A.saveOrders) A.saveOrders();
    return added;
  };
})(window);
