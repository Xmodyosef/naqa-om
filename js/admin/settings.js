(function (w) {
  var A = w.NaqaAdmin;
  var STORE_KEY = "naqa_store_cfg";
  var storeOpen = false;

  function scrubLegacyTokens() {
    try {
      if (A.TOKEN) {
        sessionStorage.removeItem(A.TOKEN);
        localStorage.removeItem(A.TOKEN);
      }
      sessionStorage.removeItem("naqa_gh_token");
      localStorage.removeItem("naqa_gh_token");
    } catch (e) {}
    var el = document.getElementById("token");
    if (el && el.parentNode) el.parentNode.removeChild(el);
  }

  function maskEmail(em) {
    em = String(em || "");
    var at = em.indexOf("@");
    if (at < 1) return em ? "••••" : "";
    var local = em.slice(0, at);
    var domain = em.slice(at + 1);
    var show = local.length <= 2 ? local[0] + "•" : local.slice(0, 2) + "•••";
    return show + "@" + domain;
  }

  function defaultStore() {
    return {
      wa: String(w.NAQA_WA || w.WA_NUMBER || "").replace(/\D/g, ""),
      bankName: String(w.NAQA_BANK_NAME || w.BANK_NAME || "").trim(),
      bankIban: String(w.NAQA_BANK_IBAN || w.BANK_IBAN || "").trim()
    };
  }

  function loadStoreCfg() {
    var base = defaultStore();
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return base;
      var o = JSON.parse(raw);
      if (!o || typeof o !== "object") return base;
      if (o.wa) base.wa = String(o.wa).replace(/\D/g, "") || base.wa;
      if (o.bankName != null) base.bankName = String(o.bankName).trim();
      if (o.bankIban != null) base.bankIban = String(o.bankIban).trim().replace(/\s+/g, " ");
    } catch (e) {}
    return base;
  }

  function applyStoreCfg(cfg) {
    if (!cfg) return;
    var wa = String(cfg.wa || "").replace(/\D/g, "");
    if (wa) {
      try { w.WA_NUMBER = wa; w.NAQA_WA = wa; } catch (e) {}
    }
    try { w.BANK_NAME = String(cfg.bankName || ""); w.NAQA_BANK_NAME = w.BANK_NAME; } catch (e2) {}
    try { w.BANK_IBAN = String(cfg.bankIban || ""); w.NAQA_BANK_IBAN = w.BANK_IBAN; } catch (e3) {}
    try {
      var a = document.getElementById("waAdmin");
      if (a && wa) a.href = "https://wa.me/" + wa;
    } catch (e4) {}
  }

  function saveStoreCfg(cfg) {
    var clean = {
      wa: String(cfg.wa || "").replace(/\D/g, ""),
      bankName: String(cfg.bankName || "").trim(),
      bankIban: String(cfg.bankIban || "").trim().replace(/\s+/g, " ")
    };
    try { localStorage.setItem(STORE_KEY, JSON.stringify(clean)); } catch (e) {}
    applyStoreCfg(clean);
    /* Cloud public doc for the store. Result is captured and surfaced
       (deep audit 2 §4.2): never claim "linked to the site" on failure. */
    var done = function (ok, err) {
      A._storeSync = {
        state: ok ? "synced" : "local_only",
        at: new Date().toISOString(),
        err: err ? String(err.code || err.message || err) : ""
      };
      return { clean: clean, ok: ok };
    };
    try {
      if (w.firebase && firebase.apps && firebase.apps.length && firebase.firestore) {
        var u = firebase.auth && firebase.auth().currentUser;
        if (u) {
          return firebase.firestore().collection("naqa").doc("store").set({
            wa: clean.wa,
            bankName: clean.bankName,
            bankIban: clean.bankIban,
            updatedAt: (firebase.firestore.FieldValue && firebase.firestore.FieldValue.serverTimestamp)
              ? firebase.firestore.FieldValue.serverTimestamp()
              : new Date().toISOString(),
            updatedBy: u.uid || ""
          }, { merge: true }).then(function () { return done(true); }, function (err) { return done(false, err); });
        }
      }
    } catch (eC) { return Promise.resolve(done(false, eC)); }
    return Promise.resolve(done(false, "not-signed-in"));
  }

  /* apply saved cfg as soon as module loads */
  try { applyStoreCfg(loadStoreCfg()); } catch (e0) {}

  function setTxt(ar, a, b) { return ar ? a : b; }

  function settingsSignedEmail() {
    var email = "";
    try { email = (A.fbUser && A.fbUser.email) || ""; } catch (e) {}
    try {
      if (!email && w.firebase && firebase.auth) {
        var u = firebase.auth().currentUser;
        if (u && u.email) email = u.email;
      }
    } catch (e2) {}
    return email;
  }

  function settingsPendingReviews() {
    var pendingR = 0;
    try {
      (A.reviews || []).forEach(function (r) { if (r && r.hidden) pendingR++; });
    } catch (eR) {}
    return pendingR;
  }

  function settingsCustomerCount() {
    var custN = 0;
    try {
      if (A.paintCustomers && A._customerCount != null) custN = A._customerCount;
      else if (A.orders) {
        var seen = {};
        (A.liveOrders ? A.liveOrders() : A.orders).forEach(function (o) {
          var k = String((o && (o.phone || o.mobile || o.name)) || "").trim();
          if (k) seen[k] = 1;
        });
        custN = Object.keys(seen).length;
      }
    } catch (eC) {}
    return custN;
  }

  function hubBtn(tab, ico, title, sub) {
    return '<button type="button" class="set-hub-card" data-go-tab="' + tab + '">'
      + '<span class="set-hub-ico" aria-hidden="true">' + ico + '</span>'
      + '<span class="set-hub-txt"><strong>' + title + '</strong><small>' + sub + '</small></span>'
      + '<span class="set-hub-chev" aria-hidden="true">‹</span>'
      + '</button>';
  }

  function settingsUnset(ar) { return setTxt(ar, "غير محدد", "Not set"); }

  function settingsReviewsSub(ar, pendingR) {
    if (ar) return pendingR ? (pendingR + " بانتظار") : "إدارة التقييمات";
    return pendingR ? (pendingR + " pending") : "Manage reviews";
  }

  function settingsHubHtml(ar, pendingR, custN) {
    return '<section class="set-card set-hub" id="setHubCard">'
      + '<div class="set-card-head"><span class="set-card-ico" aria-hidden="true">◎</span><h2 class="set-card-title">' + setTxt(ar, "العملاء والتفاعل", "Customers & engagement") + '</h2></div>'
      + '<div class="set-hub-grid">'
      + hubBtn("customers", "👤", setTxt(ar, "العملاء", "Customers"), setTxt(ar, (custN + " عميل"), (custN + " customers")))
      + hubBtn("reviews", "★", setTxt(ar, "التقييمات", "Reviews"), settingsReviewsSub(ar, pendingR))
      + hubBtn("finance", "﷼", setTxt(ar, "المالية", "Finance"), setTxt(ar, "مبيعات وتقارير", "Sales & reports"))
      + '</div>'
      + '</section>';
  }

  function settingsStoreFields(ar, cfg) {
    return '<div class="set-fields" id="storeFields">'
      + '<label class="set-field"><span class="set-field-lab">' + setTxt(ar, "واتساب", "WhatsApp") + '</span>'
      + '<input type="tel" id="setWa" class="set-input" dir="ltr" inputmode="tel" autocomplete="tel" placeholder="' + setTxt(ar, "رقم مع مفتاح الدولة", "Number with country code") + '" value="' + A.esc(cfg.wa) + '" /></label>'
      + '<label class="set-field"><span class="set-field-lab">' + setTxt(ar, "اسم البنك", "Bank name") + '</span>'
      + '<input type="text" id="setBankName" class="set-input" autocomplete="organization" value="' + A.esc(cfg.bankName) + '" /></label>'
      + '<label class="set-field"><span class="set-field-lab">IBAN</span>'
      + '<input type="text" id="setBankIban" class="set-input set-mono" dir="ltr" autocomplete="off" value="' + A.esc(cfg.bankIban) + '" /></label>'
      + '</div>'
      + '<div class="set-actions set-actions-row">'
      + '<button type="button" class="set-pill set-pill-solid" id="btnSaveStore">' + setTxt(ar, "حفظ", "Save") + '</button>'
      + '<button type="button" class="set-pill set-pill-ghost" id="btnCloseStore">' + setTxt(ar, "إغلاق", "Close") + '</button>'
      + '</div>';
  }

  function settingsStoreClosed(ar) {
    return '<div class="set-actions set-actions-row">'
      + '<button type="button" class="set-pill set-pill-solid" id="btnEditStore">' + setTxt(ar, "تعديل واتساب والبنك", "Edit WhatsApp and bank") + '</button>'
      + '</div>';
  }

  function settingsStoreHtml(ar, cfg) {
    /* ① المتجر — ملخص مغلق، التعديل يفتح ثم يُغلق بعد الحفظ */
    return '<section class="set-card" id="setStoreCard">'
      + '<div class="set-card-head"><span class="set-card-ico" aria-hidden="true">◈</span><h2 class="set-card-title">' + setTxt(ar, "المتجر", "Store") + '</h2></div>'
      + '<div class="set-list">'
      + '<div class="set-row"><span class="set-k">' + setTxt(ar, "واتساب", "WhatsApp") + '</span><span class="set-v set-mono" dir="ltr">' + (cfg.wa ? ("+" + A.esc(cfg.wa)) : settingsUnset(ar)) + '</span></div>'
      + '<div class="set-row"><span class="set-k">' + setTxt(ar, "اسم البنك", "Bank name") + '</span><span class="set-v">' + A.esc(cfg.bankName || settingsUnset(ar)) + '</span></div>'
      + '<div class="set-row"><span class="set-k">IBAN</span><span class="set-v set-mono" dir="ltr">' + A.esc(cfg.bankIban || settingsUnset(ar)) + '</span></div>'
      + '</div>'
      + (storeOpen ? settingsStoreFields(ar, cfg) : settingsStoreClosed(ar))
      + '<p class="set-card-hint">' + setTxt(ar,
          "الرقم يُحدَّث في أيقونة واتساب بالموقع وفي الطلبات. بدون رقم ثابت.",
          "The number updates the site WhatsApp icon and orders. No fixed number.") + '</p>'
      + '<p class="set-status" id="storeStatus" role="status" aria-live="polite"></p>'
      + '</section>';
  }

  function settingsAccountHtml(ar, email, emailMasked, signed, langLabel) {
    /* ② الحساب + لغة */
    return '<section class="set-card">'
      + '<div class="set-card-head"><span class="set-card-ico" aria-hidden="true">☺</span><h2 class="set-card-title">' + setTxt(ar, "الحساب", "Account") + '</h2></div>'
      + '<div class="set-list">'
      + '<div class="set-row"><span class="set-k">' + setTxt(ar, "الحالة", "Status") + '</span><span class="set-v set-ok">' + A.esc(signed) + '</span></div>'
      + (email
        ? ('<div class="set-row"><span class="set-k">' + setTxt(ar, "البريد", "Email") + '</span><span class="set-v set-mono" dir="ltr" id="emailRevealVal">' + A.esc(emailMasked) + '</span></div>')
        : ('<p class="set-card-note">' + setTxt(ar, "لا جلسة نشطة — العودة إلى شاشة الدخول.", "No active session — return to the sign-in screen.") + '</p>'))
      + '<div class="set-row"><span class="set-k">' + setTxt(ar, "لغة اللوحة", "Panel language") + '</span><span class="set-v" id="setLangVal">' + A.esc(langLabel) + '</span></div>'
      + '</div>'
      + '<div class="set-actions set-actions-row">'
      + (email ? '<button type="button" class="set-pill set-pill-ghost" id="btnRevealEmail">' + setTxt(ar, "إظهار / إخفاء البريد", "Show / hide email") + '</button>' : '')
      + '<button type="button" class="set-pill set-pill-solid" id="btnToggleLang">' + A.esc(A.t("langBtn") || setTxt(ar, "English", "Arabic")) + '</button>'
      + '</div>'
      + '<p class="set-card-hint">' + setTxt(ar,
          "تُدار كلمة السر من شاشة الدخول فقط. بعد تسجيل الدخول تتم المزامنة تلقائياً.",
          "Password is managed only on the sign-in screen. After sign-in, sync runs automatically.") + '</p>'
      + '<div class="set-actions set-actions-end">'
      + '<button type="button" class="set-pill set-pill-danger" id="btnLogout">' + setTxt(ar, "خروج من اللوحة", "Sign out") + '</button>'
      + '</div>'
      + '</section>';
  }

  function settingsSyncHtml(ar) {
    /* ③ المزامنة */
    return '<section class="set-card">'
      + '<div class="set-card-head"><span class="set-card-ico" aria-hidden="true">⇄</span><h2 class="set-card-title">' + setTxt(ar, "المزامنة", "Sync") + '</h2></div>'
      + '<p class="set-card-note">' + setTxt(ar,
          "سحب الطلبات من السحابة إلى هذا الجهاز، أو رفع نسخة احتياطية.",
          "Pull orders from the cloud to this device, or push a backup.") + '</p>'
      + '<div class="set-actions set-actions-row">'
      + '<button type="button" class="set-pill set-pill-solid" id="btnPullOrders">' + setTxt(ar, "سحب الطلبات", "Pull orders") + '</button>'
      + '<button type="button" class="set-pill set-pill-solid" id="btnPushOrders">' + setTxt(ar, "رفع الطلبات", "Push orders") + '</button>'
      + '</div>'
      + '<p class="set-status" id="settingsOrdersSync" role="status" aria-live="polite"></p>'
      + '<p class="set-status" id="settingsStatus" role="status" aria-live="polite"></p>'
      + '</section>';
  }

  function settingsThemeHtml(ar) {
    /* ④ المظهر */
    return '<section class="set-card">'
      + '<div class="set-card-head"><span class="set-card-ico" aria-hidden="true">◐</span><h2 class="set-card-title">' + setTxt(ar, "المظهر", "Appearance") + '</h2></div>'
      + '<div class="set-actions set-actions-row">'
      + '<button type="button" class="set-pill set-pill-solid" id="btnThemeToggle">' + setTxt(ar, "الوضع الليلي / النهاري", "Dark / light mode") + '</button>'
      + '</div>'
      + '</section>';
  }

  function settingsActivityHtml(ar) {
    /* ⑤ النشاط — زر ثم عرض */
    return '<section class="set-card" id="setActivityCard">'
      + '<div class="set-card-head"><span class="set-card-ico" aria-hidden="true">☰</span><h2 class="set-card-title">' + setTxt(ar, "سجل النشاط", "Activity log") + '</h2></div>'
      + '<p class="set-card-note">' + setTxt(ar,
          "سجل موجز لعمليات اللوحة (حفظ، مزامنة، تعديل).",
          "A brief log of panel actions (save, sync, edits).") + '</p>'
      + '<div class="set-actions set-actions-row" id="activityClosedBar">'
      + '<button type="button" class="set-pill set-pill-solid" id="btnOpenActivity">' + setTxt(ar, "عرض سجل النشاط", "View activity log") + '</button>'
      + '</div>'
      + '<div id="activityPanel" class="set-act-panel" hidden>'
      + '<div class="set-actions set-actions-row" style="margin-top:0;margin-bottom:8px">'
      + '<button type="button" class="set-pill set-pill-ghost" id="btnCloseActivity">' + setTxt(ar, "إغلاق", "Close") + '</button>'
      + '<button type="button" class="set-pill set-pill-ghost" id="btnClearActivity">' + setTxt(ar, "مسح السجل", "Clear log") + '</button>'
      + '</div>'
      + '<div id="activityBox" class="set-activity"></div>'
      + '</div>'
      + '</section>';
  }

  function settingsMarkup(ar, cfg, email, emailMasked, signed, langLabel, pendingR, custN) {
    return '<div class="settings-stack">'
      + settingsHubHtml(ar, pendingR, custN)
      + settingsStoreHtml(ar, cfg)
      + settingsAccountHtml(ar, email, emailMasked, signed, langLabel)
      + settingsSyncHtml(ar)
      + settingsThemeHtml(ar)
      + settingsActivityHtml(ar)
      + '</div>';
  }

  function ensureSettingsHub(box) {
    if (box._hubBound) return;
    box._hubBound = true;
    box.addEventListener("click", function (e) {
      var b = e.target.closest("[data-go-tab]");
      if (!b || !A.go) return;
      e.preventDefault();
      A.go(b.getAttribute("data-go-tab"), "", { push: true });
    });
  }

  function paintSettingsFoot() {
    try {
      if (A.activity && A.activity.render) A.activity.render(document.getElementById("activityBox"));
    } catch (eAct) {}
    try { if (A.paintOrdersSyncStatus) A.paintOrdersSyncStatus(); } catch (eSync) {}
    try {
      if (A._storeSync && A._storeSync.state) {
        A.setMsg("storeStatus", A._storeSync.state === "synced" ? A.t("sync_store_ok") : A.t("sync_store_local"));
      }
    } catch (eStore) {}
  }

  function showSettingsActivity(on, actPanel, actClosed) {
    if (actPanel) actPanel.hidden = !on;
    if (actClosed) actClosed.hidden = !!on;
    if (!on) return;
    try {
      if (A.activity && A.activity.render) A.activity.render(document.getElementById("activityBox"));
    } catch (e) {}
  }
  function clearSettingsActivity(ar) {
    var ask = ar ? "مسح سجل النشاط؟" : "Clear the activity log?";
    if (!confirm(ask)) return;
    try {
      localStorage.removeItem("naqa_activity_log");
    } catch (e) {}
    try {
      if (A.activity && A.activity.render) A.activity.render(document.getElementById("activityBox"));
    } catch (e2) {}
    A.setMsg("settingsStatus", ar ? "تم مسح سجل النشاط." : "Activity log cleared.");
  }
  function bindSettingsActivity(ar) {
    var actPanel = document.getElementById("activityPanel");
    var actClosed = document.getElementById("activityClosedBar");
    var openAct = document.getElementById("btnOpenActivity");
    var closeAct = document.getElementById("btnCloseActivity");
    var clearAct = document.getElementById("btnClearActivity");
    if (openAct) openAct.onclick = function () { showSettingsActivity(true, actPanel, actClosed); };
    if (closeAct) closeAct.onclick = function () { showSettingsActivity(false, actPanel, actClosed); };
    if (clearAct) clearAct.onclick = function () { clearSettingsActivity(ar); };
  }

  function bindSettingsStore(ar) {
    /* حفظ المتجر */
    var editBtn = document.getElementById("btnEditStore");
    if (editBtn) editBtn.onclick = function () { storeOpen = true; A.paintSettings(); };
    var closeStore = document.getElementById("btnCloseStore");
    if (closeStore) closeStore.onclick = function () { storeOpen = false; A.paintSettings(); };
    var saveBtn = document.getElementById("btnSaveStore");
    if (!saveBtn) return;
    saveBtn.onclick = function () { saveSettingsStore(ar); };
  }
  function afterStoreSave(ar, res) {
    var saved = res.clean;
    storeOpen = false;
    A.paintSettings();
    A.setMsg("storeStatus", res.ok ? A.t("sync_store_ok") : A.t("sync_store_local"));
    try {
      if (A.activity && A.activity.log) A.activity.log(ar ? "حفظ بيانات المتجر" : "Store details saved", (saved.wa || "") + (res.ok ? "" : " (local only)"));
    } catch (eL) {}
    try {
      var waOrders = document.getElementById("waOrders");
      if (waOrders && saved.wa) waOrders.href = "https://wa.me/" + saved.wa;
    } catch (eW) {}
  }
  function saveSettingsStore(ar) {
    var waEl = document.getElementById("setWa");
    var bnEl = document.getElementById("setBankName");
    var biEl = document.getElementById("setBankIban");
    var wa = (waEl && waEl.value || "").replace(/\D/g, "");
    if (wa.length < 8 || wa.length > 16) {
      A.setMsg("storeStatus", ar ? "أدخل رقم واتساب كاملاً مع مفتاح الدولة." : "Enter the full WhatsApp number with country code.");
      return;
    }
    saveStoreCfg({
      wa: wa,
      bankName: bnEl ? bnEl.value : "",
      bankIban: biEl ? biEl.value : ""
    }).then(function (res) { afterStoreSave(ar, res); });
  }

  function bindSettingsEmail(email, emailMasked) {
    var revealed = false;
    var rev = document.getElementById("btnRevealEmail");
    if (!rev) return;
    rev.onclick = function () {
      var val = document.getElementById("emailRevealVal");
      if (!val || !email) return;
      revealed = !revealed;
      val.textContent = revealed ? email : emailMasked;
    };
  }

  function bindSettingsLang() {
    var langBtn = document.getElementById("btnToggleLang");
    if (!langBtn) return;
    langBtn.onclick = function () {
      var next = A.lang === "en" ? "ar" : "en";
      if (A.setLang) {
        A.setLang(next);
        /* repaint after dict load */
        setTimeout(function () {
          if (A.paintSettings) A.paintSettings();
        }, 80);
      } else {
        A.lang = next;
        try { localStorage.setItem("naqa_admin_lang", next); } catch (e) {}
        A.paintSettings();
      }
    };
  }

  function bindSettingsPull(ar) {
    var pullO = document.getElementById("btnPullOrders");
    if (!pullO) return;
    pullO.onclick = function () { runSettingsPull(ar); };
  }
  function settingsPullMsg(ar, ok) {
    if (ok) return ar ? "تم سحب الطلبات ✓" : "Orders pulled ✓";
    return ar ? "لا طلبات سحابية أو تعذّر السحب." : "No cloud orders, or pull failed.";
  }
  function runSettingsPull(ar) {
    if (!A.pullOrdersCloud) {
      A.setMsg("settingsStatus", ar ? "المزامنة غير مفعّلة حالياً." : "Sync is not available yet.");
      return;
    }
    A.setMsg("settingsStatus", ar ? "جاري السحب…" : "Pulling…");
    A.pullOrdersCloud().then(function (ok) {
      A.setMsg("settingsStatus", settingsPullMsg(ar, ok));
      if (ok && A.paintOrders) A.paintOrders();
      try { if (A.activity && A.activity.log) A.activity.log(ar ? "سحب طلبات" : "Pull orders", ok ? "ok" : "fail"); } catch (e) {}
    }).catch(function () {
      A.setMsg("settingsStatus", ar ? "تعذّر السحب." : "Pull failed.");
    });
  }

  function bindSettingsPush(ar) {
    var pushO = document.getElementById("btnPushOrders");
    if (!pushO) return;
    pushO.onclick = function () {
      if (!A.pushOrdersCloud) {
        A.setMsg("settingsStatus", ar ? "المزامنة غير مفعّلة حالياً." : "Sync is not available yet.");
        return;
      }
      A.setMsg("settingsStatus", ar ? "جاري الرفع…" : "Pushing…");
      A.pushOrdersCloud().then(function (ok) {
        A.setMsg("settingsStatus", ok
          ? (ar ? "تم رفع الطلبات ✓" : "Orders pushed ✓")
          : (ar ? "تعذّر الرفع — تحقق من تسجيل الدخول." : "Push failed — check sign-in."));
        try { if (A.activity && A.activity.log) A.activity.log(ar ? "رفع طلبات" : "Push orders", ok ? "ok" : "fail"); } catch (e) {}
      }).catch(function () {
        A.setMsg("settingsStatus", ar ? "تعذّر الرفع." : "Push failed.");
      });
    };
  }

  function hideSettingsPanel(ar) {
    var tools = document.getElementById("tools");
    var tabs = document.getElementById("tabs");
    var save = document.getElementById("savebar");
    var pin = document.getElementById("pin");
    if (tools) tools.hidden = true;
    if (tabs) tabs.hidden = true;
    if (save) save.hidden = true;
    if (pin) pin.hidden = false;
    try {
      document.body.classList.add("naqa-locked");
      document.body.classList.remove("naqa-open");
    } catch (e) {}
    if (A.clearSession) A.clearSession();
    if (A.forgetToken) A.forgetToken();
    scrubLegacyTokens();
    var fbLogin = document.getElementById("fbLogin");
    if (fbLogin) fbLogin.hidden = false;
    if (A.setMsg) A.setMsg("pinMsg", A.t("fb_signedOut") || setTxt(ar, "تم الخروج.", "Signed out."));
  }

  function bindSettingsLogout(ar) {
    var logout = document.getElementById("btnLogout");
    if (!logout) return;
    logout.onclick = function () {
      var ask = A.t("setOutAsk") || setTxt(ar, "خروج من لوحة التحكم؟", "Leave the admin?");
      if (!confirm(ask)) return;
      scrubLegacyTokens();
      if (A.fbSignOut) A.fbSignOut().then(function () { hideSettingsPanel(ar); }, function () { hideSettingsPanel(ar); });
      else hideSettingsPanel(ar);
    };
  }

  A.paintSettings = function () {
    var box = document.getElementById("settingsBox");
    if (!box) return;
    scrubLegacyTokens();

    var ar = A.lang !== "en";
    var email = settingsSignedEmail();
    var cfg = loadStoreCfg();
    applyStoreCfg(cfg);
    var emailMasked = maskEmail(email);
    var signed = email
      ? setTxt(ar, "مسجّل الدخول ✓", "Signed in ✓")
      : setTxt(ar, "غير مسجّل", "Not signed in");
    var langLabel = A.lang === "en" ? "English" : "العربية";
    var pendingR = settingsPendingReviews();
    var custN = settingsCustomerCount();

    ensureSettingsHub(box);
    box.innerHTML = settingsMarkup(ar, cfg, email, emailMasked, signed, langLabel, pendingR, custN);
    paintSettingsFoot();
    bindSettingsActivity(ar);
    bindSettingsStore(ar);
    bindSettingsEmail(email, emailMasked);
    bindSettingsLang();
    bindSettingsPull(ar);
    bindSettingsPush(ar);
    var th = document.getElementById("btnThemeToggle");
    if (th) th.onclick = function () { if (A.toggleAdminTheme) A.toggleAdminTheme(); };
    bindSettingsLogout(ar);
  };

  A.saveLocal = function () {
    if (A.editingId != null && document.getElementById("editView") && !document.getElementById("editView").hidden && A.saveEdit) A.saveEdit();
    try { localStorage.setItem(A.KEY, JSON.stringify(A.overrides)); } catch (e) {}
    A.saveOrders();
    A.setMsg("status", A.t("savedDev"));
    A.setMsg("orderStatus", A.t("savedOrders"));
    A.setMsg("settingsStatus", A.t("saved"));
  };

  A.readToken = function () { return ""; };
  A.keepToken = function () {};
  A.forgetToken = function () {
    try {
      if (A.TOKEN) {
        sessionStorage.removeItem(A.TOKEN);
        localStorage.removeItem(A.TOKEN);
      }
      sessionStorage.removeItem("naqa_gh_token");
      localStorage.removeItem("naqa_gh_token");
    } catch (e) {}
    var el = document.getElementById("token");
    if (el) el.value = "";
  };

  A.publishLive = function () {
    if (A.requireAuth && !A.requireAuth("settingsStatus")) return Promise.resolve(false);
    if (A.syncOverridesCloud) return A.syncOverridesCloud();
    try { localStorage.setItem(A.KEY, JSON.stringify(A.overrides || {})); } catch (e) {}
    if (A.setMsg) A.setMsg("status", A.lang === "en" ? "Saved on this device" : "انحفظ على الجهاز");
  };

  A.publish = function () {
    if (A.requireAuth && !A.requireAuth("settingsStatus")) return Promise.resolve(false);
    if (A.editingId != null && document.getElementById("editView") && !document.getElementById("editView").hidden && A.saveEdit) {
      A.saveEdit({ skipPublish: true });
    }
    try { localStorage.setItem(A.KEY, JSON.stringify(A.overrides || {})); } catch (e) {}
    if (A.saveOrders) A.saveOrders();
    if (A.syncOverridesCloud) return A.syncOverridesCloud();
    if (A.setMsg) A.setMsg("settingsStatus", A.lang === "en" ? "Saved on this device" : "انحفظ على الجهاز");
  };
})(window);
