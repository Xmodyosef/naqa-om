(function (w) {
  "use strict";

  /**
   * Naqa Admin Auth Gate — finite state machine (no UI races)
   * States: booting | guest | open
   * Evidence-based rewrite: previous hang was lockUI/setPending/showFbOnly/openAdmin
   * fighting over body classes while unlockUI never cleared #tools[hidden].
   */

  var A = w.NaqaAdmin = w.NaqaAdmin || {};
  A.fbUser = null;
  var EMAIL_KEY = "naqa_admin_last_email";
  var AUTH_HINT_KEY = "naqa_admin_authed";
  var _busy = false;
  var _authReady = false;
  var _state = "booting"; /* booting | guest | open */
  var _unsubAuth = null;

  function $(id) { return document.getElementById(id); }

  function markAuthed() {
    try { localStorage.setItem(AUTH_HINT_KEY, "1"); } catch (e) {}
    try { document.documentElement.classList.add("naqa-expect-auth"); } catch (e) {}
  }
  function clearAuthed() {
    try { localStorage.removeItem(AUTH_HINT_KEY); } catch (e) {}
    try { document.documentElement.classList.remove("naqa-expect-auth"); } catch (e) {}
  }

  function t(key, fallback) {
    try {
      if (A.t) {
        var v = A.t(key, fallback);
        if (v != null && v !== "" && v !== key) return v;
        if (v != null && v !== "" && fallback == null) return v;
      }
    } catch (e) {}
    return fallback != null ? fallback : key;
  }

  function setMsg(text, kind) {
    var msg = $("pinMsg");
    if (!msg) return;
    msg.textContent = text || "";
    msg.classList.remove("is-ok", "is-err", "is-info");
    if (text) {
      msg.classList.add(kind === "ok" ? "is-ok" : kind === "info" ? "is-info" : "is-err");
    }
  }

  function setBusy(on, which) {
    _busy = !!on;
    ["fbGo", "fbGoogle", "fbReset", "fbTogglePass"].forEach(function (id) {
      var el = $(id);
      if (el) el.disabled = !!on && id !== "fbTogglePass";
    });
    ["fbGo", "fbGoogle"].forEach(function (id) {
      var btn = $(id);
      if (!btn) return;
      var spin = btn.querySelector(".auth-btn-spin");
      var active = on && (!which || which === id);
      if (spin) spin.hidden = !active;
      btn.setAttribute("aria-busy", active ? "true" : "false");
    });
  }

  /* W-38: no published email fingerprints. Password reset is neutral —
     it never reveals whether an address is an admin account. */
  function adminContinueUrl() {
    return "https://naqa-om.firebaseapp.com";
  }

  function renderAuthBoot(body, boot, pin, tools, tabs) {
    try { body.classList.add("naqa-locked", "naqa-auth-pending"); } catch (e) {}
    if (boot) {
      boot.hidden = false;
      var tx = $("authBootText");
      if (tx) tx.textContent = t("fb_booting", "جاري فتح اللوحة…");
    }
    if (pin) pin.hidden = true;
    if (tools) tools.hidden = true;
    if (tabs) tabs.hidden = true;
  }

  function authRecallEmail() {
    try {
      var last = localStorage.getItem(EMAIL_KEY) || "";
      if (last && $("fbEmail") && !$("fbEmail").value) $("fbEmail").value = last;
    } catch (e) {}
  }

  function renderAuthGuest(body, boot, pin, tools, tabs, msgText, msgKind) {
    clearAuthed();
    try {
      body.classList.remove("naqa-optimistic");
      body.classList.add("naqa-locked");
    } catch (e) {}
    if (boot) boot.hidden = true;
    if (pin) pin.hidden = false;
    if (tools) tools.hidden = true;
    if (tabs) tabs.hidden = true;
    if ($("fbLogin")) $("fbLogin").hidden = false;
    if ($("pinRow")) $("pinRow").hidden = true;
    authRecallEmail();
    applyAuthLang();
    if (msgText) setMsg(msgText, msgKind || "err");
  }

  function renderAuthOpen(body, boot, pin, tools, tabs) {
    markAuthed();
    try {
      body.classList.remove("naqa-optimistic");
      body.classList.add("naqa-open");
    } catch (e) {}
    if (boot) boot.hidden = true;
    if (pin) pin.hidden = true;
    if (tools) tools.hidden = false; /* critical: attribute + CSS */
    if (tabs) tabs.hidden = false;
    setMsg("");
  }

  /**
   * Single UI renderer — only entry that mutates gate/shell visibility.
   * booting: boot text only
   * guest: login form only
   * open: admin shell only
   */
  function renderAuthUI(state, msgText, msgKind) {
    _state = state;
    var boot = $("authBoot");
    var pin = $("pin");
    var tools = $("tools");
    var tabs = $("tabs");
    var body = document.body;

    try {
      body.classList.remove("naqa-auth-pending", "naqa-locked", "naqa-open");
    } catch (e) {}

    if (state === "booting") {
      renderAuthBoot(body, boot, pin, tools, tabs);
      return;
    }

    if (state === "guest") {
      renderAuthGuest(body, boot, pin, tools, tabs, msgText, msgKind);
      return;
    }

    /* open */
    renderAuthOpen(body, boot, pin, tools, tabs);
  }

  function applyAuthLangPin(en) {
    var pin = $("pin");
    if (pin) {
      pin.setAttribute("dir", en ? "ltr" : "rtl");
      pin.setAttribute("lang", en ? "en" : "ar");
    }
    var lead = $("pinLead");
    if (lead) lead.textContent = t("fb_welcome", en ? "Welcome to the Naqa panel ✨" : "مرحباً بكِ في لوحة نقاء ✨");
    var note = $("pinNote");
    if (note) note.textContent = t("fb_welcomeNote", en ? "A calm place to manage orders, products, and customers." : "ادخلي بحسابك لإدارة الطلبات والمنتجات.");
    var hint = $("fbPassHint");
    if (hint) hint.textContent = t("fb_hint", en ? "Sign in with the email and password saved on this device." : "ادخلي بالإيميل وكلمة السر المحفوظة على جهازك.");
  }
  function applyAuthLangFields(en) {
    if ($("fbEmailLabel")) $("fbEmailLabel").textContent = t("fb_email", en ? "Email" : "البريد الإلكتروني");
    if ($("fbPassLabel")) $("fbPassLabel").textContent = t("fb_pass", en ? "Password" : "كلمة المرور");
    if ($("fbGoLabel")) $("fbGoLabel").textContent = t("fb_go", en ? "Sign in" : "تسجيل الدخول");
    else if ($("fbGo")) $("fbGo").textContent = t("fb_go", en ? "Sign in" : "تسجيل الدخول");
  }
  function applyAuthLangActions(en) {
    applyAuthLangFields(en);
    if ($("fbGoogleLabel")) $("fbGoogleLabel").textContent = t("fb_google", en ? "Continue with Google" : "المتابعة مع Google");
    if ($("fbGoogle")) $("fbGoogle").setAttribute("aria-label", t("fb_google", en ? "Continue with Google" : "المتابعة مع Google"));
    if ($("fbReset")) $("fbReset").textContent = t("fb_forgot", en ? "Forgot password?" : "نسيت كلمة المرور؟");
    if ($("fbOr")) $("fbOr").textContent = t("fb_or", en ? "or" : "أو");
  }
  function applyAuthLangNotes(en) {
    if ($("fbNoteSession")) $("fbNoteSession").textContent = t("fb_session", en ? "Your session stays on this device until you sign out." : "تبقى الجلسة على هذا الجهاز حتى تسجّلي الخروج.");
    if ($("fbNoteSave")) $("fbNoteSave").textContent = t("fb_save", en ? "After a successful sign-in, the browser may offer to save email and password for this site only." : "بعد دخول ناجح قد يقترح المتصفح حفظ الإيميل وكلمة السر لهذا الموقع فقط.");
    if ($("fbNoteGoogle")) $("fbNoteGoogle").textContent = t("fb_googleNote", en ? "Google is optional. If it fails, use email. Domain: xmodyosef.github.io" : "Google اختياري. إن لم يعمل استخدمي الإيميل. النطاق: xmodyosef.github.io");
    applyAuthLangInputs(en);
  }
  function applyAuthLangInputs(en) {
    var email = $("fbEmail");
    var pass = $("fbPass");
    if (email) { email.setAttribute("dir", "ltr"); email.style.unicodeBidi = "isolate"; }
    if (pass) { pass.setAttribute("dir", "ltr"); pass.style.unicodeBidi = "isolate"; }
    var tog = $("fbTogglePass");
    if (tog) {
      var show = pass && pass.type === "password";
      tog.setAttribute("aria-label", t(show ? "fb_showPass" : "fb_hidePass", show ? (en ? "Show password" : "إظهار كلمة المرور") : (en ? "Hide password" : "إخفاء كلمة المرور")));
    }
  }
  function applyAuthLang() {
    var en = A.lang === "en";
    applyAuthLangPin(en);
    applyAuthLangActions(en);
    applyAuthLangNotes(en);
    A.fbApplyLabels = applyAuthLang;
  }

  var AUTH_ERR_MAP = {
    "auth/popup-blocked": ["fb_popup", "اسمحي بالنوافذ المنبثقة."],
    "auth/popup-closed-by-user": ["fb_popupClosed", "أُغلقت نافذة Google."],
    "auth/cancelled-popup-request": ["fb_popupClosed", "أُغلقت نافذة Google."],
    "auth/operation-not-allowed": ["fb_providerOff", "فعّلي الطريقة في Firebase Authentication."],
    "auth/unauthorized-domain": ["fb_domain", "أضيفي xmodyosef.github.io في Firebase → Authorized domains."],
    "auth/unauthorized-continue-uri": ["fb_domain", "أضيفي xmodyosef.github.io في Firebase → Authorized domains."],
    "auth/invalid-continue-uri": ["fb_domain", "أضيفي xmodyosef.github.io في Firebase → Authorized domains."],
    "auth/user-not-found": ["fb_badOrCreate", "الإيميل أو كلمة السر غير صحيحة."],
    "auth/wrong-password": ["fb_badOrCreate", "الإيميل أو كلمة السر غير صحيحة."],
    "auth/invalid-credential": ["fb_badOrCreate", "الإيميل أو كلمة السر غير صحيحة."],
    "auth/invalid-email": ["fb_badOrCreate", "الإيميل أو كلمة السر غير صحيحة."],
    "auth/too-many-requests": ["fb_rate", "محاولات كثيرة. انتظري قليلاً."],
    "auth/network-request-failed": ["fb_network", "مشكلة شبكة. تحققي من الإنترنت."]
  };
  var AUTH_CTX_FALLBACK = {
    google: ["fb_googleOff", "تعذّر Google."],
    reset: ["fb_resetFail", "تعذّر إرسال رابط الاستعادة."]
  };
  function authErrCodeTail(code) {
    return code ? " (" + code.replace("auth/", "") + ")" : "";
  }
  function mapAuthError(err, context) {
    var code = (err && err.code) || "";
    var mapped = AUTH_ERR_MAP[code];
    if (mapped) return t(mapped[0], mapped[1]);
    var fb = AUTH_CTX_FALLBACK[context] || ["fb_bad", "تعذّر تسجيل الدخول."];
    return t(fb[0], fb[1]) + authErrCodeTail(code);
  }

  function needEmailPass() {
    var email = ($("fbEmail") && $("fbEmail").value || "").trim();
    var pass = ($("fbPass") && $("fbPass").value || "");
    if (!email || !pass) {
      setMsg(t("fb_need", "أدخلي الإيميل وكلمة السر."), "err");
      return null;
    }
    if (pass.length < 6) {
      setMsg(t("fb_passShort", "كلمة السر 6 أحرف على الأقل."), "err");
      return null;
    }
    return { email: email, pass: pass };
  }

  function offerPasswordSave(email, pass) {
    try {
      if (!email || !pass) return;
      if (w.PasswordCredential && navigator.credentials && navigator.credentials.store) {
        var cred = new w.PasswordCredential({
          id: email,
          password: pass,
          name: A.lang === "en" ? "Naqa · Admin" : "نقاء · لوحة التحكم"
        });
        navigator.credentials.store(cred).catch(function () {});
      }
    } catch (e) {}
  }

  function offerGoogleSave(user) {
    try {
      if (!user || !user.email) return;
      if (w.FederatedCredential && navigator.credentials && navigator.credentials.store) {
        var cred = new w.FederatedCredential({
          id: user.email,
          name: user.displayName || user.email,
          provider: "https://accounts.google.com",
          iconURL: user.photoURL || undefined
        });
        navigator.credentials.store(cred).catch(function () {});
      }
    } catch (e) {}
  }

  function preventSilentReentry() {
    try {
      if (navigator.credentials && navigator.credentials.preventSilentAccess) {
        navigator.credentials.preventSilentAccess();
      }
    } catch (e) {}
  }

  function sendPasswordReset(email) {
    return firebase.auth().sendPasswordResetEmail(email).catch(function (err) {
      var c = (err && err.code) || "";
      if (c === "auth/unauthorized-continue-uri" || c === "auth/invalid-continue-uri" || c === "auth/missing-continue-uri") {
        return firebase.auth().sendPasswordResetEmail(email, {
          url: adminContinueUrl(),
          handleCodeInApp: false
        });
      }
      throw err;
    });
  }

  function enterOpen(user) {
    A.fbUser = user;
    renderAuthUI("open");
    setBusy(false);
    try { if (A.touchSession) A.touchSession(); } catch (e) {}
    try { if (A.openAdmin) A.openAdmin(); } catch (e) {}
    function afterModules() {
      try {
        if (A.refreshProductsFromBundle) A.refreshProductsFromBundle();
      } catch (e) {}
      try { if (A.openAdmin) A.openAdmin(); } catch (e) {}
      try {
        if (A.paintList) A.paintList("");
        if (A.paintDashboard) A.paintDashboard();
        if (A.paintOrders) A.paintOrders();
      } catch (e) {}
    }
    /* Always ensure modules+catalog load (idempotent if already loaded) */
    if (A.loadAdminModules) {
      A.loadAdminModules().then(afterModules).catch(afterModules);
    } else {
      afterModules();
    }
  }

  function rejectUser(msg) {
    A.fbUser = null;
    clearAuthed();
    preventSilentReentry();
    firebase.auth().signOut().catch(function () {}).then(function () {
      _authReady = true;
      renderAuthUI("guest", msg || t("fb_notAllowed", "هذا الحساب غير مصرّح له."), "err");
      setBusy(false);
    });
  }

  function uidAllowed(uid) {
    try {
      if (w.naqaIsAdminUid) return !!naqaIsAdminUid(uid);
    } catch (e) {}
    return false; /* fail-closed: a missing UID helper must not open the gate (W-23a) */
  }

  /**
   * Allow path (W-23a): the Firestore-rules UID list is the single source of truth.
   * UID hit → open in the same tick (0 await). Any other signed-in user is rejected,
   * even if their email hash matches — an email-only admin would open the UI while
   * every cloud write fails permission-denied and local data silently diverges.
   * Password reset is neutral (W-38): no email fingerprint list is consulted.
   */
  function handleUser(user) {
    if (!user) {
      A.fbUser = null;
      renderAuthUI("guest");
      return;
    }
    if (uidAllowed(user.uid)) {
      enterOpen(user);
      return;
    }
    rejectUser(t("fb_uidNotAllowed", "هذا الحساب غير مصرّح له كأدمن. أضف الـ UID في قواعد Firestore وإعدادات الأدمن ثم حاول مرة أخرى."));
  }

  function doLogin() {
    if (_busy) return;
    var cred = needEmailPass();
    if (!cred) return;
    setBusy(true, "fbGo");
    setMsg(t("fb_wait", "جاري التحقق…"), "info");
    /* No email pre-block (W-23a): sign in, then handleUser enforces the rules UID list. */
    firebase.auth().signInWithEmailAndPassword(cred.email, cred.pass).then(function () {
      try { localStorage.setItem(EMAIL_KEY, cred.email); } catch (e) {}
      offerPasswordSave(cred.email, cred.pass);
      /* onAuthStateChanged will enterOpen */
    }).catch(function (err) {
      setMsg(mapAuthError(err, "login"), "err");
      setBusy(false);
    });
  }

  function doGoogle() {
    if (_busy) return;
    setBusy(true, "fbGoogle");
    setMsg(t("fb_wait", "جاري التحقق…"), "info");
    var provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    firebase.auth().signInWithPopup(provider).then(function (result) {
      offerGoogleSave((result && result.user) || null);
      /* onAuthStateChanged handles allow-list + open */
    }).catch(function (err) {
      setBusy(false);
      setMsg(mapAuthError(err, "google"), "err");
    });
  }

  function doReset() {
    if (_busy) return;
    var email = ($("fbEmail") && $("fbEmail").value || "").trim();
    if (!email) {
      setMsg(t("fb_needEmail", "أدخلي الإيميل أولاً."), "err");
      return;
    }
    setBusy(true);
    setMsg(t("fb_wait", "جاري الإرسال…"), "info");
    /* W-38 neutral reset: same answer whether or not the address is an
       admin account; only a malformed address is reported as such. */
    sendPasswordReset(email).then(function () {
      setMsg(t("fb_resetNeutral", "إن كان هذا البريد مسجلاً كحساب أدمن فسيصله رابط الاستعادة."), "ok");
    }).catch(function (err) {
      if (err && err.code === "auth/invalid-email") setMsg(mapAuthError(err, "reset"), "err");
      else setMsg(t("fb_resetNeutral", "إن كان هذا البريد مسجلاً كحساب أدمن فسيصله رابط الاستعادة."), "ok");
    }).finally(function () { setBusy(false); });
  }

  A.fbSignOut = function () {
    if (!w.firebase || !firebase.auth) {
      renderAuthUI("guest");
      return Promise.resolve();
    }
    return firebase.auth().signOut().then(function () {
      A.fbUser = null;
      clearAuthed();
      preventSilentReentry();
      _authReady = true;
      renderAuthUI("guest", t("fb_signedOut", "تم تسجيل الخروج."), "info");
    });
  };

  function naqaFixLoginFields() {
    var email = $("fbEmail");
    var pass = $("fbPass");
    if (email) {
      try {
        email.type = "email";
        email.name = "username";
        email.setAttribute("autocomplete", "username");
      } catch (e) {}
    }
    if (pass) {
      try {
        pass.type = "password";
        pass.name = "password";
        pass.setAttribute("autocomplete", "current-password");
      } catch (e) {}
    }
  }

  function bindTogglePass() {
    var tog = $("fbTogglePass");
    var pass = $("fbPass");
    if (!tog || !pass || tog._bound) return;
    tog._bound = true;
    tog.onclick = function () {
      var show = pass.type === "password";
      pass.type = show ? "text" : "password";
      tog.textContent = show ? "🙈" : "👁";
    };
  }

  function bindForms() {
    var form = $("fbForm");
    if (form && !form._bound) {
      form._bound = true;
      form.addEventListener("submit", function (ev) {
        ev.preventDefault();
        doLogin();
      });
    }
    var google = $("fbGoogle");
    if (google && !google._bound) {
      google._bound = true;
      google.onclick = function () { doGoogle(); };
    }
    var reset = $("fbReset");
    if (reset && !reset._bound) {
      reset._bound = true;
      reset.onclick = function () { doReset(); };
    }
  }

  A.fbBoot = function () {
    /* Do NOT call renderAuthUI("booting") here — it flashes login/shell.
       Keep HTML first-paint: guest form OR optimistic open. */
    applyAuthLang();
    naqaFixLoginFields();
    bindTogglePass();
    bindForms();

    if (!w.naqaFirebaseEnabled || !naqaFirebaseEnabled()) {
      _authReady = true;
      renderAuthUI("guest", t("fb_loadFail", "Firebase غير مفعّل."), "err");
      return;
    }
    if (!w.firebase || !firebase.apps) {
      _authReady = true;
      renderAuthUI("guest", t("fb_loadFail", "مكتبة Firebase لم تُحمّل."), "err");
      return;
    }
    try {
      if (!firebase.apps.length) firebase.initializeApp(w.NAQA_FIREBASE);
    } catch (e) {
      _authReady = true;
      renderAuthUI("guest", t("fb_loadFail", "فشل تهيئة Firebase."), "err");
      return;
    }

    /**
     * Latency budget (engineering):
     * - Register onAuthStateChanged IMMEDIATELY (do not await setPersistence).
     * - setPersistence(LOCAL) fire-and-forget for future sign-ins.
     * - If auth.currentUser already hydrated → handle same tick.
     * - Watchdog 2.5s max on booting (not 15s).
     */
    var auth = firebase.auth();
    /* Keep first paint. Do not toggle booting/guest/open until onAuthStateChanged. */
    var expect = false;
    try {
      expect = document.documentElement.classList.contains("naqa-expect-auth") ||
        document.body.classList.contains("naqa-optimistic") ||
        document.body.classList.contains("naqa-open");
    } catch (e) {}
    var bootWatch = setTimeout(function () {
      if (_authReady) return;
      _authReady = true;
      if (expect && _state === "open" && A.fbUser) return;
      /* No Firebase answer — show login once (no intermediate boot screen) */
      renderAuthUI("guest", t("fb_timeout", "انتهت مهلة الاتصال. تحققي من النت وحدّثي الصفحة."), "err");
    }, 8000);

    if (_unsubAuth) {
      try { _unsubAuth(); } catch (e) {}
      _unsubAuth = null;
    }
    _unsubAuth = auth.onAuthStateChanged(function (user) {
      _authReady = true;
      clearTimeout(bootWatch);
      handleUser(user || null);
    });

    try {
      auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(function () {});
    } catch (e) {}

    /* Single authority: onAuthStateChanged (already registered above).
       Optional same-tick if persistence already hydrated — never force guest first. */
    try {
      if (auth.currentUser) {
        _authReady = true;
        clearTimeout(bootWatch);
        handleUser(auth.currentUser);
      }
    } catch (e) {}

    auth.getRedirectResult().then(function (result) {
      if (result && result.user) offerGoogleSave(result.user);
    }).catch(function () {});
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      setTimeout(A.fbBoot, 0);
    });
  } else {
    setTimeout(A.fbBoot, 0);
  }
})(window);
