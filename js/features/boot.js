function featuresBoot() {
  tagConcerns();
  renderTrust();
  renderConcernBar();
  renderBrandsGrid();
  renderBundles();
  var n = wishlist.length, wb = $("#wishBadge");
  if (wb) { wb.hidden = !n; wb.textContent = n; }
}

function bootQuizOpen(e) {
  if (!(e.target.closest("#heroQuiz") || e.target.closest("#openQuizBtn"))) return false;
  e.preventDefault();
  openQuiz();
  return true;
}
function bootQuizClose(e) {
  if (!(e.target.closest("#quizBackdrop") || e.target.closest("#quizClose") || e.target.closest("#quizClose2"))) return false;
  closeQuiz();
  return true;
}
function bootQuizOpt(e) {
  var opt = e.target.closest(".quiz-opt");
  if (!(opt && opt.dataset && opt.dataset.qkey)) return false;
  quizAns[opt.dataset.qkey] = opt.dataset.qval;
  quizStep += 1;
  paintQuiz();
  return true;
}
function bootRememberQuizFilters() {
  if (!(typeof quizPendingFilters !== "undefined" && quizPendingFilters != null && typeof applyQuizFilters === "function")) return;
  var best = quizPendingFilters;
  currentConcern = best === "makeup" ? "" : best;
  currentCat = best === "makeup" ? "وجه" : "عناية";
}
function bootQuizProduct(e) {
  var qp = e.target.closest(".quiz-p");
  if (!(qp && qp.dataset.open)) return false;
  e.preventDefault();
  e.stopPropagation();
  var pid = +qp.dataset.open;
  bootRememberQuizFilters();
  closeQuiz();
  requestAnimationFrame(function () {
    if (typeof openSheet === "function") openSheet(pid, "full");
  });
  return true;
}
function bootQuizApply(e) {
  if (!e.target.closest("#quizApply")) return false;
  e.preventDefault();
  var bestA = (typeof quizPendingFilters !== "undefined" && quizPendingFilters != null) ? quizPendingFilters : null;
  closeQuiz();
  if (bestA != null && typeof applyQuizFilters === "function") applyQuizFilters(bestA);
  else if (typeof render === "function") render();
  var prod = $("#products");
  if (prod) prod.scrollIntoView({ behavior: "smooth" });
  return true;
}
function bootAddIds(e) {
  var idsBtn = e.target.closest("[data-add-ids]");
  if (!idsBtn) return false;
  idsBtn.getAttribute("data-add-ids").split(",").forEach(function (id) {
    if (id) addToCart(+id, 1, true);
  });
  if (typeof toast === "function") toast(lang === "en" ? "Routine added" : "انضاف الروتين");
  return true;
}
function bootRoutineStep(e) {
  var step = e.target.closest(".routine [data-open]");
  if (!step) return false;
  closeQuiz();
  if (typeof openSheet === "function") openSheet(+step.getAttribute("data-open"), "full");
  return true;
}
function bootPriceChip(e) {
  var price = e.target.closest("#priceBar [data-price]");
  if (!price) return false;
  currentPrice = price.getAttribute("data-price") || "all";
  render();
  return true;
}
function bootConcernChip(e) {
  var chip = e.target.closest("#concernBar [data-concern]");
  if (!chip) return false;
  currentConcern = chip.getAttribute("data-concern") || "";
  currentCatalog = "";
  currentCat = "all";
  currentBrand = "";
  var bar = document.getElementById("concernBar");
  if (bar) bar.hidden = true;
  var skinBtn = document.getElementById("skinToggle");
  if (skinBtn) skinBtn.setAttribute("aria-expanded", "false");
  render();
  var prod = document.getElementById("products");
  if (prod && currentConcern) prod.scrollIntoView({ behavior: "smooth", block: "start" });
  return true;
}
function bootConcernGo(e) {
  var go = e.target.closest("[data-concern-go]");
  if (!go) return false;
  currentConcern = go.getAttribute("data-concern-go") || "";
  currentCat = "all";
  render();
  var prod2 = $("#products");
  if (prod2) prod2.scrollIntoView({ behavior: "smooth" });
  return true;
}
function bootBundleClick(e) {
  var bundle = e.target.closest("[data-bundle]");
  if (!bundle) return false;
  addBundle(bundle.getAttribute("data-bundle"));
  return true;
}
document.addEventListener("click", function (e) {
  if (bootQuizOpen(e)) return;
  if (bootQuizClose(e)) return;
  if (bootQuizOpt(e)) return;
  if (bootQuizProduct(e)) return;
  if (bootQuizApply(e)) return;
  if (bootAddIds(e)) return;
  if (bootRoutineStep(e)) return;
  if (bootPriceChip(e)) return;
  if (bootConcernChip(e)) return;
  if (bootConcernGo(e)) return;
  bootBundleClick(e);
});
