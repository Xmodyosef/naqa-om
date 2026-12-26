/* config — Naqa Oman */
var WA_NUMBER = "96879088349";

/* F-05: single WhatsApp source. WA_NUMBER is the config default (var, not
   const, so cloud settings can actually replace it); the effective number
   is read at send time via naqaWaNumber() in checkout/footer/reviews. */
var WA_DEFAULT = WA_NUMBER;
function naqaNormalizeWa(v) {
  var d = String(v == null ? "" : v).replace(/\D/g, "");
  if (d.indexOf("00") === 0) d = d.slice(2);
  if (d.length === 8) d = "968" + d; /* Oman local -> country code */
  return (d.length >= 9 && d.length <= 15) ? d : "";
}
function naqaWaNumber() {
  var cloud = (typeof window !== "undefined") ? naqaNormalizeWa(window.NAQA_WA) : "";
  return cloud || naqaNormalizeWa(WA_NUMBER) || naqaNormalizeWa(WA_DEFAULT);
}
function naqaSetWaNumber(v) {
  var n = naqaNormalizeWa(v);
  if (!n) return "";
  WA_NUMBER = n;
  try { window.WA_NUMBER = n; window.NAQA_WA = n; } catch (e) {}
  return n;
}
const CURRENCY = "ر.ع";
const SITE = "Naqa Oman";
const DELIVERY_FEE = 2;
const COD_FEE = 1.5;
const FREE_SHIP_MIN = 30;
const VAT_RATE = 0.05; /* 5% inclusive — prices already include VAT */
const ORDERS_CAP = 2000; /* single orders cap: store list, admin local list, and cloud list */

/* Bank transfer (manual). Leave empty until you set real details — do not invent.
   var (not const): cloud store settings override these via window after boot
   (js/store-cloud-boot.js); readers go through bankNameVal()/bankIbanVal() in js/cart.js. */
var BANK_NAME = "";
var BANK_IBAN = "";
const BANK_HINT_AR = "أضيفي اسم البنك ورقم الحساب في js/config.js ثم انشري";
const BANK_HINT_EN = "Add bank name + IBAN in js/config.js then publish";

const BRAND_DOMAIN = {
  "ACM": "acm-laboratoire.com",
  "AXIS-Y": "axis-y.com",
  "Abib": "abib.com",
  "Acure": "acure.com",
  "Anua": "anua.com",
  "Arencia": "arencia.com",
  "Aromatica": "aromatica.com",
  "Beauty of Joseon": "beautyofjoseon.com",
  "Biodance": "biodance.com",
  "Bioderma": "bioderma.com",
  "Cantu": "cantubeauty.com",
  "Celimax": "celimax.co.kr",
  "Centellian24": "centellian24.com",
  "Cetaphil": "cetaphil.com",
  "Cosrx": "cosrx.com",
  "Dr.Althea": "dralthea.com",
  "EQQUALBERRY": "eqqualberry.com",
  "Eucerin": "eucerin.com",
  "HaruHaru": "haruharuwonder.com",
  "ISDIN": "isdin.com",
  "K18": "k18hair.com",
  "L'oréal": "loreal.com",
  "LANEIGE": "laneige.com",
  "La Roche-Posay": "laroche-posay.com",
  "M.Asam": "m-asam.com",
  "MISSHA": "missha.com",
  "Mary&May": "marynmay.com",
  "Medicube": "medicube.com",
  "NYX": "nyxcosmetics.com",
  "Neutrogena": "neutrogena.com",
  "Numbuzin": "numbuzin.com",
  "OLAPLEX": "olaplex.com",
  "Purito": "purito.com",
  "SHEGLAM": "sheglam.com",
  "SKIN1004": "skin1004.com",
  "Schwarzkopf": "schwarzkopf.com",
  "Shiseido": "shiseido.com",
  "Stridex": "stridex.com",
  "TIRTIR": "tirtir.com",
  "TOCOBO": "tocobo.com",
  "The Ordinary": "theordinary.com",
  "Uriage": "uriage.com",
  "Vaseline": "vaseline.com",
  "essence": "essence.eu",
  "Makeup Revolution": "revolutionbeauty.com",
  "Bourjois": "bourjois.com",
  "GHD": "ghdhair.com",
  "Nuova Donatella": "nuovadonatella.com",
  "BaByliss PRO": "babylisspro.com",
  "Dr.Melaxin": "drmelaxin.com",
  "K-Secret": "ksecret.com",
  "Seapuri": "seapuri.com",
  "ViveLab": "vivelab.co.kr",
  "LIANGYAN": "liangyan.com",
  "LOLLIS": "lollis.com",
  "epii": "epii.com",
  "YC": "yc.com",
  "Ultru": "ultru.com",
  "Skin Doctor": "skindoctor.com",
};
