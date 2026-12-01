/* config — Naqa Oman */
const WA_NUMBER = "96879088349";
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
