/* Naqa · product overrides via Firebase Firestore (no GitHub token).
   Doc: naqa/overrides  { map: { "123": { price, stock, hidden, ... } }, updatedAt }
   Rules: public read; write only when signed in (admin). */
(function (w) {
  "use strict";

  var DOC_PATH = { col: "naqa", id: "overrides" };
  /* Firestore soft limit ~1 MiB/doc. Base64 photos in overrides blow this. */
  var MAX_DOC_CHARS = 900000;

  function fs() {
    try {
      if (!w.firebase || !firebase.apps || !firebase.apps.length) return null;
      if (!firebase.firestore) return null;
      return firebase.firestore();
    } catch (e) {
      return null;
    }
  }

  function ensureApp() {
    try {
      if (!w.NAQA_FIREBASE) return false;
      if (!w.firebase || !firebase.apps) return false;
      if (!firebase.apps.length) firebase.initializeApp(w.NAQA_FIREBASE);
      return true;
    } catch (e) {
      return false;
    }
  }

  function currentUser() {
    try {
      if (!firebase.auth) return null;
      return firebase.auth().currentUser || null;
    } catch (e) {
      return null;
    }
  }

  /* حدود طول الحقول النصية — تُقصّ ولا تُرفض */
  var FIELD_CAPS = {
    nameAr: 200, nameEn: 200, brand: 100, cat: 60, sku: 64, em: 16,
    badge: 60, taxMode: 16, descAr: 2000, descEn: 2000,
    useAr: 2000, useEn: 2000, skinAr: 2000, skinEn: 2000
  };
  var DEFAULT_STR_CAP = 2000;

  /** Keep only fields safe for public cloud doc (no data:image, no huge blobs). */
    function sanitizeRemovedImgs(v) {
    if (!Array.isArray(v)) return null;
    var rm = v.filter(function (u) {
      if (typeof u !== "string") return false;
      u = u.trim();
      if (!u || u.indexOf("..") >= 0) return false;
      return /^media\//i.test(u) || /^p\//i.test(u);
    }).slice(0, 20);
    return rm.length ? rm : null;
  }
  function sanitizeImgList(v) {
    if (!Array.isArray(v)) return null;
    return v.filter(function (u) {
      if (typeof u !== "string") return false;
      u = u.trim();
      if (!u || u.length > 800) return false;
      if (/^data:/i.test(u)) return false; /* never cloud-store raw base64 */
      if (/^https:\/\//i.test(u)) return true;
      if (/^fs:[A-Za-z0-9_-]{6,}$/.test(u)) return true;
      /* catalog / site paths — MUST keep or save wipes product photos */
      if (u.indexOf("..") >= 0) return false;
      if (/^\.?\/?media\//i.test(u)) return true;
      if (/^p\//i.test(u)) return true;
      return false;
    }).map(function (u) { return u.trim(); }).slice(0, 6);
  }
  function sanitizeScalar(n, k, v) {
    if (k === "updatedAt") {
      var ts = Number(v);
      if (isFinite(ts) && ts > 0) n.updatedAt = Math.floor(ts);
      return true;
    }
    if (k === "_del") {
      if (v === true) n._del = true;
      return true;
    }
    if (typeof v === "number" && !isFinite(v)) return true;
    if (typeof v === "string") {
      var cap = FIELD_CAPS[k] || DEFAULT_STR_CAP;
      n[k] = v.length > cap ? v.slice(0, cap) : v;
      return true;
    }
    if (typeof v === "boolean" || typeof v === "number") {
      n[k] = v;
      return true;
    }
    return false;
  }
  function sanitizeEntry(o) {
    var n = {};
    Object.keys(o).forEach(function (k) {
      var v = o[k];
      if (v === undefined || v === null || v === "") return;
      if (typeof v === "function") return;
      if (k === "removedImgs") {
        var rm = sanitizeRemovedImgs(v);
        if (rm) n.removedImgs = rm;
        return;
      }
      if (k === "imgs") {
        var urls = sanitizeImgList(v);
        if (urls == null) return;
        /* always keep imgs key when provided (even empty = user cleared gallery) */
        n.imgs = urls;
        return;
      }
      sanitizeScalar(n, k, v);
    });
    return n;
  }
  function sanitizeMap(map) {
    var out = {};
    if (!map || typeof map !== "object") return out;
    Object.keys(map).forEach(function (id) {
      var o = map[id];
      if (!o || typeof o !== "object") return;
      var n = sanitizeEntry(o);
      if (Object.keys(n).length) out[String(id)] = n;
    });
    return out;
  }

  /* دمج على مستوى المنتج: لكل منتج updatedAt، والأحدث يفوز. الحذف ينتقل بشاهد (_del) */
  var TOMB_KEY = "naqa_ov_tombstones";
  var TOMB_MAX_AGE = 180 * 24 * 60 * 60 * 1000;

  function ovTs(e) {
    var ts = e ? Number(e.updatedAt) : 0;
    return isFinite(ts) && ts > 0 ? ts : 0;
  }
  function ovSig(e) {
    if (!e || typeof e !== "object") return "";
    var keys = Object.keys(e).filter(function (k) { return k !== "updatedAt" && k !== "_del"; }).sort();
    var parts = [];
    keys.forEach(function (k) {
      try { parts.push(k + "=" + JSON.stringify(e[k])); } catch (err) { parts.push(k + "=?"); }
    });
    return parts.join("|");
  }
  function ovSnapshot(map) {
    var snap = {};
    Object.keys(map || {}).forEach(function (id) { snap[id] = ovSig(map[id]); });
    return snap;
  }
  function ovHasLocalImgs(e) {
    return !!(e && Array.isArray(e.imgs) && e.imgs.some(function (u) {
      return typeof u === "string" && u.indexOf("data:image") === 0;
    }));
  }
  /* يختم updatedAt على المدخلات المتغيرة مقارنة باللقطة، ويعيد معرّفات المحذوفة */
  function ovStamp(map, snapshot, now) {
    var out = {};
    var deleted = [];
    Object.keys(map || {}).forEach(function (id) {
      var e = map[id];
      if (!e || typeof e !== "object") return;
      var copy = Object.assign({}, e);
      if (!snapshot || snapshot[id] !== ovSig(e)) copy.updatedAt = now;
      out[id] = copy;
    });
    Object.keys(snapshot || {}).forEach(function (id) {
      if (!out[id]) deleted.push(id);
    });
    return { map: out, deleted: deleted };
  }
  /* دمج محلي × سحابي لكل منتج. يعيد { map, tombstones } بدون شواهد داخل map */
  function ovEntry(map, id) {
    return map[id] && typeof map[id] === "object" ? map[id] : null;
  }
  function ovApplyDel(entry, ts, tsT) {
    if (entry && entry._del === true) return { entry: null, ts: 0, tsT: Math.max(tsT, ts) };
    return { entry: entry, ts: ts, tsT: tsT };
  }
  function ovPickWinner(L, C, tsL, tsC, tsT, now) {
    if (L && ovHasLocalImgs(L)) {
      var winner = Object.assign({}, L);
      var wts = Math.max(tsL, tsC, tsT, now || 0);
      winner.updatedAt = wts;
      return { winner: winner, wts: wts, tomb: false };
    }
    if (L && tsL >= tsC && tsL >= tsT) return { winner: L, wts: tsL, tomb: false };
    if (C && tsC >= tsT) return { winner: C, wts: tsC, tomb: false };
    if (tsT > 0) return { winner: null, wts: tsT, tomb: true };
    if (L) return { winner: L, wts: tsL, tomb: false };
    if (C) return { winner: C, wts: tsC, tomb: false };
    return { winner: null, wts: 0, tomb: false };
  }
  function ovMergeOne(id, local, cloud, tombstones, now, map, tomb) {
    var L = ovEntry(local, id);
    var C = ovEntry(cloud, id);
    var tsL = ovTs(L), tsC = ovTs(C), tsT = Number(tombstones[id]) || 0;
    var dC = ovApplyDel(C, tsC, tsT); C = dC.entry; tsC = dC.ts; tsT = dC.tsT;
    var dL = ovApplyDel(L, tsL, tsT); L = dL.entry; tsL = dL.ts; tsT = dL.tsT;
    var pick = ovPickWinner(L, C, tsL, tsC, tsT, now);
    if (pick.tomb) { tomb[id] = pick.wts; return; }
    if (pick.winner) map[id] = pick.winner;
  }

  function ovMerge(local, cloud, tombstones, now) {
    local = local || {}; cloud = cloud || {}; tombstones = tombstones || {};
    var map = {};
    var tomb = {};
    var ids = {};
    [local, cloud, tombstones].forEach(function (m) {
      Object.keys(m).forEach(function (id) { ids[id] = true; });
    });
    Object.keys(ids).forEach(function (id) {
      ovMergeOne(id, local, cloud, tombstones, now, map, tomb);
    });
    return { map: map, tombstones: tomb };
  }
  function ovLoadTombstones() {
    try {
      var raw = JSON.parse(localStorage.getItem(TOMB_KEY) || "{}");
      if (!raw || typeof raw !== "object") return {};
      var out = {};
      var cutoff = Date.now() - TOMB_MAX_AGE;
      Object.keys(raw).forEach(function (id) {
        var ts = Number(raw[id]);
        if (isFinite(ts) && ts > cutoff) out[id] = ts;
      });
      return out;
    } catch (e) { return {}; }
  }
  function ovSaveTombstones(tomb) {
    try { localStorage.setItem(TOMB_KEY, JSON.stringify(tomb || {})); } catch (e) {}
  }

  function errText(err) {
    if (!err) return "unknown";
    var code = err.code || "";
    var msg = err.message || String(err);
    if (code) return code + (msg ? ": " + msg : "");
    return msg || "unknown";
  }

  w.naqaLoadCloudOverrides = function () {
    if (!ensureApp()) return Promise.resolve(null);
    var db = fs();
    if (!db) return Promise.resolve(null);
    return db.collection(DOC_PATH.col).doc(DOC_PATH.id).get().then(function (snap) {
      if (!snap.exists) return {};
      var d = snap.data() || {};
      var map = d.map || d.data || d.overrides || {};
      return (map && typeof map === "object") ? map : {};
    }).catch(function () { return null; });
  };

  w.naqaSaveCloudOverrides = function (map) {
    if (!ensureApp()) return Promise.reject(new Error("no-firebase"));
    var db = fs();
    if (!db) return Promise.reject(new Error("no-firestore"));
    var user = currentUser();
    if (!user) return Promise.reject(new Error("not-signed-in"));
    try {
      if (w.naqaIsAdminUid && !naqaIsAdminUid(user.uid)) {
        return Promise.reject(new Error("not-admin"));
      }
    } catch (e) {}

    var clean = sanitizeMap(map);
    var payload = {
      map: clean,
      updatedAt: Date.now(),
      updatedBy: String(user.uid || "")
    };
    if (!payload.updatedBy) return Promise.reject(new Error("not-signed-in"));

    var size = 0;
    try { size = JSON.stringify(payload).length; } catch (e) {
      return Promise.reject(new Error("bad-map"));
    }
    if (size > MAX_DOC_CHARS) {
      return Promise.reject(new Error("too-large:" + size));
    }

    return user.getIdToken(/* forceRefresh */ false).then(function () {
      try {
        if (firebase.firestore.FieldValue && firebase.firestore.FieldValue.serverTimestamp) {
          payload.updatedAt = firebase.firestore.FieldValue.serverTimestamp();
        }
      } catch (e) {}
      return db.collection(DOC_PATH.col).doc(DOC_PATH.id).set(payload, { merge: false });
    });
  };

  var A = w.NaqaAdmin = w.NaqaAdmin || {};
  A._ovMerge = ovMerge;
  A._ovStamp = ovStamp;
  A._ovMakeSnapshot = ovSnapshot;
  A._sanitizeMap = sanitizeMap;

  A.loadOverridesCloud = function () {
    if (A._loadOverridesPromise) return A._loadOverridesPromise;
    A._loadOverridesPromise = w.naqaLoadCloudOverrides().then(function (map) {
      if (!map) return false;
      var merged = ovMerge(A.overrides || {}, map, ovLoadTombstones(), Date.now());
      A.overrides = merged.map;
      ovSaveTombstones(merged.tombstones);
      A._ovSnapshot = ovSnapshot(merged.map);
      try {
        if (A.repairAllProductImgs) A.repairAllProductImgs();
      } catch (e) {}
      try { localStorage.setItem(A.KEY || "naqa_overrides", JSON.stringify(A.overrides)); } catch (e) {}
      return true;
    }).catch(function () { return false; }).then(function (v) {
      A._loadOverridesPromise = null;
      return v;
    });
    return A._loadOverridesPromise;
  };

  function cloudFailAr(ar, a, b) { return ar ? a : b; }
  function cloudFailKnown(code, fcode, ar) {
    if (code === "not-admin") return cloudFailAr(ar, "هذا الحساب غير مصرّح له بالكتابة.", "This account is not allowed to write.");
    if (code === "not-signed-in" || (fcode === "permission-denied" && !currentUser())) return cloudFailAr(ar, "ادخلي بحسابك أولاً.", "Sign in first.");
    if (code === "no-firestore" || code === "no-firebase") {
      return cloudFailAr(ar, "انحفظ على الجهاز. فعّلي Firestore لاحقاً للمزامنة.", "Saved on device. Enable Firestore for sync.");
    }
    if (code.indexOf("too-large") === 0) {
      return cloudFailAr(ar, "انحفظ على الجهاز. الصور المرفوعة كبيرة للمزامنة — استخدمي روابط صور (https) بدل الرفع المحلي.", "Saved on device. Local photos are too large for cloud — use https image URLs.");
    }
    return "";
  }
  function cloudFailNet(fcode, ar) {
    if (fcode === "permission-denied") {
      return cloudFailAr(ar, "انحفظ على الجهاز. Firestore رفض الكتابة (قواعد/صلاحية). تأكدي من نشر Rules وأنكِ مسجّلة دخول.", "Saved on device. Firestore permission denied — check Rules + sign-in.");
    }
    if (fcode === "unavailable" || fcode === "deadline-exceeded") {
      return cloudFailAr(ar, "انحفظ على الجهاز. الشبكة أو Firestore غير متاحين مؤقتاً.", "Saved on device. Network/Firestore temporarily unavailable.");
    }
    return "";
  }
  function cloudFailOther(code, fcode, ar) {
    var why = fcode || code || (ar ? "خطأ" : "error");
    return ar
      ? "انحفظ على الجهاز (المزامنة فشلت: " + why + ")."
      : "Saved on device (cloud failed: " + why + ").";
  }
  function cloudFailMessage(code, fcode, ar) {
    return cloudFailKnown(code, fcode, ar) || cloudFailNet(fcode, ar) || cloudFailOther(code, fcode, ar);
  }

  A.syncOverridesCloud = function () {
    if (A.requireAuth && !A.requireAuth("status")) {
      return Promise.resolve(false);
    }
    /* ختم المتغيّر، ثم دمج مع أحدث نسخة سحابية لكل منتج قبل الحفظ — لا دهس لعمل جهاز آخر */
    var now = Date.now();
    var stamped = ovStamp(A.overrides || {}, A._ovSnapshot || null, now);
    var tomb = ovLoadTombstones();
    stamped.deleted.forEach(function (id) { tomb[id] = now; });
    A.overrides = stamped.map;
    try { localStorage.setItem(A.KEY || "naqa_overrides", JSON.stringify(A.overrides)); } catch (e) {}
    ovSaveTombstones(tomb);

    var saveMerged = function (final) {
      var outgoing = Object.assign({}, final.map);
      Object.keys(final.tombstones).forEach(function (id) {
        outgoing[id] = { _del: true, updatedAt: final.tombstones[id] };
      });
      return w.naqaSaveCloudOverrides(outgoing).then(function () {
        A.overrides = final.map;
        A._ovSnapshot = ovSnapshot(final.map);
        ovSaveTombstones(final.tombstones);
        try { localStorage.setItem(A.KEY || "naqa_overrides", JSON.stringify(A.overrides)); } catch (e) {}
        if (A.setMsg) A.setMsg("status", A.lang === "en" ? "Saved to your account ✓" : "انحفظ على حسابك ✓");
        return true;
      });
    };

    return w.naqaLoadCloudOverrides().then(function (cloud) {
      var final = cloud ? ovMerge(stamped.map, cloud, tomb, now) : { map: stamped.map, tombstones: tomb };
      return saveMerged(final);
    }).catch(function (err) {
      var code = (err && err.message) || "";
      var fcode = (err && err.code) || "";
      var ar = A.lang !== "en";
      var detail = errText(err);
      try { console.warn("[naqa] cloud sync failed", err); } catch (e) {}

      if (A.setMsg) A.setMsg("status", cloudFailMessage(code, fcode, ar));
      try { if (A._lastCloudErr !== undefined) A._lastCloudErr = detail; } catch (e) {}
      return false;
    });
  };

  A.publishLive = function () {
    return A.syncOverridesCloud();
  };
  A.publish = function () {
    if (A.editingId != null && document.getElementById("editView") && !document.getElementById("editView").hidden && A.saveEdit) {
      A.saveEdit({ skipPublish: true });
    }
    try { localStorage.setItem(A.KEY || "naqa_overrides", JSON.stringify(A.overrides || {})); } catch (e) {}
    if (A.saveOrders) A.saveOrders();
    return A.syncOverridesCloud().then(function (ok) {
      if (A.setMsg) {
        A.setMsg("settingsStatus", ok
          ? (A.lang === "en" ? "Synced to account ✓" : "تمت المزامنة مع الحساب ✓")
          : (A.lang === "en" ? "Saved on this device" : "انحفظ على هذا الجهاز"));
      }
    });
  };

  w.naqaBootCloudOverridesForStore = function () {
    if (typeof mergeOverrides !== "function") return;
    /* W-61: one in-flight cloud load — the double boot tick must not
       fetch/merge twice. */
    if (w.__naqaOvBootPromise) return w.__naqaOvBootPromise;
    w.__naqaOvBootPromise = w.naqaLoadCloudOverrides().then(function (map) {
      if (!map) map = {};
      /* Respect admin stock: explicit 0 = out of stock. Only an invalid
         (non-numeric) override stock is dropped so the catalog value applies. */
      Object.keys(map).forEach(function (id) {
        var o = map[id];
        if (!o || typeof o !== "object") return;
        if (o.stock != null && o.stock !== "") {
          var sn = Number(o.stock);
          if (isFinite(sn)) o.stock = Math.max(0, sn); else delete o.stock;
        }
        if (o.hidden === true && (o.stock == null || Number(o.stock) >= 1)) {
          /* keep explicit hide only when stock ok — still allow hide */
        }
      });
      try {
        if (Object.keys(map).length) {
          sessionStorage.setItem("naqa_ov_pub_v2", JSON.stringify(map));
        }
        sessionStorage.removeItem("naqa_ov_pub_v1");
      } catch (e) {}
      if (!Object.keys(map).length) return;
      try {
        if (typeof mergeOverridesVersioned === "function") mergeOverridesVersioned(map, true);
        else mergeOverrides(map);
      } catch (e) {}
      try {
        if (typeof naqaForceCatalogStock === "function") naqaForceCatalogStock();
        if (typeof naqaUnhideIfEmptyCatalog === "function") naqaUnhideIfEmptyCatalog();
        /* Do NOT clear p.hidden after mergeOverrides (hide must stick), and do
           not overwrite stock here — override/catalog stock already applied. */
      } catch (e) {}
      var done = function () {
        try {
          var sig = typeof naqaOverridesSig === "function" ? naqaOverridesSig(map) : "";
          if (sig && sig === w.__naqaLastOvSig) return;
          w.__naqaLastOvSig = sig;
          if (w.__naqaBootQuietUntil && Date.now() < w.__naqaBootQuietUntil) {
            if (typeof naqaRequestRender === "function") naqaRequestRender({ delay: 120 });
            else if (typeof render === "function") render();
            return;
          }
          if (typeof naqaRequestRender === "function") naqaRequestRender({ delay: 40 });
          else if (typeof render === "function") render();
        } catch (e) {}
      };
      if (typeof w.naqaHydrateFsImages === "function") {
        w.naqaHydrateFsImages().then(done).catch(done);
      } else done();
    }).then(function () { w.__naqaOvBootPromise = null; }, function () { w.__naqaOvBootPromise = null; });
    return w.__naqaOvBootPromise;
  };
})(window);
