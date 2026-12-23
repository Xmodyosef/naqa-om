#!/usr/bin/env node
/**
 * Naqa product copy — unique, comfortable AR/EN (desc / use / skin).
 * Deterministic per product id. Strong structure, no cloned templates.
 * node scripts/enrich-product-copy.js
 */
"use strict";
const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");

const DIR = path.join(__dirname, "..", "data", "brands");

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}
function cap(s) {
  if (!s) return s;
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function stripDash(s) {
  return String(s || "").replace(/\s*[-–—].*$/, "").trim();
}
function short(s, n) {
  s = stripDash(s);
  return s.length > n ? s.slice(0, n - 1) + "…" : s;
}

function sizeAr(p) {
  const s = `${p.nameAr || ""} ${p.nameEn || ""}`;
  let m = s.match(/(\d+(?:[.,]\d+)?)\s*(مل|ml)/i);
  if (m) return `${m[1]} مل`;
  m = s.match(/(\d+(?:[.,]\d+)?)\s*(ج|g|جم)/i);
  if (m) return `${m[1]} ج`;
  m = s.match(/(\d+)\s*(pads?|قطع|pcs)/i);
  if (m) return `${m[1]} قطعة`;
  m = s.match(/(\d+)\s*[×x]\s*(\d+)/i);
  if (m) return `${m[1]}×${m[2]}`;
  return "";
}
function sizeEn(p) {
  const s = `${p.nameEn || ""} ${p.nameAr || ""}`;
  let m = s.match(/(\d+(?:[.,]\d+)?)\s*(ml|g)/i);
  if (m) return `${m[1]} ${m[2].toLowerCase()}`;
  m = s.match(/(\d+)\s*مل/);
  if (m) return `${m[1]} ml`;
  m = s.match(/(\d+)\s*ج/);
  if (m) return `${m[1]} g`;
  m = s.match(/(\d+)\s*(pads?|pcs)/i);
  if (m) return `${m[1]} pcs`;
  return "";
}

const ING = [
  [/niacinamide|نياسيناميد/i, { ar: "نياسيناميد", en: "niacinamide", arB: "توحيد اللون ومظهر أنعم للمسام", enB: "a more even tone and refined-looking pores" }],
  [/retinol|retinal|ريتينول|ريتينال/i, { ar: "ريتينويد", en: "retinoid care", arB: "ملمس أنعم ومظهر خطوط أدق", enB: "smoother texture and a softer look of fine lines" }],
  [/فيتامين\s*سي|بفيتامين\s*سي|vitamin\s*c|vit\s*c/i, { ar: "فيتامين سي", en: "vitamin C", arB: "إشراقة صباحية أوضح", enB: "a clearer morning glow" }],
  [/hyaluronic|هيالورونيك|هيالورون/i, { ar: "هيالورونيك", en: "hyaluronic acid", arB: "ترطيب خفيف وامتلاء لطيف", enB: "light hydration and a plump feel" }],
  [/ceramide|سيراميد/i, { ar: "سيراميدات", en: "ceramides", arB: "دعم حاجز البشرة", enB: "barrier comfort" }],
  [/peptide|ببتيد|pdrn|كولاجين|collagen/i, { ar: "ببتيدات/كولاجين", en: "peptides/collagen support", arB: "مرونة ونضارة في المظهر", enB: "a springier, fresher look" }],
  [/centella|cica|سنتيلا|سيكا|heartleaf|هارت/i, { ar: "خلاصة مهدّئة", en: "calming botanicals", arB: "هدوء للاحمرار والتهيج الخفيف", enB: "calm for mild redness" }],
  [/salicylic|bha|ساليسيليك/i, { ar: "BHA", en: "BHA", arB: "مظهر مسام أنظف", enB: "a clearer look of pores" }],
  [/aha|glycolic|lactic|جليكوليك|لاكتيك/i, { ar: "AHA", en: "AHAs", arB: "سطح أنعم وأكثر تجديدًا", enB: "a smoother, renewed surface" }],
  [/spf|sunscreen|واقي\s*شمس|relief\s*sun/i, { ar: "حماية SPF", en: "SPF protection", arB: "درع نهاري أساسي", enB: "essential daytime defense" }],
  [/squalane|سكوالين/i, { ar: "سكوالين", en: "squalane", arB: "نعومة دون ثقل", enB: "softness without weight" }],
  [/tranexamic|txa/i, { ar: "ترانكساميك", en: "tranexamic acid", arB: "مظهر بقع أكثر هدوءًا", enB: "a quieter look of dark spots" }],
  [/shea|شيا/i, { ar: "زبدة الشيا", en: "shea butter", arB: "تغذية غنية وملمس مخملي", enB: "rich, velvet-soft nourishment" }],
  [/panthenol|بانثينول/i, { ar: "بانثينول", en: "panthenol", arB: "ترطيب مهدّئ", enB: "soothing moisture" }],
  [/tea\s*tree|شجرة\s*الشاي/i, { ar: "شجرة الشاي", en: "tea tree", arB: "إحساس نظافة منعش", enB: "a fresh, clean feel" }],
];

function ingsOf(p) {
  const s = `${p.nameAr || ""} ${p.nameEn || ""}`;
  const out = [];
  for (const [re, meta] of ING) if (re.test(s)) out.push(meta);
  return out;
}

function kindOf(p) {
  const n = `${p.nameAr || ""} ${p.nameEn || ""} ${p.cat || ""} ${p.brand || ""}`.toLowerCase();
  const isHairCat = p.cat === "شعر" || p.cat === "أدوات";
  // Semantic kinds (W-59): specific kinds win over generic ones, and heat
  // tools / hair sub-kinds are matched before the generic hair/serum/cream
  // rules so a straightener never receives shampoo instructions.
  const rules = [
    [/mascara|ماسكارا/, "mascara"],
    [/lipstick|lip\s*oil|lip\s*plumper|lip\s*tint|lip\s*liner|lip\s*mask|lip\s*balm|شفاه|زيت\s*شفاه|قلم\s*شفاه|روج|مرطب\s*شفاه/, "lip"],
    [/straightener|flat\s*iron|curling\s*iron|hair\s*dryer|مكواة|مملس\s*الشعر|مجفف\s*الشعر|استشوار/, "thermal"],
    [/heat\s*protect|heatbounce|حماية\s*حرارية|واقي.*حرارة|حماية\s*من\s*الحرارة|بخاخ\s*حماية/, "heatprotect"],
    [/scalp\s*massager|تدليك\s*فروة|massager/, "hairtool"],
    [/shadow\s*brush|cheek.*brush|فرشاة\s*الظلال|فرشاة.*خدود|artistool/, "brush"],
    [/eye\s*patch|باتش.*عين|لصقات.*عين|منطقة\s*العين/, "eyepatch"],
    [/spot\s*patch|cover\s*patch|لصقات|رقعة/, "patch"],
    [/eye\s*roller|رولر\s*العين|eye\s*cream|كريم\s*العين/, "eyecare"],
    [/deodorant|مزيل\s*عرق/, "deodorant"],
    [/scalp.*brow|brow.*ampoule/, "scalp"],
    [/lash.*brow.*serum|brow.*serum|سيروم.*حواجب/, "lashbrow"],
    [/brow|حاجب|حواجب/, "brow"],
    [/shampoo|شامبو|co-wash/, "shampoo"],
    [/hair\s*mask|masque|قناع\s*الشعر|ماسك\s*الشعر|deep\s*treatment|hair\s*perfector|bond\s*building\s*treatment/, "hairmask"],
    [/conditioner|conditioning|leave[-\s]?in|detangler|بلسم\s*الشعر|ليف\s*إن/, "conditioner"],
    [/hair\s*density|anti[-\s]?hair\s*loss|تساقط|scalp\s*serum|scalp\s*treatment/, "scalp"],
    [/hair\s*oil|hair\s*serum|bonding\s*oil|extraordinary\s*oil|shine\s*serum|زيت\s*الشعر|سيروم\s*الشعر/, "hairoil"],
    [/scalp|فروة/, "scalp"],
    [/curl|custard|twist|mousse|styling|freeze\s*spray|salt\s*spray|fiber\s*gum|edge\s*stay|bond\s*smoother|shine\s*&?\s*hold|تجعيد|تصفيف|بخاخ\s*فرد|straightening\s*spray/, "styling"],
    [/foundation|concealer|primer|bb\s*cream|cc\s*cream|فاونديشن|كونسيلر|برايمر|كريم\s*أساس/, "base"],
    [/blush|highlighter|contour|bronzer|بلاش|هايلايتر|كونتور|برونزر/, "cheek"],
    [/setting\s*spray|misting\s*spray|مثبت\s*مكياج/, "settingspray"],
    [/powder|بودرة/, "powder"],
    [/mud\s*mask|clay\s*mask|mask\s*\+|sheet\s*mask|قناع/, "mask"],
    [/sunscreen|spf|واقي\s*شمس|relief\s*sun/, "spf"],
    [/cleansing\s*oil|oil\s*cleanser|غسول|cleanser|foam|wash|تنظيف|foam\s*cleanser/, "cleanser"],
    [/toner|تونر|pore\s*pads?|\bpads?\b|وسادات|وسادة|مسحة|قطع\s*قطنية/, "toner"],
    [/scrub|مقشر|exfoliat/, "scrub"],
    [/serum|سيروم|سيرم/, "serum"],
    [/cream|كريم|moisturizer|gel\s*cream|مرطب/, "cream"],
    [/lotion|body|لوشن|جسم/, "lotion"],
    [/balm|بلسم/, "balm"],
    [/ampoule|أمبول/, "ampoule"],
    [/brush|فرشاة|beauty\s*tool|أداة/, "tool"],
  ];
  for (const [re, k] of rules) if (re.test(n)) return k;
  if (isHairCat) {
    if (/mask|ماسك|قناع/.test(n)) return "hairmask";
    if (/oil|زيت|serum|سيروم|سيرم/.test(n)) return "hairoil";
    if (/spray|بخاخ|gel|جل|mist|رذاذ/.test(n)) return "styling";
    if (/cream|كريم|lotion|لوشن/.test(n)) return "conditioner";
    return "hair";
  }
  const catMap = { شعر: "hair", شفاه: "lip", عيون: "mascara", حواجب: "brow", وجه: "face", أدوات: "tool" };
  return catMap[p.cat] || "care";
}

/* —— banks: many variants so structure rarely repeats —— */
const FEEL_AR = {
  serum: ["خفيف وسريع الامتصاص", "مائي بلمسة حريرية", "يذوب على البشرة دون لزوجة"],
  cream: ["كريمي يغلّف بلطف", "غني لكن يتنفس", "مخملي على الخدود الجافة"],
  toner: ["مائي ومنعش كرشة ماء", "خفيف كأول طبقة", "يرطّب دون إثقال"],
  cleanser: ["ينظّف ويترك البشرة مرتاحة", "بدون شدّ مزعج بعد الشطف", "إحساس وجه « جديد » بهدوء"],
  mask: ["جلسة قصيرة بنتيجة أوضح", "راحة تُحسّ بعد الإزالة", "خطوة أسبوعية تُنعش الروتين"],
  spf: ["يحمي ويناسب المكياج فوقه", "نهاري لا يثقل", "درع يومي بملمس مريح"],
  lip: ["ناعم على الشفاه", "مريح للحديث والقهوة", "لون أو لمعان حسب الصيغة"],
  mascara: ["يمسك الرمش دون تكتل صاخب", "يفرّق ويطوّل أو يكتّف", "سهل الصباح وسهل المساء"],
  brow: ["يحدّد بشكل طبيعي", "يثبت اليوم العادي", "خطوط قصيرة تملأ الفراغ"],
  face: ["يندمج ولا يرسم قناعاً", "يبني التغطية بهدوء", "لمسة نهائية حسب اختيارك"],
  hair: ["يفهم الفروة والأطراف", "يسهّل التصفيف", "أنظف وأطرى مع الأسابيع"],
  tool: ["عملي للبيت", "يساعد على تطبيق أدق", "يُغسل بعد كل مرة"],
  lotion: ["يمتص بمعدل مريح للجسم", "يغطي مساحات أوسع", "نهاية ناعمة غير لزجة"],
  scrub: ["يلطّف السطح دون قسوة", "بشرة أنعم باللمس", "مرات قليلة في الأسبوع"],
  balm: ["يغلف الجفاف فوراً", "طبقة نجاة للمناطق العطشى", "غني ومطمئن"],
  ampoule: ["تركيز في قطرات", "كثافة ليلية غالباً", "يُقفل بمرطب"],
  thermal: ["حرارة ثابتة لتمرير أهدأ", "ألواح تنزلق دون شد", "تصفيف سريع بلمسة صالون"],
  heatprotect: ["درع خفيف قبل الحرارة", "يرشّ ويُصفّف دون ثقل", "لمعان يحمي الأطراف"],
  hairtool: ["تدليك لطيف للفروة", "سيليكون ناعم لا يخدش", "دقيقة انتعاش يومية"],
  brush: ["شعيرات تلتقط اللون بدقة", "دمج أنعم بلا خطوط", "مقبض مريح لليد"],
  shampoo: ["رغوة تنظّف الفروة بلطف", "إحساس نظافة دون جفاف", "يهيّئ الشعر للبلسم"],
  conditioner: ["يفك التشابك بسهولة", "نعومة تنساب مع المشط", "ترطيب للأطراف العطشى"],
  hairoil: ["قطرات لمعان خفيفة", "يروّض النفشة دون دهنية", "أطراف أنعم باللمس"],
  hairmask: ["جلسة ترميم أسبوعية", "كثافة تغذية للأطوال", "شعر أطرى بعد الشطف"],
  scalp: ["عناية مركّزة بالفروة", "قطرات خفيفة لا تثقل", "أساس شعر أقوى"],
  styling: ["ثبات يتشكّل بسهولة", "تعريف دون قساوة", "لمسة أخيرة مرتبة"],
  base: ["تغطية تندمج مع الجلد", "أساس هادئ للمكياج", "يبني دون قناع"],
  cheek: ["لون حيوي بلمسة", "إشراقة تبدو طبيعية", "دمج سريع دون بقع"],
  powder: ["يطفي اللمعان بهدوء", "لمسة مخملية خفيفة", "يثبّت دون تكتل"],
  settingspray: ["رذاذ يثبّت المكياج", "ينعش دون إفساد الطبقات", "ثبات أطول لليوم"],
  patch: ["لصقة تحمي البقعة بهدوء", "تلتصق وتبقى مكانها", "تغطية نظيفة طوال الليل"],
  eyepatch: ["انتعاش بارد تحت العين", "جل ناعم يلتصق بلطف", "إشراقة قبل المناسبات"],
  eyecare: ["عناية دقيقة بمحيط العين", "لمسة خفيفة لا تثقل", "نظرة أهدأ مع الانتظام"],
  deodorant: ["حماية يومية مريحة", "رول أون سريع الجفاف", "انتعاش يدوم"],
  lashbrow: ["عناية خفيفة للرموش والحواجب", "فرشاة دقيقة للتطبيق", "انتظام يصنع الفرق"],
  care: ["متوازن ومباشر", "يكمل ما تستخدمينه", "مريح مع الانتظام"],
};
const FEEL_EN = {
  serum: ["light and quick to settle", "watery with a silk finish", "melts in without a sticky film"],
  cream: ["creamy wrap without a mask feel", "rich yet breathable", "velvet on dry cheeks"],
  toner: ["water-fresh like a soft splash", "a weightless first layer", "hydrates without bulk"],
  cleanser: ["cleans and leaves skin at ease", "no tight squeak after rinse", "a quiet ‘reset’ face"],
  mask: ["a short session, clearer after-feel", "comfort you notice after removal", "a weekly pause that renews the routine"],
  spf: ["protects and sits under makeup", "daytime without heaviness", "daily shield with a wearable finish"],
  lip: ["soft on contact", "comfortable through talk and coffee", "tint or shine by formula"],
  mascara: ["holds lashes without loud clumps", "separates, lengthens, or densifies", "easy morning, easy take-off"],
  brow: ["defines with a natural hand", "holds a normal day", "short strokes fill the gaps"],
  face: ["blends instead of masking", "builds coverage quietly", "finish is yours to choose"],
  hair: ["respects scalp and lengths", "makes styling simpler", "cleaner and softer over weeks"],
  tool: ["practical at home", "helps cleaner application", "rinse after every use"],
  lotion: ["absorbs at a body-friendly pace", "covers larger areas easily", "soft, non-tacky end"],
  scrub: ["buffs gently, never harsh", "skin feels smoother after", "only a few times a week"],
  balm: ["wraps dryness on contact", "a rescue layer for thirsty spots", "rich and reassuring"],
  ampoule: ["focus in a few drops", "often a night density step", "always seal with cream"],
  thermal: ["steady heat for a calmer pass", "plates that glide without tugging", "quick styling with a salon touch"],
  heatprotect: ["a light shield before heat", "sprays on without weight", "shine that guards the ends"],
  hairtool: ["gentle scalp massage", "soft silicone that does not scratch", "a daily minute of refresh"],
  brush: ["bristles that pick up color precisely", "softer blending, no harsh lines", "a handle that sits comfortably"],
  shampoo: ["lather that cleans the scalp gently", "clean feel without dryness", "preps hair for conditioner"],
  conditioner: ["detangles with ease", "softness that combs through", "moisture for thirsty ends"],
  hairoil: ["light drops of shine", "tames frizz without grease", "ends that feel softer"],
  hairmask: ["a weekly repair session", "rich nourishment for lengths", "softer hair after rinsing"],
  scalp: ["focused scalp care", "light drops that do not weigh down", "a stronger base for hair"],
  styling: ["hold that shapes easily", "definition without stiffness", "a tidy finishing touch"],
  base: ["coverage that melts into skin", "a calm base for makeup", "builds without a mask"],
  cheek: ["lively color in one touch", "a glow that looks natural", "quick blending without patches"],
  powder: ["quiets shine gently", "a light velvet finish", "sets without caking"],
  settingspray: ["a mist that locks makeup", "refreshes without disturbing layers", "longer wear through the day"],
  patch: ["a patch that guards the spot quietly", "sticks and stays put", "clean coverage overnight"],
  eyepatch: ["cool refresh under the eyes", "soft gel that hugs gently", "brightness before occasions"],
  eyecare: ["precise care around the eyes", "a light touch, never heavy", "a calmer look with steady use"],
  deodorant: ["comfortable daily protection", "quick-dry roll-on", "freshness that lasts"],
  lashbrow: ["light care for lashes and brows", "a precise applicator brush", "consistency makes the difference"],
  care: ["balanced and direct", "slots into what you already use", "comfortable with steady use"],
};

const SKIN_AR = {
  serum: ["معظم الأنواع — ابدئي بقطرات", "الدهنية والمختلطة", "الجافة والعطشى", "الحساسة بعد اختبار بسيط", "مع SPF يومي عند التفتيح"],
  cream: ["الجافة والمحتاجة", "المختلطة في الجو الجاف", "مساءً لمعظم الأنواع", "الحساسة الجافة"],
  toner: ["بعد كل غسول", "الحساسة", "الدهنية المنتعشة", "المتعطشة للماء"],
  cleanser: ["صباحاً ومساءً", "الدهنية والمختلطة", "بعد مكياج كخطوة أولى", "الحساسة بصيغة ألطف"],
  mask: ["١–٣ مرات أسبوعياً", "الطين للدهنية", "المرطّب للجافة", "الحساسة — راقبي الوقت"],
  spf: ["كل البشرة نهاراً", "تحت المكياج", "بعد العناية الصباحية"],
  lip: ["كل درجات الشفاه", "الشفاه الجافة", "يومياً بلا إزعاج"],
  mascara: ["كل الرموش", "عيون حساسة؟ اختبري", "يوم أو سهرة"],
  brow: ["كل درجات الحاجب", "تحديد يومي خفيف"],
  face: ["اختبري التطابق على الفك", "مختلطة إلى جافة", "مكياج يومي هادئ"],
  hair: ["حسب الشعر والفروة", "الشعر المجهد", "فروة تحتاج انتعاشاً"],
  tool: ["استخدام خارجي", "بشرة نظيفة", "ضغط لطيف فقط"],
  lotion: ["الجسم الجاف", "بعد الاستحمام", "معظم الأنواع"],
  scrub: ["مرة أو مرتين أسبوعياً", "ليس على تهيّج", "بعيداً عن ريتينول قوي بنفس الليلة"],
  balm: ["البقع الجافة", "كطبقة أخيرة", "الحساسة المحتاجة"],
  ampoule: ["غالباً ليلاً", "تدرّج أول أسبوع", "أغلقي بكريم"],
  thermal: ["شعر جاف تماماً قبل الحرارة", "حرارة أقل للشعر الخفيف أو المصبوغ", "كل أنواع الشعر مع واقي حرارة"],
  heatprotect: ["قبل المكواة أو المجفف", "الشعر المصبوغ والمعالج", "الأطراف الجافة خصوصاً"],
  hairtool: ["فروة تحتاج تدليكاً لطيفاً", "مع الشامبو أو جافة", "ضغط خفيف فقط"],
  brush: ["للمكياج اليومي والسهرة", "بشرة نظيفة أو فوق الأساس", "تُغسل أسبوعياً"],
  shampoo: ["حسب نوع الشعر والفروة", "الفروة الدهنية: غسلتان عند الحاجة", "لا يُترك على الشعر"],
  conditioner: ["الأطراف الجافة والمتشابكة", "تجنّبي الفروة الدهنية", "يُشطف أو يُترك حسب النوع"],
  hairoil: ["الأطراف الجافة والنافشة", "قليل يكفي للشعر الخفيف", "بعيداً عن الجذور"],
  hairmask: ["الشعر المجهد والجاف", "مرة أسبوعياً غالباً", "لا على فروة متهيّجة"],
  scalp: ["فروة تحتاج عناية مركّزة", "انتظام لأسابيع", "تجنّبي الجروح"],
  styling: ["حسب التسريحة المطلوبة", "شعر رطب أو جاف حسب المنتج", "ابدئي بالقليل"],
  base: ["اختبري الدرجة على الفك", "كل أنواع البشرة", "طبقات رقيقة أفضل"],
  cheek: ["كل درجات البشرة", "ابدئي بخفيف وزيدي", "ادمجي جيداً"],
  powder: ["الدهنية والمختلطة خصوصاً", "منطقة T أولاً", "كمية أقل تحت العين"],
  settingspray: ["كل أنواع المكياج", "آخر خطوة دائماً", "لا تُغرقي الوجه"],
  patch: ["بقع موضعية", "بشرة نظيفة وجافة", "لا على جروح مفتوحة"],
  eyepatch: ["محيط عين متعب", "قبل المكياج أو مساءً", "برّديها لانتعاش أكبر"],
  eyecare: ["محيط العين الحساس", "كمية صغيرة جداً", "الريتينول مساءً فقط"],
  deodorant: ["استخدام يومي", "بشرة سليمة غير متهيّجة", "بعد الاستحمام"],
  lashbrow: ["رموش وحواجب تحتاج عناية", "مساءً غالباً", "تجنّبي دخول المنتج للعين"],
  care: ["معظم الأنواع", "أول أسبوع للمراقبة", "حسب احتياج يومك"],
};
const SKIN_EN = {
  serum: ["most types — start with drops", "oily and combination", "dry and thirsty", "sensitive after a patch test", "daily SPF when brightening"],
  cream: ["dry and needy", "combo in dry weather", "nights for most types", "sensitive dry skin"],
  toner: ["after every cleanse", "sensitive", "oily that wants a refresh", "water-thirsty skin"],
  cleanser: ["morning and night", "oily and combination", "after makeup as step one", "sensitive with a milder formula"],
  mask: ["1–3 times a week", "clay for oily", "hydrating for dry", "sensitive — watch the clock"],
  spf: ["all skin by day", "under makeup", "after morning care"],
  lip: ["all lip tones", "dry lips", "daily without fuss"],
  mascara: ["all lashes", "sensitive eyes? patch-test", "day or night looks"],
  brow: ["all brow tones", "soft daily shape"],
  face: ["swatch along the jaw", "combo to dry", "quiet everyday makeup"],
  hair: ["match hair and scalp", "stressed hair", "scalp that needs air"],
  tool: ["external use", "clean skin", "gentle pressure only"],
  lotion: ["dry body skin", "after shower", "most types"],
  scrub: ["1–2 times weekly", "not on irritation", "not with strong retinoid same night"],
  balm: ["dry patches", "as a last layer", "sensitive and needy"],
  ampoule: ["often at night", "ease in week one", "seal with cream"],
  thermal: ["fully dry hair before heat", "lower heat for fine or colored hair", "all hair types with heat protectant"],
  heatprotect: ["before iron or dryer", "colored and treated hair", "dry ends especially"],
  hairtool: ["scalps that like gentle massage", "with shampoo or dry", "gentle pressure only"],
  brush: ["daily and evening makeup", "clean skin or over base", "wash weekly"],
  shampoo: ["match hair and scalp type", "oily scalps: repeat if needed", "never leave it sitting"],
  conditioner: ["dry, tangled ends", "keep off oily scalps", "rinse or leave in, by type"],
  hairoil: ["dry, frizzy ends", "a little for fine hair", "away from roots"],
  hairmask: ["stressed, dry hair", "usually once a week", "not on irritated scalps"],
  scalp: ["scalps needing focused care", "steady use for weeks", "avoid broken skin"],
  styling: ["match the look you want", "damp or dry, by product", "start with a little"],
  base: ["swatch along the jaw", "all skin types", "thin layers work best"],
  cheek: ["all skin tones", "start light, then build", "blend well"],
  powder: ["oily and combination especially", "T-zone first", "less under the eyes"],
  settingspray: ["all makeup types", "always the last step", "do not drench"],
  patch: ["single spots", "clean, dry skin", "not on open wounds"],
  eyepatch: ["tired eye area", "before makeup or at night", "chill for extra refresh"],
  eyecare: ["sensitive eye area", "tiny amounts only", "retinol at night only"],
  deodorant: ["daily use", "healthy, calm skin", "after showering"],
  lashbrow: ["lashes and brows needing care", "mostly at night", "keep out of the eyes"],
  care: ["most types", "watch week one", "match today’s need"],
};

/* Paired AR/EN use-instruction variants (W-59): one index drives both
 * languages, so the Arabic and English steps always describe the same
 * routine. Every pair must keep the same number of lines. */
const USE_PAIRS = {
  serum: [
    { ar: "١) بشرة نظيفة، بعد التونر إن وُجد.\n٢) ٢–٣ قطرات — اضغطي من الوسط للخارج.\n٣) مرطب فوقه. صباحاً: SPF.\n٤) الريتينول/الأحماض: ليلاً وبالتدريج.", en: "1) Clean skin; toner first if you use one.\n2) 2–3 drops — press from center out.\n3) Cream on top. AM: SPF.\n4) Retinoids/acids: night, slowly." },
    { ar: "١) وجه نظيف ورطب قليلاً.\n٢) نقطة على الخد والجبهة والذقن، ثم توزيع.\n٣) دقيقة صبر ثم الكريم.\n٤) محيط العين فقط إن صُمّم لذلك.", en: "1) Clean, slightly damp face.\n2) Dot cheeks, forehead, chin; spread.\n3) Wait a minute, then cream.\n4) Eye area only if the formula is made for it." },
    { ar: "١) بعد التنظيف.\n٢) طبقة خفيفة تكفي؛ لا تُغرقي.\n٣) أغلقي الترطيب.\n٤) إن لسع خفيفاً أول أيام، باعدي الاستخدام.", en: "1) After cleansing.\n2) A thin layer is enough; do not flood.\n3) Seal with moisturizer.\n4) Mild tingle in the first days? Space it out." },
  ],
  cream: [
    { ar: "١) بعد السيروم أو مباشرة بعد الغسول.\n٢) حبة بازيلاء للوجه + قليل للرقبة.\n٣) صباحاً SPF فوقه.\n٤) مساءً زيدي على الخدود الجافة.", en: "1) After serum or right after cleanse.\n2) Pea-size for face + a little neck.\n3) SPF over it in the morning.\n4) Extra on dry cheeks at night." },
    { ar: "١) دفّئي الكمية بين الأصابع.\n٢) ربّتي حتى تختفي.\n٣) القليل اليومي أهدى من الكثير مرة واحدة.", en: "1) Warm the amount between fingers.\n2) Press until it disappears.\n3) A little daily beats a lot once." },
  ],
  toner: [
    { ar: "١) فوراً بعد الغسول.\n٢) راحة اليد أو القطنة — بلا سحب.\n٣) بدون شطف → سيروم → مرطب.", en: "1) Right after cleansing.\n2) Palms or pad — no dragging.\n3) No rinse → serum → cream." },
    { ar: "١) بشرة نظيفة.\n٢) مرّري التونر/الوسادة.\n٣) إن كان مقشّراً: ليس بالضرورة يومياً.", en: "1) Clean skin.\n2) Sweep the toner or pad over.\n3) If exfoliating: not necessarily daily." },
  ],
  cleanser: [
    { ar: "١) ماء فاتر.\n٢) ٢٠–٣٠ ثانية تدليك ثم شطف كامل.\n٣) تربيت للتجفيف.\n٤) مكياج ثقيل: زيتي أولاً ثم هذا.", en: "1) Lukewarm water.\n2) 20–30 seconds, full rinse.\n3) Pat dry.\n4) Heavy makeup: oil first, then this." },
    { ar: "١) أول خطوة صباحًا ومساءً.\n٢) تجنّبي الماء المغلي.\n٣) إن شدّ الوجه، قصّري الوقت.", en: "1) First step, morning and night.\n2) Avoid hot water.\n3) If skin feels tight, shorten the time." },
  ],
  mask: [
    { ar: "١) بشرة نظيفة.\n٢) ١٠–٢٠ دقيقة (أو حسب العبوة).\n٣) إزالة أو تربيت الباقي + مرطب.\n٤) الطين/التقشير: ليس يومياً.", en: "1) Clean skin.\n2) 10–20 minutes (or as labeled).\n3) Remove or pat in + cream.\n4) Clay/acids: not daily." },
    { ar: "١) ١–٣ مرات أسبوعياً.\n٢) ابتعدي عن الجروح.\n٣) أكملي روتينك بعد الجلسة.", en: "1) One to three times a week.\n2) Avoid broken skin.\n3) Finish your routine after the session." },
  ],
  spf: [
    { ar: "١) آخر عناية صباحية.\n٢) كمية إصبعين تقريباً للوجه والرقبة.\n٣) دقيقة قبل المكياج.\n٤) أعيدي في الشمس الطويلة.", en: "1) Last morning step.\n2) About two fingers for face and neck.\n3) One minute before makeup.\n4) Reapply in long sun." },
    { ar: "١) صباحاً بعد المرطب.\n٢) وزّعي على الوجه والرقبة والأذنين.\n٣) انتظري قبل المكياج.\n٤) لا تقللي الكمية عن إصبعين.", en: "1) Morning, after moisturizer.\n2) Cover face, neck, and ears.\n3) Wait before makeup.\n4) Do not use less than two fingers' worth." },
  ],
  lip: [
    { ar: "١) شفاه نظيفة.\n٢) من الوسط للخارج.\n٣) لمسة خلال اليوم.\n٤) ليلاً أغنى إن كان مرطباً.", en: "1) Clean lips.\n2) Center to outer edge.\n3) Touch up through the day.\n4) Richer layer at night if balm/mask." },
    { ar: "١) ابدئي من المنتصف.\n٢) حدّدي الحواف بخفة.\n٣) طبقة ثانية للون أعمق.\n٤) أزيلي بلطف مساءً.", en: "1) Start at the center.\n2) Feather the edges lightly.\n3) Second layer for deeper color.\n4) Remove gently at night." },
    { ar: "١) رطّبي الشفاه أولاً إن جفّت.\n٢) امسحي الزائد بمنديل.\n٣) طبقة لون خفيفة.\n٤) أعيدي بعد الأكل.", en: "1) Moisturize lips first if dry.\n2) Blot excess with a tissue.\n3) Light color layer.\n4) Reapply after eating." },
  ],
  mascara: [
    { ar: "١) من الجذر للطرف بتعرج خفيف.\n٢) طبقة ثانية بعد الجفاف.\n٣) مزيل لطيف مساءً.\n٤) لا تشاركي الفرشاة.", en: "1) Root to tip, soft zigzag.\n2) Second coat after it sets.\n3) Gentle remover at night.\n4) Never share the wand." },
    { ar: "١) امسحي الزائد عن الفرشاة.\n٢) مرّري بهدوء دون ضغط.\n٣) الرموش السفلية بلمسة أخف.\n٤) استبدليها عند الجفاف أو الرائحة.", en: "1) Wipe excess off the wand.\n2) Sweep gently, no pressing.\n3) Lower lashes with a lighter touch.\n4) Replace it when dry or off-smelling." },
  ],
  brow: [
    { ar: "١) مشط للشكل.\n٢) فراغات بخطوط قصيرة.\n٣) تثبيت إن لزم.\n٤) مسح الزائد بقطنة.", en: "1) Brush into shape.\n2) Short strokes in gaps.\n3) Set if needed.\n4) Clean extras with a swab." },
    { ar: "١) امشطي باتجاه النمو.\n٢) املئي الفراغات فقط.\n٣) خففي البداية أكثر من الذيل.\n٤) ثبّتي بجل إن رغبتِ.", en: "1) Brush in the growth direction.\n2) Fill only the gaps.\n3) Keep the front softer than the tail.\n4) Set with gel if you like." },
  ],
  face: [
    { ar: "١) بشرة مرطّبة (+ SPF نهاراً).\n٢) كمية قليلة ووزّعي.\n٣) غطّي بطبقات خفيفة.\n٤) ثبّتي عند الحاجة.", en: "1) Moisturized skin (+ SPF by day).\n2) Start small and blend.\n3) Build in thin layers.\n4) Set for longer wear." },
    { ar: "١) رتّبي القطع حسب خطواتك المعتادة.\n٢) ابدئي بالأخف ثم الأثقل.\n٣) ادمجي كل طبقة قبل التالية.\n٤) نظّفي الأدوات بعد الاستخدام.", en: "1) Lay the pieces out in your usual order.\n2) Start light, then build.\n3) Blend each layer before the next.\n4) Clean tools after use." },
  ],
  base: [
    { ar: "١) بشرة مرطّبة، وبرايمر إن رغبتِ.\n٢) كمية صغيرة من المنتصف للخارج.\n٣) ادمجي الحواف جيداً.\n٤) ثبّتي المناطق الدهنية فقط.", en: "1) Moisturized skin; primer if you like.\n2) Small amount, center outward.\n3) Blend the edges well.\n4) Set only the oily zones." },
    { ar: "١) اختبري الدرجة على خط الفك.\n٢) طبقة رقيقة أولاً.\n٣) زيدي فقط حيث تحتاجين تغطية.\n٤) رشة تثبيت خفيفة في النهاية.", en: "1) Check the shade along the jaw.\n2) Thin layer first.\n3) Add only where coverage is needed.\n4) Light setting mist to finish." },
  ],
  cheek: [
    { ar: "١) ابتسمي بخفة لتحديد الموضع.\n٢) كمية قليلة على الفرشاة.\n٣) ادمجي للأعلى والخارج.\n٤) وازني الجانبين قبل الزيادة.", en: "1) Smile softly to find the spot.\n2) Little product on the brush.\n3) Blend up and outward.\n4) Balance both sides before adding more." },
    { ar: "١) ضعي على أعلى الخد.\n٢) ادمجي بحركات خفيفة.\n٣) الهايلايتر على نقاط الضوء فقط.\n٤) خففي الزائد بفرشاة نظيفة.", en: "1) Place on the upper cheek.\n2) Blend with light strokes.\n3) Highlighter only on light points.\n4) Soften excess with a clean brush." },
  ],
  powder: [
    { ar: "١) بعد الأساس أو وحده على بشرة مرطّبة.\n٢) اضغطي بخفة على منطقة T.\n٣) لا تكدّسي طبقات.\n٤) أعيدي عند اللمعان فقط.", en: "1) Over base, or alone on moisturized skin.\n2) Press lightly on the T-zone.\n3) Do not stack layers.\n4) Touch up only when shine appears." },
    { ar: "١) انفضي الزائد عن الفرشاة.\n٢) مرّري بلمسات قصيرة.\n٣) تحت العين بكمية أقل.\n٤) ادمجي الحواف أخيراً.", en: "1) Tap excess off the brush.\n2) Use short, light strokes.\n3) Less under the eyes.\n4) Blend edges last." },
  ],
  settingspray: [
    { ar: "١) آخر خطوة بعد المكياج.\n٢) أبعدي العبوة ٢٠ سم تقريباً.\n٣) رشّي بحركة X وT.\n٤) اتركيه يجف دون لمس.", en: "1) Last step after makeup.\n2) Hold the bottle about 20 cm away.\n3) Mist in X and T motions.\n4) Let it dry untouched." },
    { ar: "١) رشة خفيفة قبل البودرة إن رغبتِ.\n٢) ورشة أخيرة للتثبيت.\n٣) لا تُغرقي الوجه.\n٤) أغمضي العينين أثناء الرش.", en: "1) Light mist before powder if you like.\n2) Final mist to set.\n3) Do not drench the face.\n4) Close eyes while spraying." },
  ],
  hair: [
    { ar: "١) اتبعي تعليمات العبوة لنوع شعرك.\n٢) ابدئي بكمية صغيرة.\n٣) وزّعي على الشعر لا على الهواء.\n٤) راقبي النتيجة أسبوعين.", en: "1) Follow the label for your hair type.\n2) Start with a small amount.\n3) Work it through hair, not air.\n4) Judge after two weeks." },
    { ar: "١) شعر نظيف أو مبلل حسب العبوة.\n٢) قسّمي الشعر أقساماً.\n٣) لا تخلطي منتجات كثيرة دفعة واحدة.\n٤) قللي عند الثقل أو الدهنية.", en: "1) Clean or damp hair, as labeled.\n2) Work in sections.\n3) Do not layer many products at once.\n4) Use less if hair feels heavy or greasy." },
  ],
  shampoo: [
    { ar: "١) بلّلي الشعر جيداً.\n٢) دلّكي الفروة بأطراف الأصابع دقيقة.\n٣) اشطفي، وكرري عند الدهنية.\n٤) بلسم على الأطراف فقط.", en: "1) Wet hair thoroughly.\n2) Massage the scalp with fingertips for a minute.\n3) Rinse; repeat if oily.\n4) Conditioner on lengths only." },
    { ar: "١) كمية بحجم عملة للشعر المتوسط.\n٢) رغوة على الفروة لا الأطراف.\n٣) ماء فاتر للشطف.\n٤) لا تفركي الأطراف بقوة.", en: "1) Coin-size amount for medium hair.\n2) Lather at the scalp, not the ends.\n3) Rinse with lukewarm water.\n4) Do not scrub the ends hard." },
  ],
  conditioner: [
    { ar: "١) بعد الشامبو على شعر مبلل.\n٢) من منتصف الشعر للأطراف.\n٣) اتركيه ٢–٣ دقائق.\n٤) اشطفي أو اتركيه إن كان ليف إن.", en: "1) After shampoo, on wet hair.\n2) Mid-lengths to ends.\n3) Leave 2–3 minutes.\n4) Rinse, or leave in if it is a leave-in." },
    { ar: "١) اعصري الماء الزائد أولاً.\n٢) مشّطي بأصابعك للتوزيع.\n٣) تجنّبي الفروة إن كان شعرك دهنياً.\n٤) فكّي التشابك بلطف.", en: "1) Squeeze out excess water first.\n2) Finger-comb to distribute.\n3) Avoid the scalp if hair is oily.\n4) Detangle gently." },
  ],
  hairoil: [
    { ar: "١) قطرات قليلة على راحة اليد.\n٢) على أطراف شعر رطب أو جاف.\n٣) تجنّبي الفروة.\n٤) زيدي فقط عند الجفاف.", en: "1) A few drops in your palm.\n2) On damp or dry ends.\n3) Keep off the scalp.\n4) Add more only if ends stay dry." },
    { ar: "١) قبل التصفيف لحماية اللمعان.\n٢) أو لمسة أخيرة بعد التصفيف.\n٣) القليل يكفي دائماً.\n٤) لا تلمسي الجذور.", en: "1) Before styling for shine.\n2) Or a final touch after styling.\n3) A little is always enough.\n4) Keep away from roots." },
  ],
  hairmask: [
    { ar: "١) بعد الشامبو على شعر مبلل.\n٢) وزّعي على الأطوال والأطراف.\n٣) اتركيه حسب العبوة (٥–١٠ دقائق غالباً).\n٤) اشطفي جيداً، مرة أسبوعياً.", en: "1) After shampoo, on wet hair.\n2) Spread over lengths and ends.\n3) Leave as labeled (often 5–10 minutes).\n4) Rinse well; once a week." },
    { ar: "١) بعض الماسكات قبل الغسيل: اتبعي العبوة.\n٢) غطّي الشعر لدفء أفضل.\n٣) لا تتجاوزي الوقت الموصى.\n٤) بلسم خفيف بعدها إن لزم.", en: "1) Some masks go before washing: follow the label.\n2) Cover hair for gentle warmth.\n3) Do not exceed the stated time.\n4) Light conditioner after, if needed." },
  ],
  scalp: [
    { ar: "١) على فروة نظيفة وجافة غالباً.\n٢) قطرات على خطوط الفروة.\n٣) دلّكي بأطراف الأصابع.\n٤) لا يُشطف إلا إن ذُكر.", en: "1) On a clean, mostly dry scalp.\n2) Drops along scalp partings.\n3) Massage with fingertips.\n4) No rinse unless labeled." },
    { ar: "١) استخدميه بانتظام حسب العبوة.\n٢) كمية صغيرة تكفي.\n٣) تجنّبي الجروح والتهيّج.\n٤) النتيجة تُقاس بالأسابيع.", en: "1) Use consistently, as labeled.\n2) A small amount is enough.\n3) Avoid broken or irritated skin.\n4) Judge results over weeks." },
  ],
  styling: [
    { ar: "١) على شعر رطب أو جاف حسب العبوة.\n٢) كمية صغيرة، ووزّعي بالتساوي.\n٣) شكّلي بأصابعك أو فرشاة.\n٤) اتركيه يجف دون لمس كثير.", en: "1) On damp or dry hair, as labeled.\n2) Small amount, spread evenly.\n3) Shape with fingers or a brush.\n4) Let it dry without much touching." },
    { ar: "١) للتجعيد: اعصري الخصل للأعلى.\n٢) للفرد: مشّطي قبل الجفاف.\n٣) لا تكدّسي منتجات تصفيف كثيرة.\n٤) أعيدي التنشيط بالماء عند الحاجة.", en: "1) For curls: scrunch upward.\n2) For smooth looks: comb before it dries.\n3) Do not stack many stylers.\n4) Refresh with water when needed." },
  ],
  heatprotect: [
    { ar: "١) رشّي على شعر رطب أو جاف قبل الحرارة.\n٢) مشّطي للتوزيع المتساوي.\n٣) لا تُغرقي الخصل.\n٤) صفّفي بالمكواة أو المجفف بعدها.", en: "1) Spray on damp or dry hair before heat.\n2) Comb through for even coverage.\n3) Do not drench the strands.\n4) Then style with iron or dryer." },
    { ar: "١) قسّمي الشعر أقساماً.\n٢) رشة خفيفة لكل قسم.\n٣) انتظري ثواني قبل الحرارة.\n٤) حماية إضافية للأطراف الجافة.", en: "1) Work in sections.\n2) Light spray per section.\n3) Wait a few seconds before heat.\n4) Extra care on dry ends." },
  ],
  thermal: [
    { ar: "١) شعر جاف تماماً + واقي حرارة أولاً.\n٢) قسّمي الشعر أقساماً صغيرة.\n٣) مرّري المكواة ببطء مرة واحدة غالباً.\n٤) اتركي الخصلة تبرد، وافصلي الجهاز بعد الاستخدام.", en: "1) Fully dry hair + heat protectant first.\n2) Work in small sections.\n3) Glide the iron slowly, usually one pass.\n4) Let each section cool; unplug after use." },
    { ar: "١) اختاري حرارة تناسب شعرك (الأقل للخفيف).\n٢) لا تُبقي الألواح على خصلة واحدة طويلاً.\n٣) بعيداً عن الماء والجلد.\n٤) خزّنيها باردة في مكان جاف.", en: "1) Pick a heat that suits your hair (lower for fine hair).\n2) Do not hold plates on one section for long.\n3) Keep away from water and skin.\n4) Store cool, in a dry place." },
  ],
  hairtool: [
    { ar: "١) على فروة مبللة مع الشامبو أو جافة.\n٢) دوائر صغيرة بضغط لطيف.\n٣) دقيقة أو دقيقتان تكفي.\n٤) اغسلي الأداة وجفّفيها بعد كل مرة.", en: "1) On wet scalp with shampoo, or dry.\n2) Small circles, gentle pressure.\n3) One or two minutes is enough.\n4) Wash and dry the tool after each use." },
    { ar: "١) لا تخدشي الفروة بالأظافر أو الأداة.\n٢) توقفي عند التهيّج.\n٣) نظّفي بين الأسنان السيليكون.\n٤) استخدام خارجي فقط.", en: "1) Do not scratch the scalp with nails or tool.\n2) Stop if irritation appears.\n3) Clean between the silicone teeth.\n4) External use only." },
  ],
  brush: [
    { ar: "١) التقطي كمية صغيرة بالفرشاة.\n٢) انفضي الزائد قبل اللمس.\n٣) ادمجي بحركات خفيفة.\n٤) اغسلي الفرشاة أسبوعياً وجفّفيها مسطّحة.", en: "1) Pick up a small amount with the brush.\n2) Tap off excess before touching skin.\n3) Blend with light strokes.\n4) Wash weekly; dry flat." },
    { ar: "١) للظلال أو الخدود: ضغط خفيف أو تمرير للأعلى.\n٢) ادمجي الحواف بفرشاة نظيفة.\n٣) لا تفركي الجلد بقوة.\n٤) فرشاة نظيفة = لون أنقى.", en: "1) Shadow or cheeks: press lightly or sweep upward.\n2) Blend edges with a clean brush.\n3) Do not scrub the skin.\n4) A clean brush means truer color." },
  ],
  patch: [
    { ar: "١) بشرة نظيفة وجافة تماماً.\n٢) ضعي اللصقة على البقعة دون لمس الوجه اللاصق.\n٣) اتركيها ساعات أو طوال الليل.\n٤) أزيليها بلطف ولا تعيدي استخدامها.", en: "1) Fully clean, dry skin.\n2) Place the patch on the spot without touching the sticky side.\n3) Leave for hours or overnight.\n4) Remove gently; do not reuse." },
    { ar: "١) قبل المرطبات الثقيلة.\n٢) اضغطي الحواف ثواني.\n٣) بدّليها عندما تمتلئ أو تفقد الالتصاق.\n٤) لا تضعيها على جرح مفتوح.", en: "1) Before heavy creams.\n2) Press edges for a few seconds.\n3) Replace when saturated or loose.\n4) Not on open wounds." },
  ],
  eyepatch: [
    { ar: "١) بشرة نظيفة حول العين.\n٢) ضعيها تحت العين باتجاه مريح.\n٣) ١٥–٢٠ دقيقة غالباً.\n٤) ربّتي الباقي دون شطف.", en: "1) Clean skin around the eyes.\n2) Place under each eye, comfy direction.\n3) Usually 15–20 minutes.\n4) Pat in the rest; no rinse." },
    { ar: "١) برّديها قبل الاستخدام لانتعاش أكبر.\n٢) لا تشدّي الجلد عند الإزالة.\n٣) صباحاً قبل المكياج أو مساءً.\n٤) تجنّبي دخول السائل للعين.", en: "1) Chill before use for extra freshness.\n2) Do not tug skin on removal.\n3) Morning before makeup, or at night.\n4) Keep liquid out of the eyes." },
  ],
  eyecare: [
    { ar: "١) كمية بحجم حبة أرز لكل عين.\n٢) بالبنصر، تربيت خفيف حول العظمة.\n٣) صباحاً ومساءً.\n٤) الريتينول: مساءً وبالتدريج.", en: "1) Rice-grain amount per eye.\n2) Ring finger, gentle pats around the bone.\n3) Morning and night.\n4) Retinol: nights, gradually." },
    { ar: "١) لا تقتربي من خط الرموش.\n٢) للرولر: مرّري من الداخل للخارج.\n٣) توقفي عند اللسع المستمر.\n٤) SPF نهاراً حول العين أيضاً.", en: "1) Keep off the lash line.\n2) Roller: glide inner to outer.\n3) Stop if stinging persists.\n4) Daytime SPF around eyes too." },
  ],
  deodorant: [
    { ar: "١) على إبط نظيف وجاف.\n٢) طبقة رقيقة بالرول أون.\n٣) اتركيه يجف قبل اللبس.\n٤) لا يُستخدم على جلد متهيّج أو بعد الحلاقة مباشرة.", en: "1) On clean, dry underarms.\n2) Thin roll-on layer.\n3) Let it dry before dressing.\n4) Not on irritated or freshly shaved skin." },
    { ar: "١) صباحاً بعد الاستحمام.\n٢) لا تكدّسي طبقات.\n٣) أعيدي عند الحاجة فقط.\n٤) للاستخدام الخارجي.", en: "1) Morning, after showering.\n2) Do not stack layers.\n3) Reapply only if needed.\n4) External use only." },
  ],
  tool: [
    { ar: "١) بشرة نظيفة.\n٢) حركة لطيفة.\n٣) اغسلي الأداة بعدين.\n٤) توقفي عند ألم أو احمرار ثابت.", en: "1) Clean skin.\n2) Gentle motion.\n3) Wash the tool after.\n4) Stop if pain or lasting red." },
    { ar: "١) نظّفي الأداة قبل الاستخدام.\n٢) ضغط خفيف ومتساوٍ.\n٣) لا تستخدميها على جروح.\n٤) جفّفيها وخزّنيها نظيفة.", en: "1) Clean the tool before use.\n2) Light, even pressure.\n3) Never on broken skin.\n4) Dry and store it clean." },
  ],
  lotion: [
    { ar: "١) بعد الحمام على بشرة نديّة.\n٢) من الأطراف للداخل.\n٣) ركّزي على الكوعين والساقين.\n٤) صباح أو مساء.", en: "1) After shower, skin still damp.\n2) Limbs toward center.\n3) Elbows and dry legs again.\n4) Morning or night." },
    { ar: "١) طبقة أرق صباحاً، أغنى مساءً.\n٢) على بشرة رطبة قليلاً.\n٣) دلّكي حتى الامتصاص.\n٤) أعيدي على المناطق الجافة.", en: "1) Thinner layer by day, richer at night.\n2) On slightly damp skin.\n3) Massage until absorbed.\n4) Repeat on dry areas." },
  ],
  scrub: [
    { ar: "١) بشرة مبللة بعد الغسول.\n٢) دوائر ناعمة ثوانٍ.\n٣) شطف + ترطيب.\n٤) ١–٢× أسبوعياً فقط.", en: "1) Wet skin after cleanse.\n2) Soft circles, few seconds.\n3) Rinse + moisturize.\n4) Only 1–2× weekly." },
    { ar: "١) لا تجمعيه مع أحماض قوية بنفس اليوم.\n٢) حركات دائرية بلا ضغط.\n٣) اشطفي بماء فاتر.\n٤) مرطّب + SPF بعده نهاراً.", en: "1) Not with strong acids the same day.\n2) Circles without pressure.\n3) Rinse lukewarm.\n4) Moisturizer + SPF after, by day." },
  ],
  balm: [
    { ar: "١) على الجفاف أو آخر طبقة.\n٢) طبقة رقيقة.\n٣) أعيدي ليلاً.\n٤) بعيداً عن العين ما لم يُذكر.", en: "1) On dry spots or as last step.\n2) Thin layer.\n3) Again at night if needed.\n4) Away from eyes unless labeled." },
    { ar: "١) دفّئي قليلاً بين الأصابع.\n٢) على الشفاه أو البقع الجافة.\n٣) طبقة أخيرة ليلاً للقفل.\n٤) أعيدي عند الشد.", en: "1) Warm a little between fingers.\n2) On lips or dry patches.\n3) Last layer at night to seal.\n4) Reapply when tight." },
  ],
  ampoule: [
    { ar: "١) مساءً غالباً.\n٢) قطرات قليلة بالضغط.\n٣) كريم فوقها.\n٤) أول أسبوع: يوم بعد يوم.", en: "1) Often at night.\n2) Few drops, pressed in.\n3) Cream to seal.\n4) Week one: every other night." },
    { ar: "١) بعد التونر وقبل الكريم.\n٢) قطرات على الوجه والرقبة.\n٣) اضغطي لا تفركي.\n٤) اختبري أولاً إن كانت بشرتك حساسة.", en: "1) After toner, before cream.\n2) Drops over face and neck.\n3) Press, do not rub.\n4) Patch-test first if sensitive." },
  ],
  lashbrow: [
    { ar: "١) على بشرة نظيفة مساءً.\n٢) مرّري على خط الرموش والحواجب.\n٣) كمية قليلة تكفي.\n٤) لا تلمسي داخل العين.", en: "1) On clean skin at night.\n2) Glide along lash line and brows.\n3) A little is enough.\n4) Keep out of the eyes." },
    { ar: "١) حواجب: باتجاه النمو.\n٢) رموش: على الجذور الخارجية.\n٣) انتظري قبل المكياج.\n٤) توقفي عند التهيّج.", en: "1) Brows: follow growth direction.\n2) Lashes: along the outer roots.\n3) Wait before makeup.\n4) Stop if irritation appears." },
  ],
  care: [
    { ar: "١) نظّفي → عالجي → احمي.\n٢) كمية معتدلة.\n٣) راقبي الأسبوع الأول.\n٤) SPF مع التفتيح أو الأحماض.", en: "1) Cleanse → treat → protect.\n2) Moderate amount.\n3) Watch week one.\n4) SPF with brightening or acids." },
    { ar: "١) اتبعي ترتيب العبوة إن كان طقماً.\n٢) أدخلي منتجاً جديداً واحداً كل مرة.\n٣) راقبي أسبوعاً.\n٤) بسّطي عند التهيّج.", en: "1) Follow the set order if it is a kit.\n2) Introduce one new product at a time.\n3) Watch for a week.\n4) Simplify if irritation appears." },
  ],
};

function usePair(kind, rng) {
  const bank = USE_PAIRS[kind] || USE_PAIRS.care;
  const idx = Math.floor(rng() * bank.length) % bank.length;
  return bank[idx];
}

const DEVICE_TIPS_AR = ["افصلي الجهاز واتركيه يبرد قبل التخزين.", "خزّني الأداة نظيفة وجافة.", "بعيداً عن الماء دائماً.", "استخدام خارجي فقط."];
const DEVICE_TIPS_EN = ["Unplug and let it cool before storing.", "Store the tool clean and dry.", "Keep away from water, always.", "External use only."];

/* Fail loudly if a kind loses its AR/EN pairing (W-59). */
function validateBanks() {
  const kinds = new Set([...Object.keys(FEEL_AR), ...Object.keys(FEEL_EN), ...Object.keys(USE_PAIRS)]);
  for (const k of kinds) {
    if (!FEEL_AR[k] || !FEEL_EN[k] || FEEL_AR[k].length !== FEEL_EN[k].length) throw new Error("FEEL pairing broken: " + k);
    if (!SKIN_AR[k] || !SKIN_EN[k] || SKIN_AR[k].length !== SKIN_EN[k].length) throw new Error("SKIN pairing broken: " + k);
    if (!USE_PAIRS[k] || !USE_PAIRS[k].length) throw new Error("USE pairing missing: " + k);
    for (const pr of USE_PAIRS[k]) {
      if (pr.ar.split("\n").length !== pr.en.split("\n").length) throw new Error("USE line pairing broken: " + k);
    }
  }
}

/** Build a full description with rotating sentence architecture */
const CARE_TIPS_AR = [
  "انتظمي أسبوعين قبل الحكم النهائي.",
  "خزّنيها في مكان معتدل وأغلقي الغطاء.",
  "أي لسع مستمر؟ خفّفي أو راجعي مختصاً.",
  "الجمال الأهدأ يأتي من روتين قصير ثابت.",
];
const CARE_TIPS_EN = [
  "Give it two steady weeks before you decide.",
  "Keep it cool-ish and cap it tight.",
  "Ongoing sting? Ease off or ask a pro.",
  "Quiet beauty loves a short, steady routine.",
];

function tidyCopy(s) {
  return s.replace(/\s+/g, " ").replace(/\s+\./g, ".").trim();
}

/* One index, then the legacy discarded draw, so AR/EN stay paired (W-59)
   and the deterministic sequence for existing copy does not shift. */
function pairedBank(bankA, bankE, rng) {
  const idx = Math.floor(rng() * bankA.length) % bankA.length;
  rng();
  return [bankA[idx], bankE[idx % bankE.length]];
}

function descFeelSkin(kind, rng) {
  const feelA = FEEL_AR[kind] || FEEL_AR.care;
  const feelE = FEEL_EN[kind] || FEEL_EN.care;
  const skinA = SKIN_AR[kind] || SKIN_AR.care;
  const skinE = SKIN_EN[kind] || SKIN_EN.care;
  const [feelAr, feelEn] = pairedBank(feelA, feelE, rng);
  const [skinAr, skinEn] = pairedBank(skinA, skinE, rng);
  return { feelAr, feelEn, skinAr, skinEn };
}

function descTips(kind, rng) {
  const deviceKind = ["thermal", "hairtool", "brush", "tool"].includes(kind);
  const tipBankA = deviceKind ? DEVICE_TIPS_AR : CARE_TIPS_AR;
  const tipBankE = deviceKind ? DEVICE_TIPS_EN : CARE_TIPS_EN;
  const [tipA, tipE] = pairedBank(tipBankA, tipBankE, rng);
  return { tipA, tipE };
}

function descContext(p, kind, rng) {
  const brand = p.brand || "Naqa";
  const tAr = short(p.nameAr, 52);
  const tEn = short(p.nameEn, 56);
  const szA = sizeAr(p);
  const szE = sizeEn(p);
  const ing = ingsOf(p);
  const primary = ing.length ? pick(rng, ing) : null;
  const tone = descFeelSkin(kind, rng);
  const style = Math.floor(rng() * 7); // 0..6 different blueprints
  const sizeA = szA ? `الحجم ≈ ${szA}.` : "";
  const sizeE = szE ? `Size ≈ ${szE}.` : "";
  const tips = descTips(kind, rng);
  return { brand, tAr, tEn, primary, style, sizeA, sizeE, ...tone, ...tips };
}

function descStyle0(c) {
  const { tAr, tEn, brand, feelAr: feelA, feelEn: feelE, skinAr: skA, skinEn: skE, primary, sizeA, sizeE, tipA, tipE } = c;
  const descAr = `${tAr} من ${brand}. ${feelA}${primary ? `، مع حضور ${primary.ar} لـ${primary.arB}` : ""}. ${sizeA} يناسب ${skA}. ${tipA}`;
  const descEn = `${tEn} by ${brand}. ${cap(feelE)}${primary ? `, with ${primary.en} for ${primary.enB}` : ""}. ${sizeE} Suits ${skE}. ${tipE}`;
  return { descAr, descEn };
}

function descStyle1(c) {
  const { tAr, tEn, brand, feelAr: feelA, feelEn: feelE, skinAr: skA, skinEn: skE, primary, sizeA, sizeE, tipA, tipE } = c;
  const descAr = `لماذا ${brand} هنا؟ لأن ${tAr} يقدّم خطوة واحدة واضحة: ${feelA}. ${primary ? `المكوّن الأبرز: ${primary.ar} (${primary.arB}).` : "بدون ضجيج وعود طويلة."} ${sizeA} لـ${skA}. ${tipA}`;
  const descEn = `Why ${brand}? Because ${tEn} does one clear job: ${feelE}. ${primary ? `Standout: ${primary.en} (${primary.enB}).` : "No long promise list."} ${sizeE} For ${skE}. ${tipE}`;
  return { descAr, descEn };
}

function descStyle2(c) {
  const { tAr, tEn, brand, feelAr: feelA, feelEn: feelE, skinAr: skA, skinEn: skE, primary, sizeA, sizeE, tipA, tipE } = c;
  const descAr = `رقيق في الإحساس، صادق في الدور — ${tAr}. علامة ${brand}${primary ? ` تعتمد لمسة ${primary.ar}` : ""}. ${feelA}. ${sizeA} يناسب ${skA}. ${tipA}`;
  const descEn = `Soft to the touch, honest in role — ${tEn}. ${brand}${primary ? ` leans on ${primary.en}` : ""}. ${cap(feelE)}. ${sizeE} Best with ${skE}. ${tipE}`;
  return { descAr, descEn };
}

function descStyle3(c) {
  const { tAr, tEn, brand, feelAr: feelA, feelEn: feelE, skinAr: skA, skinEn: skE, primary, sizeA, sizeE, tipA, tipE } = c;
  const descAr = `${brand} × عناية يومية: ${tAr}. ${primary ? `يُبرز ${primary.ar} من أجل ${primary.arB}.` : "يُركّز على راحة الاستخدام."} الملمس: ${feelA}. ${sizeA} ${skA}. ${tipA}`;
  const descEn = `${brand} for daily care: ${tEn}. ${primary ? `It brings ${primary.en} for ${primary.enB}.` : "Comfort-first use."} Feel: ${feelE}. ${sizeE} ${cap(skE)}. ${tipE}`;
  return { descAr, descEn };
}

function descStyle4(c) {
  const { tAr, tEn, brand, feelAr: feelA, feelEn: feelE, skinAr: skA, skinEn: skE, primary, sizeA, sizeE, tipA, tipE } = c;
  const descAr = `اختاري ${tAr} حين تريدين نتيجة بلا تعقيد. من ${brand}، ${feelA}${primary ? ` بفضل ${primary.ar}` : ""}. ${sizeA} مُخصص تقريباً لـ${skA}. ${tipA}`;
  const descEn = `Reach for ${tEn} when you want results without a maze. From ${brand}, ${feelE}${primary ? ` thanks to ${primary.en}` : ""}. ${sizeE} Aimed at ${skE}. ${tipE}`;
  return { descAr, descEn };
}

function descStyle5(c) {
  const { tAr, tEn, brand, feelAr: feelA, feelEn: feelE, skinAr: skA, skinEn: skE, primary, sizeA, sizeE, tipA, tipE } = c;
  const descAr = `${tAr}. قصة قصيرة: تنظيف/عناية/حماية حسب نوعه، و${brand} هنا لتسهيل اليوم. ${feelA}. ${primary ? `${primary.ar} → ${primary.arB}.` : ""} ${sizeA} ${skA}. ${tipA}`;
  const descEn = `${tEn}. Short story: cleanse, treat, or protect as labeled — ${brand} keeps the day simple. ${cap(feelE)}. ${primary ? `${cap(primary.en)} → ${primary.enB}.` : ""} ${sizeE} ${cap(skE)}. ${tipE}`;
  return { descAr, descEn };
}

function descStyle6(c) {
  const { tAr, tEn, brand, feelAr: feelA, feelEn: feelE, skinAr: skA, skinEn: skE, primary, sizeA, sizeE, tipA, tipE } = c;
  const descAr = `لمسة ${brand} في ${tAr}: ${feelA}. ${primary ? `يُذكر فيه ${primary.ar} لدعم ${primary.arB}.` : "صيغة مباشرة تُحترم مع الوقت."} ${sizeA} يناسب ${skA}. ${tipA}`;
  const descEn = `${brand}'s touch in ${tEn}: ${feelE}. ${primary ? `Notes of ${primary.en} support ${primary.enB}.` : "A direct formula that earns trust over time."} ${sizeE} Fits ${skE}. ${tipE}`;
  return { descAr, descEn };
}

const DESC_STYLES = [descStyle0, descStyle1, descStyle2, descStyle3, descStyle4, descStyle5, descStyle6];

/** Build a full description with rotating sentence architecture */
function buildDesc(p, kind, rng) {
  const ctx = descContext(p, kind, rng);
  const text = DESC_STYLES[ctx.style](ctx);
  return {
    descAr: tidyCopy(text.descAr),
    descEn: tidyCopy(text.descEn),
    skinAr: ctx.skinAr,
    skinEn: ctx.skinEn,
  };
}

function buildCopy(p) {
  const rng = mulberry32((Number(p.id) * 2654435761) >>> 0 || 1);
  const kind = kindOf(p);
  const d = buildDesc(p, kind, rng);
  const use = usePair(kind, rng);
  return {
    descAr: d.descAr,
    descEn: d.descEn,
    useAr: use.ar,
    useEn: use.en,
    skinAr: d.skinAr,
    skinEn: d.skinEn,
    kind,
  };
}

function main() {
  validateBanks();
  const files = fs.readdirSync(DIR).filter((f) => f.endsWith(".js") && f !== "TEMPLATE.js").sort();
  let total = 0;
  const kinds = {};
  const seenAr = new Set();
  const seenEn = new Set();
  let coll = 0;

  for (const file of files) {
    const full = path.join(DIR, file);
    const code = fs.readFileSync(full, "utf8");
    const fn = new Function("window", code + "\n;return window.NAQA_PRODUCTS;");
    const products = fn({ NAQA_PRODUCTS: [] });
    if (!products.length) continue;

    for (const p of products) {
      const c = buildCopy(p);
      p.descAr = c.descAr;
      p.descEn = c.descEn;
      p.useAr = c.useAr;
      p.useEn = c.useEn;
      p.skinAr = c.skinAr;
      p.skinEn = c.skinEn;
      kinds[c.kind] = (kinds[c.kind] || 0) + 1;
      total++;
      if (seenAr.has(c.descAr) || seenEn.has(c.descEn)) coll++;
      seenAr.add(c.descAr);
      seenEn.add(c.descEn);
    }

    const header = `/* Brand: ${products[0].brand} · ${products.length} products · edit AR/EN fields here */\n`;
    const body =
      "window.NAQA_PRODUCTS = window.NAQA_PRODUCTS || [];\nwindow.NAQA_PRODUCTS.push(\n" +
      products.map((p, i) => JSON.stringify(p, null, 2) + (i < products.length - 1 ? "," : "")).join("\n") +
      "\n);\n";
    fs.writeFileSync(full, header + body);
    console.log("OK", file, products.length);
  }

  console.log({ total, kinds, uniqueAr: seenAr.size, uniqueEn: seenEn.size, collisions: coll });
  execFileSync("node", [path.join(__dirname, "build-products-bundle.js")], { stdio: "inherit" });
}

main();
