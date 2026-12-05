/* step features: routine, shades, ingredients, toast, price, order no */
var currentPrice = "all";

var ROLE = {
  clean: /غسول|منظف|cleanser|cleansing|foam wash|إنزيم الأرز|rice enzyme/i,
  serum: /سيروم|serum|ampoule|أمبول/i,
  cream: /مرطب|moisturizer|moisturiser|\bmoistur|كريم |لوشن|lotion/i,
  spf: /واقي الشمس|واقي شمس|sunscreen|\bspf\b/i
};

function rolePool(role) {
  return products.filter(function (p) {
    if (p.cat !== "عناية") return false;
    var blob = (p.nameAr || "") + " " + (p.nameEn || "");
    if (!ROLE[role].test(blob)) return false;
    if (role !== "spf" && ROLE.spf.test(blob)) return false;
    if (role === "cream" && (ROLE.serum.test(blob) || ROLE.clean.test(blob))) return false;
    if (role === "serum" && ROLE.clean.test(blob)) return false;
    return true;
  });
}
function pickRole(role, concern) {
  var pool = rolePool(role);
  var tagged = pool.filter(function (p) {
    return concern && p.concerns && p.concerns.indexOf(concern) >= 0;
  });
  return (tagged[0] || pool[0] || null);
}
function uniqProducts(arr) {
  var seen = {};
  return arr.filter(function (p) {
    if (!p || seen[p.id]) return false;
    seen[p.id] = 1;
    return true;
  });
}
function buildRoutine(concern) {
  return {
    am: uniqProducts(["clean", "serum", "cream", "spf"].map(function (r) { return pickRole(r, concern); })),
    pm: uniqProducts(["clean", "serum", "cream"].map(function (r) { return pickRole(r, concern); }))
  };
}
function routineBlock(list, label) {
  if (!list.length) return "";
  var ids = list.map(function (p) { return p.id; }).join(",");
  var steps = list.map(function (p, i) {
    return "<li><button type=\"button\" data-open=\"" + p.id + "\">" + (i + 1) + ". " + esc(pname(p)) + "</button></li>";
  }).join("");
  var add = lang === "en" ? "Add this routine" : "أضيفي الروتين";
  return "<div class=\"routine\"><b>" + label + "</b><ol>" + steps + "</ol>"
    + "<button type=\"button\" class=\"btn btn-primary\" data-add-ids=\"" + ids + "\">" + add + "</button></div>";
}
function routineHTML(concern) {
  if (!concern || concern === "makeup" || concern === "hair") return "";
  var r = buildRoutine(concern);
  var am = lang === "en" ? "Morning" : "الصبح";
  var pm = lang === "en" ? "Night" : "المساء";
  return routineBlock(r.am, am) + routineBlock(r.pm, pm);
}

function shadeLabel(p) {
  var ar = p.nameAr || "";
  var m = ar.match(/[-–]\s*\d{2,4}\s+(.+)$/);
  if (m) return m[1].trim();
  m = ar.match(/[-–]\s*(\d{2,4})\s*$/);
  if (m) return m[1];
  m = ar.match(/\s(\d{2,4})$/);
  if (m) return m[1];
  return "";
}
function shadeBase(p) {
  var ar = (p.nameAr || "").replace(/\s*[-–]\s*\d{2,4}.*$/, "").replace(/\s+\d{2,4}\s*$/, "").trim();
  return (p.brand || "") + "|" + ar;
}
function shadeHTML(p) {
  if (!shadeLabel(p)) return "";
  var base = shadeBase(p);
  var sibs = products.filter(function (x) { return shadeBase(x) === base && shadeLabel(x); });
  if (sibs.length < 2) return "";
  var title = lang === "en" ? "Shade" : "الدرجة";
  return "<div class=\"shade-row\"><span>" + title + "</span>" + sibs.map(function (s) {
    return "<button type=\"button\" class=\"shade-chip" + (s.id === p.id ? " on" : "") + "\" data-open=\"" + s.id + "\">" + esc(shadeLabel(s)) + "</button>";
  }).join("") + "</div>";
}

var INGS = [
  { re: /نياسين|niacinamide/i, ar: "نياسيناميد", en: "Niacinamide", arT: "يوحّد اللون ويهدّي مظهر المسام.", enT: "Evens tone and softens the look of pores." },
  { re: /سنتيلا|centella|cica/i, ar: "سنتيلا", en: "Centella", arT: "تهدّي الاحمرار وتدعم الحاجز.", enT: "Calms redness and supports the barrier." },
  { re: /هيالورون|hyaluron/i, ar: "هيالورونيك", en: "Hyaluronic acid", arT: "يمسك الماء داخل البشرة.", enT: "Holds water in the skin." },
  { re: /ريتينول|retinol|retinal/i, ar: "ريتينول", en: "Retinol", arT: "ليل فقط، ومعاه مرطب وواقي بالنهار.", enT: "Night only, with moisturizer and daytime SPF." },
  { re: /فيتامين\s*سي|vitamin c|ascorb/i, ar: "فيتامين سي", en: "Vitamin C", arT: "إشراقة، وبعده واقي شمس.", enT: "For glow. Follow with sunscreen." },
  { re: /ببتيد|peptide/i, ar: "ببتيدات", en: "Peptides", arT: "تدعم مظهر البشرة المشدود.", enT: "Support a firmer look." },
  { re: /سيراميد|ceramide/i, ar: "سيراميد", en: "Ceramides", arT: "تساعد حاجز البشرة.", enT: "Help the skin barrier." },
  { re: /ساليسيليك|salicylic|\bbha\b/i, ar: "ساليسيليك", en: "Salicylic acid", arT: "ينظّف داخل المسام. تجنّبيه إذا البشرة متهيجة.", enT: "Cleans inside pores. Skip if skin is irritated." },
  { re: /كولاجين|collagen/i, ar: "كولاجين", en: "Collagen", arT: "ترطيب ومظهر أنعم.", enT: "Hydration and a smoother look." },
  { re: /أرز|rice enzyme|إنزيم/i, ar: "إنزيم الأرز", en: "Rice enzyme", arT: "تنظيف لطيف وإشراقة خفيفة.", enT: "A gentle cleanse with a soft glow." },
  { re: /واقي الشمس|واقي شمس|sunscreen|\bspf\b/i, nameOnly:true, ar: "حماية شمس", en: "SPF", arT: "آخر خطوة في الصباح.", enT: "Last step in the morning." }
];
function ingHTML(p) {
  var blob = [p.nameAr, p.nameEn, p.descAr, p.descEn].join(" ");
  var hits = [];
  var names = (p.nameAr || "") + " " + (p.nameEn || "");
  INGS.forEach(function (g) {
    var src = g.nameOnly ? names : blob;
    if (hits.length < 3 && g.re.test(src)) hits.push(g);
  });
  if (!hits.length) return "";
  var title = lang === "en" ? "What's inside" : "وش داخله";
  return "<div class=\"ing-box\"><b>" + title + "</b>" + hits.map(function (g) {
    return "<p><strong>" + (lang === "en" ? g.en : g.ar) + ".</strong> " + (lang === "en" ? g.enT : g.arT) + "</p>";
  }).join("") + "</div>";
}

function toast(msg) {
  var t = document.getElementById("toast");
  if (!t) {
    t = document.createElement("div");
    t.id = "toast";
    t.setAttribute("role", "status");
    t.setAttribute("aria-live", "polite");
    var span = document.createElement("span");
    span.id = "toastMsg";
    var close = document.createElement("button");
    close.type = "button";
    close.id = "toastClose";
    close.textContent = "×";
    close.addEventListener("click", function () {
      clearTimeout(toast._t);
      t.classList.remove("show");
    });
    t.appendChild(span);
    t.appendChild(close);
    document.body.appendChild(t);
  }
  var label = (typeof lang !== "undefined" && lang === "en") ? "Close" : "إغلاق";
  t.querySelector("#toastClose").setAttribute("aria-label", label);
  t.querySelector("#toastMsg").textContent = msg;
  t.classList.add("show");
  clearTimeout(toast._t);
  toast._t = setTimeout(function () { t.classList.remove("show"); }, 2200);
}

function renderPriceBar() {
  var el = $("#priceBar"); if (!el) return;
  var items = [
    ["all", lang === "en" ? "Any price" : "كل الأسعار"],
    ["low", lang === "en" ? "Under 5" : "تحت ٥"],
    ["mid", lang === "en" ? "5–15" : "٥–١٥"],
    ["high", lang === "en" ? "Over 15" : "فوق ١٥"]
  ];
  el.innerHTML = items.map(function (it) {
    return "<button type=\"button\" class=\"cchip" + (currentPrice === it[0] ? " on" : "") + "\" data-price=\"" + it[0] + "\">" + it[1] + "</button>";
  }).join("");
}
function priceOk(p) {
  if (currentPrice === "low") return p.price < 5;
  if (currentPrice === "mid") return p.price >= 5 && p.price <= 15;
  if (currentPrice === "high") return p.price > 15;
  return true;
}

function makeOrderNo() {
  var d = new Date();
  function p(n) { return (n < 10 ? "0" : "") + n; }
  var rnd = Math.floor(1000 + Math.random() * 9000);
  var t = Date.now().toString(36).slice(-4);
  return "NQ-" + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + rnd + "-" + t;
}

var OMAN_AREAS = window.OMAN_AREAS || [];
function areaChoose(){ return lang === "en" ? "— Choose —" : "— اختاري —"; }
function normArea(s){
  return String(s || "").toLowerCase()
    .replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي")
    .replace(/[\u064B-\u0652]/g, "").trim();
}
function syncAreaHidden(){
  var hidden = $("#coGov"), region = $("#coRegion"), place = $("#coPlace");
  if (!hidden || !region || !place) return;
  var g = OMAN_AREAS[region.value];
  var pair = g && g.w[place.value];
  hidden.value = (g && pair) ? (g.ar + " · " + pair[0] + " / " + g.en + " · " + pair[1]) : "";
}
function fillPlaces(keep){
  var region = $("#coRegion"), place = $("#coPlace");
  if (!region || !place) return;
  var g = region.value !== "" ? OMAN_AREAS[region.value] : null;
  var html = '<option value="">' + areaChoose() + "</option>";
  if (g) {
    g.w.forEach(function (pair, i) {
      html += '<option value="' + i + '">' + (lang === "en" ? pair[1] : pair[0]) + "</option>";
    });
  }
  place.innerHTML = html;
  place.disabled = !g;
  if (keep !== "" && keep != null) place.value = String(keep);
  syncAreaHidden();
}
function paintAreaHits(list){
  var hits = $("#coAreaHits");
  if (!hits) return;
  if (!list) { hits.hidden = true; hits.innerHTML = ""; return; }
  hits.hidden = false;
  if (!list.length) {
    hits.innerHTML = '<li class="area-empty">' + (lang === "en" ? "No match" : "ما في نتيجة") + "</li>";
    return;
  }
  hits.innerHTML = list.map(function (x) {
    var place = lang === "en" ? x.pair[1] : x.pair[0];
    var gov = lang === "en" ? x.g.en : x.g.ar;
    return '<li><button type="button" data-g="' + x.gi + '" data-p="' + x.pi + '">' + esc(place) + "<small>" + esc(gov) + "</small></button></li>";
  }).join("");
}
function onAreaSearch(){
  var find = $("#coAreaFind");
  var q = normArea(find && find.value);
  if (q.length < 1) { paintAreaHits(null); return; }
  var out = [];
  OMAN_AREAS.forEach(function (g, gi) {
    g.w.forEach(function (pair, pi) {
      if (normArea(pair[0] + " " + pair[1] + " " + g.ar + " " + g.en).indexOf(q) >= 0) {
        out.push({ gi: gi, pi: pi, g: g, pair: pair });
      }
    });
  });
  paintAreaHits(out.slice(0, 8));
}
function fillAreas() {
  var region = $("#coRegion"), place = $("#coPlace");
  if (!region || !place) return;
  var curR = region.value, curP = place.value;
  var html = '<option value="">' + areaChoose() + "</option>";
  OMAN_AREAS.forEach(function (g, i) {
    html += '<option value="' + i + '">' + (lang === "en" ? g.en : g.ar) + "</option>";
  });
  region.innerHTML = html;
  if (curR) region.value = curR;
  fillPlaces(curP);
  if (region.__naqaAreas) return;
  region.__naqaAreas = 1;
  region.addEventListener("change", function () {
    fillPlaces("");
    paintAreaHits(null);
  });
  place.addEventListener("change", function () { syncAreaHidden(); paintAreaHits(null); });
  var find = $("#coAreaFind");
  if (find) find.addEventListener("input", onAreaSearch);
  var hits = $("#coAreaHits");
  if (hits) hits.addEventListener("click", function (ev) {
    var b = ev.target.closest("button[data-g]");
    if (!b) return;
    region.value = b.getAttribute("data-g");
    fillPlaces(b.getAttribute("data-p"));
    if (find) find.value = "";
    paintAreaHits(null);
  });
}
