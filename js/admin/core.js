/* Products load: docs/ENGINEERING-RULES.md §3 — refreshProductsFromBundle must stay top-level */
/* Shared state + helpers for Naqa admin modules */
(function (w) {
  var A = w.NaqaAdmin;
  if (!A) { A = {}; w.NaqaAdmin = A; }
  A.products = [];
  A.refreshProductsFromBundle = function () {
    try {
      var src = w.NAQA_PRODUCTS || [];
      A.products = src.map(function (p) { return Object.assign({ imgs: [] }, p); });
    } catch (e) {
      A.products = A.products || [];
    }
    return A.products;
  };
  function bootProductsFromBundle() {
    try {
      if (w.NAQA_PRODUCTS && w.NAQA_PRODUCTS.length) A.refreshProductsFromBundle();
    } catch (e) {}
  }
  bootProductsFromBundle();
  A.KEY = "naqa_overrides";
  /* Legacy key cleared on logout only (never used for publish). */
  A.TOKEN = "naqa_gh_token";

  /** P1: Firebase session present (and matches A.fbUser if set). Soft — no UI wipe. */
  A.isAuthed = function () {
    try {
      if (!w.firebase || !firebase.auth) return false;
      var u = firebase.auth().currentUser;
      if (!u || !u.uid) return false;
      if (A.fbUser && A.fbUser.uid && u.uid !== A.fbUser.uid) return false;
      if (w.naqaIsAdminUid && !naqaIsAdminUid(u.uid)) return false;
      return true;
    } catch (e) {
      return false;
    }
  };
  /** P1: block this action only — never hide the whole panel from here. */
  A.requireAuth = function (msgId) {
    if (A.isAuthed()) return true;
    if (msgId && A.setMsg) {
      A.setMsg(msgId, A.lang === "en" ? "Sign in required." : "يلزم تسجيل الدخول.");
    }
    return false;
  };
  A.ORDERS_KEY = "naqa_orders";
  A.overrides = {};
  A.orders = [];
  function bootDateDefaults() {
    A.dateFrom = A.dateFrom || "";
    A.dateTo = A.dateTo || "";
    A.orderDateFrom = A.orderDateFrom || "";
    A.orderDateTo = A.orderDateTo || "";
  }
  bootDateDefaults();
  A.dayKey = function (d) {
    if (!d) return "";
    try {
      return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Muscat", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(d));
    } catch (e) {
      return String(d).slice(0, 10);
    }
  };
  /* Numeric dates only: 25/11/2026 · 25/11/2026 14:05 (no month/weekday names) */
  A.fmtDateNum = function (d) {
    if (!d) return "";
    var dt = d instanceof Date ? d : new Date(d);
    if (isNaN(dt.getTime())) return "";
    var dd = String(dt.getDate()).padStart(2, "0");
    var mm = String(dt.getMonth() + 1).padStart(2, "0");
    var yy = dt.getFullYear();
    return dd + "/" + mm + "/" + yy;
  };
  A.fmtDateTimeNum = function (d) {
    if (!d) return "";
    var dt = d instanceof Date ? d : new Date(d);
    if (isNaN(dt.getTime())) return "";
    var hh = String(dt.getHours()).padStart(2, "0");
    var mi = String(dt.getMinutes()).padStart(2, "0");
    return A.fmtDateNum(dt) + " " + hh + ":" + mi;
  };

  A.inDateRange = function (at) {
    var day = A.dayKey(at);
    if (A.dateFrom && (!day || day < A.dateFrom)) return false;
    if (A.dateTo && (!day || day > A.dateTo)) return false;
    return true;
  };
  A.dateFilterHtml = function (prefix, bag, opts) {
    opts = opts || {};
    var from = bag === "order" ? (A.orderDateFrom || "") : (A.dateFrom || "");
    var to = bag === "order" ? (A.orderDateTo || "") : (A.dateTo || "");
    var clearBtn = opts.noClear
      ? ""
      : ('<button type="button" class="mini" id="' + prefix + 'Clear">' + A.t("dateClear") + '</button>');
    return '<div class="date-filter" style="display:flex;flex-wrap:wrap;gap:8px;align-items:center;width:100%">'
      + '<label style="display:flex;gap:6px;align-items:center;font-size:13px">' + A.t("dateFrom")
      + ' <input type="date" lang="en" dir="ltr" id="' + prefix + 'From" value="' + A.esc(from) + '" style="border:1px solid #efe4df;border-radius:10px;padding:8px"></label>'
      + '<label style="display:flex;gap:6px;align-items:center;font-size:13px">' + A.t("dateTo")
      + ' <input type="date" lang="en" dir="ltr" id="' + prefix + 'To" value="' + A.esc(to) + '" style="border:1px solid #efe4df;border-radius:10px;padding:8px"></label>'
      + clearBtn
      + '</div>';
  };
  A.bindDateFilter = function (prefix, onChange, bag) {
    function sync() {
      var f = document.getElementById(prefix + "From");
      var t = document.getElementById(prefix + "To");
      var fv = (f && f.value) || "";
      var tv = (t && t.value) || "";
      if (bag === "order") { A.orderDateFrom = fv; A.orderDateTo = tv; }
      else { A.dateFrom = fv; A.dateTo = tv; }
      if (onChange) onChange();
    }
    var f = document.getElementById(prefix + "From");
    var t = document.getElementById(prefix + "To");
    var c = document.getElementById(prefix + "Clear");
    if (f) f.onchange = sync;
    if (t) t.onchange = sync;
    if (c) c.onclick = function () {
      if (bag === "order") { A.orderDateFrom = ""; A.orderDateTo = ""; }
      else { A.dateFrom = ""; A.dateTo = ""; }
      if (onChange) onChange();
    };
  };
  A.ordersInRange = function (at) {
    var day = A.dayKey(at);
    if (A.orderDateFrom && (!day || day < A.orderDateFrom)) return false;
    if (A.orderDateTo && (!day || day > A.orderDateTo)) return false;
    return true;
  };
  /* حماية حقن الصيغ: خلية تبدأ بـ = + - @ تُسبق بـ ' حتى لا تُنفَّذ كصيغة في Excel */
  A.csvSafe = function (v) {
    v = String(v == null ? "" : v);
    var t = v.replace(/^\s+/, "");
    if (/^[=+\-@\t\r]/.test(t) && !/^[+-]?\d+(\.\d+)?$/.test(t)) return "'" + v;
    return v;
  };
  A.csvCell = function (v) {
    v = A.csvSafe(v);
    if (/[",\n\r]/.test(v)) return '"' + v.replace(/"/g, '""') + '"';
    return v;
  };
  A.downloadJson = function (filename, obj) {
    var blob = new Blob([JSON.stringify(obj, null, 2)], { type: "application/json;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(a.href); } catch (e) {} }, 1500);
  };
  A.downloadCsv = function (filename, rows) {
    var text = "\uFEFF" + rows.map(function (r) {
      return r.map(A.csvCell).join(",");
    }).join("\n");
    var blob = new Blob([text], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(a.href); } catch (e) {} }, 1500);
  };
  A.downloadXlsx = function (filename, rows, sheetName) {
    function clean(v) {
      return String(v == null ? "" : v)
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
        .replace(/\r\n|\n|\r/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    }
    function xmlEsc(v) {
      return clean(v)
        .replace(/&/g, "\u0026amp;")
        .replace(/</g, "\u0026lt;")
        .replace(/>/g, "\u0026gt;")
        .replace(/"/g, "\u0026quot;");
    }
    function colName(n) {
      var s = "", x = n + 1;
      while (x > 0) {
        var m = (x - 1) % 26;
        s = String.fromCharCode(65 + m) + s;
        x = Math.floor((x - 1) / 26);
      }
      return s;
    }
    function crc32(bytes) {
      var table = A._crcTable;
      if (!table) {
        table = A._crcTable = new Uint32Array(256);
        for (var i = 0; i < 256; i++) {
          var c = i;
          for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
          table[i] = c >>> 0;
        }
      }
      var crc = 0xFFFFFFFF;
      for (var j = 0; j < bytes.length; j++) crc = (crc >>> 8) ^ table[(crc ^ bytes[j]) & 0xFF];
      return (crc ^ 0xFFFFFFFF) >>> 0;
    }
    function u8(str) { return new TextEncoder().encode(str); }
    function u32le(n) { return new Uint8Array([n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255]); }
    function u16le(n) { return new Uint8Array([n & 255, (n >>> 8) & 255]); }
    function concat(parts) {
      var len = 0, i, out, off = 0;
      for (i = 0; i < parts.length; i++) len += parts[i].length;
      out = new Uint8Array(len);
      for (i = 0; i < parts.length; i++) { out.set(parts[i], off); off += parts[i].length; }
      return out;
    }
    var name = String(sheetName || "Orders").replace(/[\\/?*\[\]:]/g, " ").slice(0, 31) || "Orders";
    var shared = [];
    var sharedIndex = Object.create(null);
    function si(text) {
      var t = A.csvSafe ? A.csvSafe(clean(text)) : clean(text);
      if (Object.prototype.hasOwnProperty.call(sharedIndex, t)) return sharedIndex[t];
      var idx = shared.length;
      shared.push(t);
      sharedIndex[t] = idx;
      return idx;
    }
    var sheetRows = "";
    var maxCol = 0;
    (rows || []).forEach(function (r, ri) {
      var rowNum = ri + 1;
      var cells = r || [];
      if (cells.length > maxCol) maxCol = cells.length;
      sheetRows += '<row r="' + rowNum + '">';
      cells.forEach(function (cell, ci) {
        var ref = colName(ci) + rowNum;
        /* total column (index 6) as number when pure numeric; keep phones/ids as text */
        if (ri > 0 && ci === 6 && typeof cell === "number" && isFinite(cell)) {
          sheetRows += '<c r="' + ref + '"><v>' + String(cell) + "</v></c>";
          return;
        }
        if (ri > 0 && ci === 6 && cell != null && String(cell).trim() !== "" && isFinite(Number(cell))) {
          sheetRows += '<c r="' + ref + '"><v>' + String(Number(cell)) + "</v></c>";
          return;
        }
        sheetRows += '<c r="' + ref + '" t="s"><v>' + si(cell) + "</v></c>";
      });
      sheetRows += "</row>";
    });
    var lastCol = maxCol > 0 ? colName(maxCol - 1) : "A";
    var lastRow = (rows && rows.length) || 1;
    var sheet1 =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      "<dimension ref=\"A1:" + lastCol + lastRow + "\"/>" +
      "<sheetData>" + sheetRows + "</sheetData></worksheet>";
    var sstParts = [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="' + shared.length + '" uniqueCount="' + shared.length + '">'
    ];
    shared.forEach(function (t) {
      sstParts.push("<si><t xml:space=\"preserve\">" + xmlEsc(t) + "</t></si>");
    });
    sstParts.push("</sst>");
    var sharedStrings = sstParts.join("");
    var workbook =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      "<sheets><sheet name=\"" + xmlEsc(name) + "\" sheetId=\"1\" r:id=\"rId1\"/></sheets></workbook>";
    var wbRels =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
      '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>' +
      "</Relationships>";
    var rootRels =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
      "</Relationships>";
    var contentTypes =
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
      '<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>' +
      "</Types>";
    var files = [
      { path: "[Content_Types].xml", data: u8(contentTypes) },
      { path: "_rels/.rels", data: u8(rootRels) },
      { path: "xl/workbook.xml", data: u8(workbook) },
      { path: "xl/_rels/workbook.xml.rels", data: u8(wbRels) },
      { path: "xl/worksheets/sheet1.xml", data: u8(sheet1) },
      { path: "xl/sharedStrings.xml", data: u8(sharedStrings) }
    ];
    var locals = [], centrals = [], offset = 0;
    files.forEach(function (f) {
      var nameBytes = u8(f.path);
      var crc = crc32(f.data);
      var size = f.data.length;
      var local = concat([
        u32le(0x04034b50),
        u16le(20), u16le(0), u16le(0),
        u16le(0), u16le(0),
        u32le(crc), u32le(size), u32le(size),
        u16le(nameBytes.length), u16le(0),
        nameBytes, f.data
      ]);
      locals.push(local);
      centrals.push(concat([
        u32le(0x02014b50),
        u16le(20), u16le(20), u16le(0), u16le(0),
        u16le(0), u16le(0),
        u32le(crc), u32le(size), u32le(size),
        u16le(nameBytes.length), u16le(0), u16le(0),
        u16le(0), u16le(0), u32le(0), u32le(offset),
        nameBytes
      ]));
      offset += local.length;
    });
    var central = concat(centrals);
    var endRec = concat([
      u32le(0x06054b50),
      u16le(0), u16le(0),
      u16le(files.length), u16le(files.length),
      u32le(central.length), u32le(offset),
      u16le(0)
    ]);
    var zip = concat(locals.concat([central, endRec]));
    var blob = new Blob([zip], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = String(filename || "naqa.xlsx").replace(/\.csv$/i, ".xlsx").replace(/\.xls$/i, ".xlsx");
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { try { URL.revokeObjectURL(a.href); } catch (e) {} }, 1500);
  };
  A.downloadXls = A.downloadXlsx;

  A.parseCsv = function (text) {
    text = String(text || "").replace(/^\uFEFF/, "");
    var rows = [], row = [], cell = "", i = 0, q = false;
    while (i < text.length) {
      var ch = text[i];
      if (q) {
        if (ch === '"') {
          if (text[i + 1] === '"') { cell += '"'; i += 2; continue; }
          q = false; i++; continue;
        }
        cell += ch; i++; continue;
      }
      if (ch === '"') { q = true; i++; continue; }
      if (ch === ",") { row.push(cell); cell = ""; i++; continue; }
      if (ch === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; i++; continue; }
      if (ch === "\r") { i++; continue; }
      cell += ch; i++;
    }
    if (cell.length || row.length) { row.push(cell); rows.push(row); }
    /* فكّ حماية الصيغ عند الاستيراد: '=x تعود =x */
    rows = rows.map(function (r) {
      return r.map(function (c) {
        return /^'[=+\-@]/.test(c) ? c.slice(1) : c;
      });
    });
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ""; }); });
  };
  A.editingId = null;
  A.orderFilter = "all";
  A.CATS = ["عناية", "وجه", "عيون", "حواجب", "شفاه", "أدوات", "شعر"]; /* no عطور — AGENTS §15 */
  A.STATUS = {
    new: "جديد",
    prep: "جاري التجهيز",
    ship: "جاري التوصيل",
    delivered: "تم التوصيل",
    cancel: "ملغي"
  };
  A.STATUS_ORDER = ["new", "prep", "ship", "delivered", "cancel"];

  function bootOverridesLocal() {
    try { A.overrides = JSON.parse(localStorage.getItem(A.KEY) || "{}"); } catch (e) { A.overrides = {}; }
  }
  function bootOrdersLocal() {
    try {
      A.orders = JSON.parse(localStorage.getItem(A.ORDERS_KEY) || "[]");
      if (!Array.isArray(A.orders)) A.orders = [];
    } catch (e) { A.orders = []; }
  }
  bootOverridesLocal();
  bootOrdersLocal();

  /* Escape for HTML text + attribute context (incl. single quotes). */
  A.esc = function (v) {
    return String(v == null ? "" : v)
      .split("&").join("&" + "amp;")
      .split("<").join("&" + "lt;")
      .split(">").join("&" + "gt;")
      .split('"').join("&" + "quot;")
      .split("'").join("&#39;");
  };
  A.val = function (id) {
    var el = document.getElementById(id);
    return el ? el.value : "";
  };
  A.normalizeStatus = function (st) {
    /* W-36: "done" means delivered, not in-transit */
    if (st === "done" || st === "completed" || st === "complete") return "delivered";
    if (st === "cancelled" || st === "canceled") return "cancel";
    if (st === "shipped" || st === "shipping") return "ship";
    if (A.STATUS[st]) return st;
    return "new";
  };
  A.ordersCap = function () {
    return (typeof ORDERS_CAP === "number" && ORDERS_CAP > 0) ? ORDERS_CAP : 2000;
  };
  /* Snapshot of last-saved order JSON per id, so saveOrders can stamp
     updatedAt on exactly the orders that changed since load/pull/save. */
  A._ordersSig = {};
  A._orderSig = function (o) {
    try {
      var c = Object.assign({}, o);
      delete c.updatedAt;
      return JSON.stringify(c);
    } catch (e) { return ""; }
  };
  A._snapshotOrders = function () {
    A._ordersSig = {};
    (A.orders || []).forEach(function (o) { if (o && o.id) A._ordersSig[o.id] = A._orderSig(o); });
  };
  A.saveOrders = function () {
    var cap = A.ordersCap();
    var list = A.orders || [];
    var now = new Date().toISOString();
    list.forEach(function (o) {
      if (!o || !o.id) return;
      var sig = A._orderSig(o);
      if (A._ordersSig[o.id] == null) {
        if (!o.updatedAt) o.updatedAt = o.at || now;
      } else if (A._ordersSig[o.id] !== sig) {
        o.updatedAt = now;
      } else if (!o.updatedAt) {
        o.updatedAt = o.at || now;
      }
      A._ordersSig[o.id] = A._orderSig(o);
    });
    var truncated = list.length > cap;
    try {
      localStorage.setItem(A.ORDERS_KEY, JSON.stringify(list.slice(0, cap)));
      A._ordersStorageWarn = truncated ? "truncated" : "";
    } catch (e) {
      A._ordersStorageWarn = "quota";
      try { console.warn("[naqa] saveOrders localStorage failed", e && e.message ? e.message : e); } catch (e2) {}
    }
    if (A._ordersStorageWarn && A.setMsg) {
      A.setMsg("orderStatus", A.t(A._ordersStorageWarn === "quota" ? "o_storageFull" : "o_storageTrunc") || "");
    }
  };
  A._snapshotOrders();
  /* RULE (LOCKED) — product images
     1) The on-screen gallery (_editImgs) is the source of truth on Save.
     2) Deleting with ✕ removes only that photo; Save stores exactly what remains.
     3) Catalog media/* paths are valid and must never be stripped in cloud sanitize.
     4) Wipe repair only when a stored list has zero catalog paths but the product has some
        (old bug). Intentional deletes are stored in removedImgs and are respected.
  */
  A.normImgPath = function (u) {
    u = String(u || "").trim();
    if (!u) return "";
    try {
      if (/^https?:\/\//i.test(u)) {
        var path = u.replace(/^https?:\/\/[^/]+/i, "");
        var base = "";
        try { base = (location.pathname || "").replace(/\/[^/]*$/, "/"); } catch (e) {}
        if (base && path.indexOf(base) === 0) path = path.slice(base.length);
        if (path.charAt(0) === "/") path = path.slice(1);
        if (/^media\//i.test(path)) return path;
      }
    } catch (e) {}
    return u.replace(/^\.\//, "").replace(/^\//, "");
  };
  A.isCatalogImg = function (u) {
    u = A.normImgPath(u);
    return /^media\//i.test(u) || /^p\//i.test(u);
  };
  A.isWipeImgs = function (base, saved) {
    base = (base || []).map(A.normImgPath).filter(Boolean);
    saved = (saved || []).map(A.normImgPath).filter(Boolean);
    if (!base.length || !saved.length) return false;
    var baseSet = {};
    base.forEach(function (u) { baseSet[u] = 1; });
    var hit = saved.some(function (u) { return baseSet[u]; });
    if (hit) return false;
    /* saved has only non-catalog (fs:/https) while product had catalog → old wipe */
    return saved.every(function (u) { return !A.isCatalogImg(u); });
  };
  A.keepImgs = function (base, saved, removed) {
    removed = removed || {};
    var rem = {};
    Object.keys(removed).forEach(function (k) { rem[A.normImgPath(k)] = 1; });
    base = (base || []).map(A.normImgPath).filter(Boolean);
    saved = (saved || []).map(function (u) { return String(u || "").trim(); }).filter(Boolean);
    var out = [], seen = {};
    function add(raw) {
      var u = String(raw || "").trim();
      if (!u) return;
      var key = A.normImgPath(u);
      if (!key || seen[key] || rem[key] || out.length >= 6) return;
      seen[key] = 1;
      out.push(u.indexOf("fs:") === 0 || /^https:\/\//i.test(u) ? u : key);
    }
    if (A.isWipeImgs(base, saved)) {
      saved.forEach(add);
      base.forEach(add);
      return out;
    }
    if (saved.length) {
      saved.forEach(add);
      return out;
    }
    base.forEach(add);
    return out;
  };
  A.repairAllProductImgs = function () {
    /* in-memory only — never auto-write to cloud (that made login heavy + could loop) */
    var map = A.overrides || {};
    var fixed = false;
    (A.products || []).forEach(function (p) {
      if (!p) return;
      var id = String(p.id);
      var o = map[id] || map[p.id];
      if (!o || !Array.isArray(o.imgs) || !o.imgs.length) return;
      var base = Array.isArray(p.imgs) ? p.imgs.filter(Boolean) : [];
      var rem = {};
      (o.removedImgs || []).forEach(function (u) { rem[A.normImgPath(u)] = 1; });
      if (!A.isWipeImgs(base, o.imgs)) return;
      var next = A.keepImgs(base, o.imgs, rem);
      try {
        if (JSON.stringify(next) === JSON.stringify(o.imgs)) return;
      } catch (e) {}
      o.imgs = next;
      map[id] = o;
      if (map[p.id] && String(p.id) !== id) delete map[p.id];
      fixed = true;
    });
    A.overrides = map;
    return fixed;
  };
  A.merged = function (p) {
    var o = A.overrides[p.id] || A.overrides[String(p.id)] || {};
    var baseImgs = Array.isArray(p.imgs) ? p.imgs.filter(Boolean) : [];
    var m = Object.assign({}, p, o);
    var rem = {};
    (o.removedImgs || []).forEach(function (u) { rem[A.normImgPath(u)] = 1; });
    if (Array.isArray(o.imgs)) {
      if (A.isWipeImgs(baseImgs, o.imgs)) m.imgs = A.keepImgs(baseImgs, o.imgs, rem);
      else m.imgs = o.imgs.map(function (u) { return String(u || "").trim(); }).filter(Boolean).slice(0, 6);
    } else {
      m.imgs = baseImgs.filter(function (u) { return u && !rem[A.normImgPath(u)]; }).slice(0, 6);
    }
    if (m.stock == null || m.stock === "") m.stock = 3;
    if (m.was == null) m.was = "";
    return m;
  };
  A.utf8b64 = function (text) {
    return btoa(unescape(encodeURIComponent(text)));
  };
  A.ghPutB64 = function () {
    return Promise.reject(new Error("github-publish-disabled"));
  };
  A.REVIEWS_KEY = "naqa_reviews";
  function bootReviewsLocal() {
    try { A.reviews = JSON.parse(localStorage.getItem(A.REVIEWS_KEY) || "[]"); } catch (e) { A.reviews = []; }
    if (!Array.isArray(A.reviews)) A.reviews = [];
  }
  bootReviewsLocal();
  A.ghPut = function () {
    return Promise.reject(new Error("github-publish-disabled"));
  };
  A.setMsg = function (id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text || "";
  };
  /* Bag size guard (deep audit 2 §6.1): orders_private/reviews are single
     Firestore docs capped at 1 MiB; failure at the cap is total. Estimate
     serialized bytes before write: warn at >=80%, block at >=95% so the
     write never dies silently at the hard limit. No data is deleted. */
  A.BAG_LIMIT_BYTES = 1048576;
  A.bagGuard = function (bag, payload) {
    var bytes = 0;
    try {
      var json = JSON.stringify(payload);
      bytes = (typeof TextEncoder !== "undefined")
        ? new TextEncoder().encode(json).length
        : json.length;
    } catch (e) { bytes = 0; }
    var level = bytes >= A.BAG_LIMIT_BYTES * 0.95 ? "block"
      : bytes >= A.BAG_LIMIT_BYTES * 0.8 ? "warn" : "ok";
    return { bag: bag, bytes: bytes, kb: Math.round(bytes / 1024), level: level };
  };
  A.bagGuardMsg = function (g) {
    var key = g.level === "block" ? "bag_block" : "bag_warn";
    return String(A.t(key) || key)
      .replace("{bag}", g.bag)
      .replace("{kb}", String(g.kb));
  };
  A.toast = function (text, kind) {
    var el = document.getElementById("naqaToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "naqaToast";
      el.className = "naqa-toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = text || "";
    el.className = "naqa-toast on" + (kind ? (" " + kind) : "");
    clearTimeout(A._toastTimer);
    A._toastTimer = setTimeout(function () {
      el.classList.remove("on");
    }, 1800);
  };
  A.copyText = function (text, msgId, flashEl) {
    text = String(text || "");
    function ok() {
      A.setMsg(msgId || "orderStatus", A.t("copied") || "تم النسخ ✓");
      A.toast(A.t("copied") || "تم النسخ ✓", "ok");
      if (flashEl && flashEl.classList) {
        flashEl.classList.remove("btn-copy-flash");
        void flashEl.offsetWidth;
        flashEl.classList.add("btn-copy-flash");
      }
    }
    function fail() {
      try {
        var ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        ok();
      } catch (e) {
        A.setMsg(msgId || "orderStatus", A.t("c_copyFail"));
        A.toast(A.t("c_copyFail") || "تعذّر النسخ", "warn");
        prompt(A.t("c_copyPrompt"), text.slice(0, 1500));
      }
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(ok).catch(fail);
    } else fail();
  };
  /* إلغاء بالضغط المطوّل — لا يوجد حذف طلب */
  A.holdToCancelOrder = function (id, onDone) {
    id = String(id || "");
    if (!id) return;
    var o = null;
    (A.orders || []).forEach(function (x) { if (String(x.id) === id) o = x; });
    if (!o) return;
    var prev = A.normalizeStatus(o.status);
    if (prev === "cancel") {
      A.toast(A.lang === "en" ? "Already cancelled" : "الطلب ملغي مسبقاً", "warn");
      return;
    }
    o.status = "cancel";
    if (prev !== "cancel" && A.restoreStockForOrder) A.restoreStockForOrder(o);
    if (A.saveOrders) A.saveOrders();
    if (A.paintOrders) A.paintOrders({ skipTools: true });
    A.setMsg("orderStatus", (A.t("statusTo") || "حالة") + " " + id + " → " + (A.statusLabel("cancel") || "ملغي"));
    A.toast(A.lang === "en" ? "Order cancelled" : "تم إلغاء الطلب", "ok");
    if (typeof onDone === "function") onDone();
  };
  /* تعطيل أي حذف طلبات إن وُجد لاحقاً */
  A.deleteOrder = function () {
    A.toast(A.lang === "en" ? "Deleting orders is disabled" : "حذف الطلبات غير متاح — استخدمي الإلغاء", "warn");
    A.setMsg("orderStatus", A.lang === "en" ? "Order delete disabled" : "حذف الطلب غير متاح");
  };
  function repItemName(it) {
    if (A.lang === "en") return it.nameEn || it.name || it.nameAr || "";
    return it.nameAr || it.name || it.nameEn || "";
  }
  function repOrderVat(o) {
    return o.vat != null ? Number(o.vat) : (o.total != null ? Number(o.total) * 0.05 / 1.05 : null);
  }
  function repFeesLine(o, omr) {
    if (o.delivery == null && o.codFee == null && o.shipping == null) return null;
    return "   " + A.t("rep_fees") + " " + Number(o.delivery != null ? o.delivery : 0).toFixed(3)
      + " · " + A.t("rep_cod") + " " + Number(o.codFee != null ? o.codFee : 0).toFixed(3)
      + " · " + A.t("rep_netFee") + " " + Number(o.shipping != null ? o.shipping : 0).toFixed(3) + " " + omr;
  }
  function repPushItems(lines, o) {
    if (Array.isArray(o.items) && o.items.length) {
      o.items.forEach(function (it) {
        lines.push("   - " + repItemName(it) + " ×" + (it.qty || 1) + " (" + (it.sku || "") + ")");
      });
    } else if (o.itemsText) lines.push("   " + o.itemsText);
  }
  function repPushOrder(lines, o, i, omr) {
    var st = A.statusLabel(A.normalizeStatus(o.status)) || o.status;
    lines.push((i + 1) + ") " + (o.id || "") + " · " + st);
    lines.push("   " + (o.name || "—") + " · " + (o.phone || "—") + " · " + (o.area || "—"));
    lines.push("   " + A.t("rep_total") + ": " + (o.total != null ? Number(o.total).toFixed(3) : "—") + " " + A.t("rep_vat"));
    var vatN = repOrderVat(o);
    if (vatN != null && !isNaN(vatN)) lines.push("   " + A.t("rep_vatOf") + ": " + vatN.toFixed(3) + " " + omr);
    lines.push("   " + A.t("payLine") + ": " + A.payText(o));
    var fees = repFeesLine(o, omr);
    if (fees) lines.push(fees);
    repPushItems(lines, o);
    lines.push("");
  }

  A.buildOrdersReport = function (filter) {
    var omr = A.t("omr");
    var lines = [A.t("rep_title"), "—"];
    var list = A.orders.filter(function (o) {
      if (!filter || filter === "all") return true;
      if (filter === "new") return A.normalizeStatus(o.status) === "new";
      return A.normalizeStatus(o.status) === filter;
    });
    if (!list.length) return A.t("rep_empty");
    list.forEach(function (o, i) { repPushOrder(lines, o, i, omr); });
    lines.push(A.t("rep_count") + ": " + list.length + " " + A.t("rep_orderUnit"));
    return lines.join("\n");
  };
  A.buildCustomersReport = function () {
    var omr = A.t("omr");
    var map = {};
    A.orders.forEach(function (o) {
      if (A.normalizeStatus(o.status) === "cancel") return;
      var key = String(o.phone || ("n:" + (o.name || o.id)));
      if (!map[key]) map[key] = { name: o.name || "—", phone: o.phone || "—", area: o.area || "—", count: 0, total: 0 };
      map[key].count++;
      map[key].total += Number(o.total) || 0;
    });
    var list = Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.total - a.total; });
    var lines = [A.t("rep_custTitle"), "—"];
    if (!list.length) return A.t("rep_custEmpty");
    list.forEach(function (c, i) {
      lines.push((i + 1) + ") " + c.name + " · " + c.phone + " · " + c.area);
      lines.push("   " + c.count + " " + A.t("rep_custLine") + " · " + c.total.toFixed(3) + " " + omr);
    });
    lines.push("");
    lines.push(A.t("rep_custCount") + ": " + list.length);
    return lines.join("\n");
  };
  A.buildFinanceReport = function () {
    var omr = A.t("omr");
    var sales = 0, count = 0, cancel = 0;
    var bySt = { new: 0, prep: 0, ship: 0, delivered: 0 };
    A.orders.forEach(function (o) {
      var st = A.normalizeStatus(o.status);
      if (st === "cancel") { cancel++; return; }
      count++;
      sales += Number(o.total) || 0;
      if (bySt[st] != null) bySt[st]++;
    });
    var loc = A.lang === "en" ? "en-OM" : "ar-OM";
    return [
      A.t("rep_finTitle"),
      "—",
      A.t("rep_finSales") + ": " + sales.toFixed(3) + " " + omr,
      A.t("rep_finActive") + ": " + count,
      A.t("rep_finAvg") + ": " + (count ? (sales / count).toFixed(3) : "0.000") + " " + omr,
      A.t("rep_finNew") + ": " + bySt.new + " · " + A.t("rep_finPrep") + ": " + bySt.prep + " · " + A.t("rep_finShip") + ": " + bySt.ship + " · " + A.t("rep_finDone") + ": " + bySt.delivered,
      A.t("rep_finCancel") + ": " + cancel,
      A.t("rep_finDate") + ": " + A.fmtDateTimeNum(new Date())
    ].join("\n");
  };

  A.storeWaNumber = function () {
    try {
      var o = JSON.parse(localStorage.getItem("naqa_store_cfg") || "null");
      if (o && o.wa) {
        var d = String(o.wa).replace(/\D/g, "");
        if (d) return d;
      }
    } catch (e) {}
    return String(w.WA_NUMBER || w.NAQA_WA || "").replace(/\D/g, "");
  };
  A.waShareText = function (text) {
    var url = "https://wa.me/" + (A.storeWaNumber ? A.storeWaNumber() : "") + "?text=" + encodeURIComponent(text);
    w.open(url, "_blank");
  };
  /** Production never loads data/orders.json (demo fixtures). Use Firestore + local only. */
  A.isDemoOrder = function (o) {
    return !!(o && (o.source === "demo" || o.demo === true));
  };
  A.liveOrders = function () {
    return (A.orders || []).filter(function (o) { return o && !A.isDemoOrder(o); });
  };
  A.loadRemoteOrders = function () {
    /* intentionally no-op: demo JSON must not enter admin stats or cloud */
    A._ordersRemoteCount = 0;
    A._ordersTotalCount = (A.orders || []).length;
    return Promise.resolve(A.orders || []);
  };
})(window);
