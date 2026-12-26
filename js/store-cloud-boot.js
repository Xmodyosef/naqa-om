/* After store scripts: pull live price/stock/hide + reviews from Firestore (public read). */
(function () {
  var ran = 0;
  function ensureFb() {
    try {
      if (!window.NAQA_FIREBASE) return false;
      if (!window.firebase || !firebase.apps) return false;
      if (!firebase.apps.length) firebase.initializeApp(window.NAQA_FIREBASE);
      return true;
    } catch (e) { return false; }
  }
  function runOverrides() {
    if (typeof window.naqaBootCloudOverridesForStore === "function") {
      window.naqaBootCloudOverridesForStore();
    }
  }
  function refreshOpenSheetIfAny() {
    try {
      /* Only refresh open product sheet — never full home re-render (FOUC) */
      if (typeof openProductId !== "undefined" && openProductId && typeof openSheet === "function") {
        var mode = (typeof sheetMode !== "undefined") ? sheetMode : "full";
        var sh = document.getElementById("sheet");
        if (sh && sh.classList.contains("show") && mode !== "qv") openSheet(openProductId, mode, false);
      }
    } catch (e) {}
  }
  function applyCloudReviews(snap) {
    if (!snap.exists) return;
    var d = snap.data() || {};
    var list = d.list || d.reviews || null;
    if (!Array.isArray(list) || !list.length) return;
    try { window.NAQA_REVIEWS = list; } catch (e) {}
    refreshOpenSheetIfAny();
  }

  function pullReviews() {
    if (!ensureFb() || !firebase.firestore) return;
    firebase.firestore().collection("naqa").doc("reviews").get().then(function (snap) {
      applyCloudReviews(snap);
    }).catch(function () {});
  }

  function applyStoreContact(d) {
    if (!d) return;
    var wa = naqaNormalizeWa(d.wa); /* config.js loads in the bundle before this file */
    var bn = String(d.bankName || "").trim();
    var bi = String(d.bankIban || "").trim();
    if (wa) {
      wa = naqaSetWaNumber(wa) || wa;
      ["waFloat", "waHero", "waFooter", "dockWa"].forEach(function (id) {
        var a = document.getElementById(id);
        if (a) a.href = "https://wa.me/" + wa;
      });
      document.querySelectorAll('a[data-naqa-wa="store"]').forEach(function (a) {
        a.href = "https://wa.me/" + wa;
      });
    }
    /* Empty cloud value = not set; never wipe a config.js default. */
    if (bn) { try { window.NAQA_BANK_NAME = bn; window.BANK_NAME = bn; } catch (e2) {} }
    if (bi) { try { window.NAQA_BANK_IBAN = bi; window.BANK_IBAN = bi; } catch (e3) {} }
    /* Bank settings may arrive after first paint — refresh the payment UI. */
    try { if (typeof syncBankOption === "function") syncBankOption(); } catch (e4) {}
    try { if (typeof updatePaySum === "function") updatePaySum(); } catch (e5) {}
  }
  function pullStoreContact() {
    if (!ensureFb() || !firebase.firestore) return;
    firebase.firestore().collection("naqa").doc("store").get().then(function (snap) {
      if (!snap.exists) return;
      applyStoreContact(snap.data() || {});
    }).catch(function () {});
  }
  function tick() {
    if (ran > 2) return;
    ran++;
    runOverrides();
    pullReviews();
    pullStoreContact();
  }
  /* One immediate + one retry only (was 3+ ticks → FOUC thrash) */
  tick();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      setTimeout(tick, 350);
    });
  } else {
    setTimeout(tick, 350);
  }
})();
