/* brand logos local */
const BRAND_LOGO={
"Abib":"media/brands/abib.png",
"ACM":"media/brands/acm.png",
"Acure":"media/brands/acure.png",
"Anua":"media/brands/anua.png",
"Arencia":"media/brands/arencia.png",
"Aromatica":"media/brands/aromatica.png",
"AXIS-Y":"media/brands/axis-y.png",
"BaByliss PRO":"media/brands/babyliss-pro.png",
"Beauty of Joseon":"media/brands/beauty-of-joseon.png",
"Biodance":"media/brands/biodance.png",
"Bioderma":"media/brands/bioderma.png",
"Bourjois":"media/brands/bourjois.png",
"Cantu":"media/brands/cantu.png",
"Celimax":"media/brands/celimax.png",
"Centellian24":"media/brands/centellian24.png",
"Cetaphil":"media/brands/cetaphil.png",
"Cosrx":"media/brands/cosrx.png",
"Dr.Althea":"media/brands/dr-althea.png",
"Dr.Melaxin":"media/brands/dr-melaxin.png",
"epii":"media/brands/epii.png",
"EQQUALBERRY":"media/brands/eqqualberry.png",
"essence":"media/brands/essence.png",
"Eucerin":"media/brands/eucerin.png",
"GHD":"media/brands/ghd.png",
"HaruHaru":"media/brands/haruharu.png",
"ISDIN":"media/brands/isdin.png",
"K-Secret":"media/brands/k-secret.png",
"K18":"media/brands/k18.png",
"L'oréal":"media/brands/l-or-al.png",
"La Roche-Posay":"media/brands/la-roche-posay.png",
"LANEIGE":"media/brands/laneige.png",
"LIANGYAN":"media/brands/liangyan.png",
"LOLLIS":"media/brands/lollis.png",
"M.Asam":"media/brands/m-asam.png",
"Makeup Revolution":"media/brands/revolution.png",
"Mary&May":"media/brands/mary-may.png",
"Medicube":"media/brands/medicube.png",
"MISSHA":"media/brands/missha.png",
"Neutrogena":"media/brands/neutrogena.png",
"Numbuzin":"media/brands/numbuzin.png",
"Nuova Donatella":"media/brands/nuova-donatella.png",
"NYX":"media/brands/nyx.png",
"OLAPLEX":"media/brands/olaplex.png",
"Purito":"media/brands/purito.png",
"Schwarzkopf":"media/brands/schwarzkopf.png",
"Seapuri":"media/brands/seapuri.png",
"SHEGLAM":"media/brands/sheglam.png",
"Shiseido":"media/brands/shiseido.png",
"Skin Doctor":"media/brands/skin-doctor.png",
"SKIN1004":"media/brands/skin1004.png",
"Stridex":"media/brands/stridex.png",
"The Ordinary":"media/brands/the-ordinary.png",
"TIRTIR":"media/brands/tirtir.png",
"TOCOBO":"media/brands/tocobo.png",
"Ultru":"media/brands/ultru.png",
"Uriage":"media/brands/uriage.png",
"Vaseline":"media/brands/vaseline.png",
"ViveLab":"media/brands/vivelab.png",
"YC":"media/brands/yc.png"
};

/* Resolve logo path for any brand name (case/spacing/aliases) */
function naqaNormBrandKey(s){
  return String(s||"")
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g,"")
    .replace(/[''´`]/g,"")
    .replace(/&/g,"and")
    .replace(/[^a-z0-9]+/g,"");
}
var NAQA_BRAND_ALIASES = {
  "loral":"L'oréal", "loreal":"L'oréal",
  "larocheposay":"La Roche-Posay", "laroche":"La Roche-Posay",
  "beautyofjoseon":"Beauty of Joseon",
  "theordinary":"The Ordinary",
  "makeuprevolution":"Makeup Revolution", "revolution":"Makeup Revolution",
  "marymay":"Mary&May", "maryandmay":"Mary&May",
  "masam":"M.Asam", "axisy":"AXIS-Y",
  "dralthea":"Dr.Althea", "drmelaxin":"Dr.Melaxin",
  "babyliss":"BaByliss PRO", "babylisspro":"BaByliss PRO",
  "haruharuwonder":"HaruHaru", "haruharu":"HaruHaru",
  "skin1004":"SKIN1004", "sheglam":"SHEGLAM",
  "laneige":"LANEIGE", "olaplex":"OLAPLEX", "tirtir":"TIRTIR", "tocobo":"TOCOBO",
  "eqqualberry":"EQQUALBERRY", "ksecret":"K-Secret",
  "nuovadonatella":"Nuova Donatella", "ghd":"GHD",
  "skindoctor":"Skin Doctor", "centellian":"Centellian24"
};
function resolveBrandLogo(brand){
  var b = String(brand||"").trim();
  if(!b) return "";
  if(typeof BRAND_LOGO!=="undefined" && BRAND_LOGO[b]) return BRAND_LOGO[b];
  var n = naqaNormBrandKey(b);
  if(typeof BRAND_LOGO!=="undefined"){
    for(var k in BRAND_LOGO){
      if(!Object.prototype.hasOwnProperty.call(BRAND_LOGO,k)) continue;
      if(naqaNormBrandKey(k)===n) return BRAND_LOGO[k];
    }
  }
  var alias = NAQA_BRAND_ALIASES[n];
  if(alias && typeof BRAND_LOGO!=="undefined" && BRAND_LOGO[alias]) return BRAND_LOGO[alias];
  return "";
}
function resolveBrandDomain(brand){
  var b = String(brand||"").trim();
  if(!b) return "";
  if(typeof BRAND_DOMAIN!=="undefined" && BRAND_DOMAIN[b]) return BRAND_DOMAIN[b];
  var n = naqaNormBrandKey(b);
  if(typeof BRAND_DOMAIN!=="undefined"){
    for(var k in BRAND_DOMAIN){
      if(!Object.prototype.hasOwnProperty.call(BRAND_DOMAIN,k)) continue;
      if(naqaNormBrandKey(k)===n) return BRAND_DOMAIN[k];
    }
  }
  var alias = NAQA_BRAND_ALIASES[n];
  if(alias && typeof BRAND_DOMAIN!=="undefined" && BRAND_DOMAIN[alias]) return BRAND_DOMAIN[alias];
  return "";
}
