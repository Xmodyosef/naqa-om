/* cart logic + drawer UI + payment / delivery fee
 Rules:
 - Delivery list: 2 OMR; free at 30+ (show list struck when waived)
 - COD list: 1.5 OMR; only for cash on delivery; bank-account method waives (struck)
 - Bank account = manual (no gateway): customer pays then sends proof on WhatsApp
*/
/* W-28: normalize the persisted cart — merge duplicate ids, coerce qty to
   positive integers, drop unknown/hidden products, clamp to stock.
   Runs at load and on render (products/overrides may settle later);
   persists only when something actually changed. */
function normalizeCart(){
  if(!Array.isArray(cart)) cart = [];
  var byId = {};
  var order = [];
  cart.forEach(function(it){
    if(!it) return;
    var id = Number(it.id);
    var qty = Math.floor(Number(it.qty));
    if(!isFinite(id) || id <= 0 || !isFinite(qty) || qty <= 0) return;
    if(byId[id]) byId[id].qty += qty;
    else { byId[id] = { id: id, qty: qty }; order.push(id); }
  });
  var list = (typeof products !== "undefined" && Array.isArray(products)) ? products : null;
  var out = [];
  order.forEach(function(id){
    var line = byId[id];
    if(list){
      var p = list.find(function(x){ return Number(x.id) === id; });
      if(!p || p.hidden) return;
      if(p.stock != null){
        var stock = Number(p.stock);
        if(isFinite(stock)){
          if(stock <= 0) return;
          if(line.qty > stock) line.qty = stock;
        }
      }
    }
    out.push(line);
  });
  if(JSON.stringify(out) !== JSON.stringify(cart)){
    cart = out;
    if(typeof saveCart === "function") saveCart();
  }
  return cart;
}
function cartQtyAllowed(product, qty){
  var n = Number(qty);
  if(!Number.isInteger(n) || n < 1 || n > 20) return false;
  if(product && product.stock != null){
    var stock = Number(product.stock);
    if(!isFinite(stock) || stock < 0 || n > stock) return false;
  }
  return true;
}
function cartQtyLimitMessage(){
  return (typeof lang !== "undefined" && lang === "en")
    ? "Maximum 20 per product"
    : "الحد الأقصى ٢٠ للمنتج";
}
function cartSubtotal(){
  return cart.reduce(function(sum, item){
    var product = (typeof products !== "undefined" && products)
      ? products.find(function(p){ return Number(p.id) === Number(item.id); })
      : null;
    var price = product && Number(product.price) > 0 ? Number(product.price) : Number(item.price) || 0;
    return sum + price * (Number(item.qty) || 0);
  }, 0);
}
function getPayMethod(){
  const r=document.querySelector('input[name="payMethod"]:checked');
  const v=(r && r.value) || "cod";
  if(v==="paid" || v==="transfer" || v==="bank") return "transfer";
  return "cod";
}
function feeBreakdown(subtotal, pay){
  const delBase=(typeof DELIVERY_FEE==="number")?DELIVERY_FEE:2;
  const codBase=(typeof COD_FEE==="number")?COD_FEE:1.5;
  const min=(typeof FREE_SHIP_MIN==="number")?FREE_SHIP_MIN:30;
  pay=pay||getPayMethod();
  if(pay==="paid" || pay==="bank") pay="transfer";
  subtotal=subtotal!=null?subtotal:cartSubtotal();
  const freeShip = subtotal >= min;
  const deliveryList = delBase;
  const codList = codBase;
  const delivery = freeShip ? 0 : delBase;
  const codFee = (pay==="transfer") ? 0 : codBase;
  return {
    subtotal:subtotal,
    delivery:delivery,
    codFee:codFee,
    deliveryList:deliveryList,
    codList:codList,
    deliveryWaived: freeShip,
    codWaived: pay==="transfer",
    shipping:delivery+codFee,
    grand:subtotal+delivery+codFee,
    pay:pay,
    freeShip:freeShip,
    freeShipMin:min
  };
}
function feeCell(listAmt, charged, waived, freeLab){
  if(waived){
    return '<span class="fee-was">'+money(listAmt)+'</span><span class="fee-now">'+(freeLab||"0")+'</span>';
  }
  return '<span class="fee-now">'+money(charged)+'</span>';
}
/* Bank details: cloud store settings (window.NAQA_BANK_*) override the
   js/config.js defaults after boot. An empty cloud value means "not set"
   and never wipes a published config.js default. */
function bankCfgVal(winKey, fallback){
  try{
    var v=(typeof window!=="undefined")?window[winKey]:"";
    if(typeof v==="string" && v.trim()) return v.trim();
  }catch(e){}
  return (typeof fallback==="string"?fallback:"").trim();
}
function bankNameVal(){ return bankCfgVal("NAQA_BANK_NAME", (typeof BANK_NAME==="string"?BANK_NAME:"")); }
function bankIbanVal(){ return bankCfgVal("NAQA_BANK_IBAN", (typeof BANK_IBAN==="string"?BANK_IBAN:"")); }
function bankReady(){
  return !!(bankNameVal() && bankIbanVal());
}
function syncBankOption(){
  var opt=document.getElementById("payBankOpt");
  var ready=bankReady();
  if(opt) opt.hidden=!ready;
  if(!ready){
    var cod=document.getElementById("payCod");
    if(cod) cod.checked=true;
  }
}
function paySumLabels(){
  return {
    freeLab: lang==="en"?"Free":"مجاني",
    zeroLab: lang==="en"?"0.000":"٠.٠٠٠",
    shipTag: lang==="en"?"30+ free":"٣٠+ مجاني",
    codTag: lang==="en"?"waived (bank)":"ملغاة (حساب بنكي)"
  };
}
function paySumVatAmt(b){
  if(typeof cartVatFromLines==="function"){
    return cartVatFromLines(cart.map(function(i){
      var p=(typeof products!=="undefined"?products.find(function(x){return x.id===i.id}):null)||i;
      return {price:p.price!=null?p.price:i.price,qty:i.qty,taxMode:p.taxMode,taxCustom:p.taxCustom};
    }));
  }
  return (typeof vatOf==="function"?vatOf(b.grand):0);
}
function paySumHtml(b, bank, vatAmt, shipCell, codCell, shipNote, codNote, payLab){
  return "<div><span>"+(T("subTotal")||"المجموع الفرعي")+"</span><b>"+money(b.subtotal)+"</b></div>"+
    "<div><span>"+(T("shipFee")||"رسوم التوصيل")+shipNote+"</span><b class=\"fee-line\">"+shipCell+"</b></div>"+
    "<div><span>"+(T("codFee")||"رسوم الدفع عند الاستلام")+codNote+"</span><b class=\"fee-line\">"+codCell+"</b></div>"+
    "<div class=\"grand\"><span>"+(T("grandTotal")||"الإجمالي")+"</span><b>"+money(b.grand)+"</b></div>"+
    "<div class=\"vat-line\"><span>"+(T("vatOf")||"منها ضريبة ٥٪")+"</span><b>"+money(vatAmt)+"</b></div>"+
    "<div class=\"pay-status\">"+payLab+" · "+(bank?(T("payPaid")||""):(T("payCod")||""))+" · "+(T("vatInc")||"")+"</div>";
}
function payHintBank(bn, bi){
  if(bn||bi){
    return (lang==="en"
      ? ("Bank transfer · "+(bn||"Bank")+" · "+(bi||"IBAN pending")+" · no COD fee · free delivery at 30+.")
      : ("تحويل بنكي · "+(bn||"البنك")+" · "+(bi||"الآيبان لاحقاً")+" · بدون رسوم استلام · توصيل مجاني من ٣٠."));
  }
  return (lang==="en"
    ? ("Bank transfer selected · account number not published yet — the store will send it on WhatsApp · no COD fee.")
    : ("اخترتِ التحويل · رقم الحساب غير منشور بعد — المتجر يرسله على واتساب · بدون رسوم استلام."));
}
function payHintCod(freeShip){
  if(freeShip){
    return lang==="en"
      ? "Cash on delivery: delivery free (30+) · COD fee 1.500 OMR still applies. Example: 30 + 1.5 = 31.5"
      : "دفع عند الاستلام: توصيل مجاني (٣٠+) · رسوم الاستلام ١.٥٠٠ ما زالت. مثال: ٣٠ + ١.٥ = ٣١.٥";
  }
  return lang==="en"
    ? "Cash on delivery: delivery 2 + COD fee 1.5. Free delivery auto at 30+. Example: 25+2+1.5=28.5"
    : "دفع عند الاستلام: توصيل ٢ + استلام ١.٥. التوصيل مجاني تلقائي من ٣٠. مثال: ٢٥+٢+١.٥=٢٨.٥";
}
function updatePaySum(){
  syncBankOption();
  const el=$("#paySum"); if(!el) return;
  const b=feeBreakdown();
  const bank=b.pay==="transfer";
  const labs=paySumLabels();
  const payLab=bank?(T("payPending")||""):(T("payStatusUnpaid")||"");
  const vatAmt=paySumVatAmt(b);
  const shipCell=feeCell(b.deliveryList, b.delivery, b.deliveryWaived, labs.freeLab);
  const codCell=feeCell(b.codList, b.codFee, b.codWaived, labs.zeroLab);
  const shipNote=b.deliveryWaived?(' <span class="fee-tag">'+labs.shipTag+'</span>'):"";
  const codNote=b.codWaived?(' <span class="fee-tag">'+labs.codTag+'</span>'):"";
  el.innerHTML=paySumHtml(b, bank, vatAmt, shipCell, codCell, shipNote, codNote, payLab);
  const hint=$("#payHint");
  if(hint){
    if(bank) hint.textContent=payHintBank(bankNameVal(), bankIbanVal());
    else hint.textContent=payHintCod(b.freeShip);
  }
}
function cartFindProduct(id){
  return products.find(function(x){ return Number(x.id)===id; });
}
function cartFindRow(id){
  return cart.find(function(x){ return Number(x.id)===id; });
}
function cartAddQty(id, qty, p){
  var n=Math.max(1, Math.min(20, parseInt(qty,10)||1));
  var have=(cartFindRow(id)||{}).qty||0;
  /* F-08: cap the row total at 20 at add time (was per-add only, so
     15 in cart + add 20 = 35, rejected only later at checkout). */
  var left=Math.max(0, 20-have);
  if(p.stock!=null) left=Math.min(left, Math.max(0, Number(p.stock)-have));
  if(left<=0) return 0;
  return Math.min(n, left);
}
function cartToastMsg(quiet, enMsg, arMsg){
  if(!quiet && typeof toast==="function") toast(lang==="en" ? enMsg : arMsg);
}
function cartRefreshAfterAdd(){
  try{ if(typeof refreshProductCartUI==="function") refreshProductCartUI();
       else if(typeof refreshSheetCartControls==="function") refreshSheetCartControls(); }catch(e){}
}
function addToCart(id, qty, quiet){
  id = Number(id);
  if(!id) return;
  const p=cartFindProduct(id);
  if(!p || p.hidden){
    cartToastMsg(quiet, "Product unavailable", "المنتج غير متاح");
    return;
  }
  if(p.stock!=null && Number(p.stock)<=0){
    cartToastMsg(quiet, "Out of stock", "نفد المخزون");
    return;
  }
  let n=cartAddQty(id, qty, p);
  const have=(cartFindRow(id)||{}).qty||0;
  if(n<=0){
    if(have>=20) cartToastMsg(quiet, cartQtyLimitMessage(), cartQtyLimitMessage());
    else cartToastMsg(quiet, "Out of stock", "نفد المخزون");
    return;
  }
  const row=cartFindRow(id);
  if(row) row.qty+=n; else cart.push({id:Number(p.id), brand:p.brand, price:p.price, sku:p.sku, qty:n});
  saveCart(); renderCart();
  if(n<Math.max(1, parseInt(qty,10)||1)) cartToastMsg(quiet, cartQtyLimitMessage(), cartQtyLimitMessage());
  else cartToastMsg(quiet, "Added to cart", "تمت الإضافة للسلة");
  cartRefreshAfterAdd();
}

function cartSyncPricesFromCatalog(){
  /* Keep displayed totals aligned with current catalog prices, not stale localStorage prices. */
  cart.forEach(function(item){
    var product = (typeof products !== "undefined" && products)
      ? products.find(function(p){ return Number(p.id) === Number(item.id); })
      : null;
    if(product && !product.hidden && Number(product.price) > 0){
      item.price = Number(product.price);
      item.brand = product.brand || item.brand || "";
      item.sku = product.sku || item.sku || "";
    }
  });
  try{ saveCart(); }catch(e){}
}
function cartBarShipNote(sub){
  var min=FREE_SHIP_MIN||30;
  var need=Math.max(0, min-sub);
  if(need>0){
    return lang==="en"
      ? ("Need "+money(need)+" more for free delivery · COD +1.5")
      : ("أضيفي "+money(need)+" للتوصيل المجاني · استلام +١.٥");
  }
  return lang==="en"
    ? ("Free delivery unlocked · COD still +1.5 if cash on delivery")
    : ("توصيل مجاني مفعّل · الاستلام +١.٥ إذا اخترتي الدفع عند الاستلام");
}
function cartPaintBadgeAndBar(n, sub){
  const badge=$("#cartBadge");
  if(n){ badge.hidden=false; badge.textContent=n; } else badge.hidden=true;
  try{ if(typeof naqaSyncDockCartBadge==="function") naqaSyncDockCartBadge(); }catch(e){}
  const bar=$("#cartBar");
  if(n){
    bar.hidden=false;
    bar.classList.remove("empty-bar");
    document.body.classList.add("has-cart-bar");
    $("#barTitle").textContent=T("barItems")(n);
    $("#barSub").textContent=money(sub)+" · "+cartBarShipNote(sub);
    $("#barGo").textContent=T("barCheckout");
  } else {
    bar.hidden=true;
    bar.classList.add("empty-bar");
    document.body.classList.remove("has-cart-bar");
  }
}
function cartShipLineHtml(b, grand, vatCart){
  return `<div class="cart-ship-note">${T("shipFee")||"التوصيل"}: <b>${b.delivery?money(b.delivery):(lang==="en"?"Free":"مجاني")}</b>`
    + ` · ${T("codFee")||"استلام"}: <b>${b.codFee?money(b.codFee):(lang==="en"?"—":"—")}</b>`
    + ` · ${T("grandTotal")||"الإجمالي"}: <b>${money(grand)}</b>`
    + `<div class="vat-line-soft">${T("vatOf")||"منها ضريبة ٥٪"}: ${money(vatCart)} · ${T("vatInc")||"شامل الضريبة"}</div></div>`;
}
function cartItemHtml(i){
  const p=products.find(x=>x.id===i.id)||i;
  return `<div class="cart-item">
      <div class="thumb">${visual(p,0)}</div>
      <div class="meta">
        <strong>${esc(pname(p))}</strong>
        <span>${money(p.price!=null?p.price:i.price)} · ${esc(p.brand||"")}</span><span class="vat-note">${T("vatInc")||"شامل الضريبة ٥٪"}</span>
        <div class="sku-line">${T("sku")}: ${esc(p.sku||"—")}</div>
        <button class="rm" data-rm="${i.id}" type="button">${T("del")}</button>
      </div>
      <div class="qty" role="group" aria-label="${T("qty")}">
        <button data-dec="${i.id}" type="button" aria-label="${lang==="en"?"Decrease":"تقليل"}">−</button>
        <b aria-live="polite">${i.qty}</b>
        <button data-inc="${i.id}" type="button" aria-label="${lang==="en"?"Increase":"زيادة"}">+</button>
      </div>
    </div>`;
}
function renderCart(){
  cartSyncPricesFromCatalog();
  const n=cart.reduce((s,i)=>s+(Number(i.qty)||0),0);
  const sub=cartSubtotal();
  const b=feeBreakdown(sub, getPayMethod?getPayMethod():"cod");
  const ship=b.shipping;
  const grand=b.grand;
  cartPaintBadgeAndBar(n, sub);
  if(!cart.length){
    $("#cartBody").innerHTML=`<div class="cart-empty">${T("emptyCart")}</div>`;
    $("#cartTotal").textContent=money(0);
    updatePaySum();
    return;
  }
  const vatCart=(typeof cartVatFromLines==="function")
    ? cartVatFromLines(cart.map(function(i){
        var p=(typeof products!=="undefined"?products.find(function(x){return x.id===i.id}):null)||i;
        return {price:p.price!=null?p.price:i.price, qty:i.qty, taxMode:p.taxMode, taxCustom:p.taxCustom};
      }))
    : (typeof vatOf==="function"?vatOf(grand):0);
  const shipLine = cartShipLineHtml(b, grand, vatCart);
  $("#cartBody").innerHTML=cart.map(cartItemHtml).join("")+shipLine;
  $("#cartTotal").textContent=money(grand);
  updatePaySum();
  try{ if(typeof refreshSheetCartControls==="function") refreshSheetCartControls(); }catch(e){}
}


/* P0 layer back (cart/checkout, lightbox, quiz): one history entry per
   open layer so browser Back closes the layer in-store (panels already
   push #brands/#sections).
   Explicit closes consume the entry via history.back() so a later Back
   takes the normal previous step instead of reopening the layer. The
   cart -> checkout transition replaces the entry instead of stacking. */
function naqaLayerPush(layer){
  try{
    if(layer==="checkout") window.__naqaCheckoutFromCart=(window.__naqaLayerEntry==="cart" || window.__naqaLayerReleasedEntry==="cart");
    else if(layer==="cart") window.__naqaCheckoutFromCart=false;
    if(window.__naqaLayerReleasedEntry){
      clearTimeout(window.__naqaLayerReleaseTimer);
      window.__naqaLayerReleasedEntry="";
      naqaNavR({naqaLayer:layer},"",location.href);
    } else if(window.__naqaLayerEntry===layer){
      return;
    } else if(window.__naqaLayerEntry){
      naqaNavR({naqaLayer:layer},"",location.href);
    } else {
      naqaNav({naqaLayer:layer},"",location.href);
    }
    if(history.state && history.state.naqaLayer===layer) window.__naqaLayerEntry=layer;
  }catch(e){}
}
function naqaLayerRelease(layer){
  try{
    if(window.__naqaLayerEntry!==layer) return;
    window.__naqaLayerEntry="";
    window.__naqaLayerReleasedEntry=layer;
    clearTimeout(window.__naqaLayerReleaseTimer);
    window.__naqaLayerReleaseTimer=setTimeout(function(){
      window.__naqaLayerReleasedEntry="";
      window.__naqaLayerConsumePending=true;
      try{ history.back(); }catch(e){ window.__naqaLayerConsumePending=false; }
    },0);
  }catch(e){}
}
function naqaLayerPopGuards(){
  if(window.__naqaLayerConsumePending){ window.__naqaLayerConsumePending=false; return "consume"; }
  if(window.__naqaLayerReleasedEntry){
    clearTimeout(window.__naqaLayerReleaseTimer);
    window.__naqaLayerReleasedEntry="";
    return "released";
  }
  if(history.state && history.state.naqaLayer && !window.__naqaLayerEntry) return "stale";
  if(!window.__naqaLayerEntry) return "none";
  return "";
}
function naqaLayerCloseOpen(){
  var lb=$("#lightbox"), qz=$("#quizModal"), co=$("#checkoutModal"), dr=$("#drawer");
  if(lb && lb.classList.contains("show")){ closeLightbox(); return true; }
  if(qz && qz.classList.contains("show")){ closeQuiz(); return true; }
  if(co && co.classList.contains("show")){
    /* Back from checkout returns to the cart layer it came from: reopen
       the drawer and bind a fresh cart entry (push, not replace — the
       entry Back just landed on may be the store base or a product
       entry, and relabeling it would lose that step). */
    var fromCart=window.__naqaCheckoutFromCart;
    closeCheckout();
    window.__naqaCheckoutFromCart=false;
    if(fromCart) openCart();
    return true;
  }
  if(dr && dr.classList.contains("show")){ closeCart(); return true; }
  return true;
}
function naqaLayerPopstate(){
  try{
    var g=naqaLayerPopGuards();
    if(g==="none") return false;
    if(g) return true;
    window.__naqaLayerEntry="";
    return naqaLayerCloseOpen();
  }catch(e){ return false; }
}

function openCart(){
  $("#overlay").classList.add("show");
  $("#drawer").classList.add("show");
  $("#drawer").removeAttribute("inert");
  document.body.classList.add("drawer-open");
  if(window.naqaScrollLock) naqaScrollLock.lock();
  try{ if(typeof naqaSetDockOn==="function") naqaSetDockOn("cart"); }catch(e){}
  naqaLayerPush("cart");
}
function closeCart(){
  $("#overlay").classList.remove("show");
  $("#drawer").classList.remove("show");
  $("#drawer").setAttribute("inert","");
  document.body.classList.remove("drawer-open");
  if(window.naqaScrollLock) naqaScrollLock.unlock();
  try{ if(typeof naqaSetDockOn==="function") naqaSetDockOn("home"); }catch(e){}
  naqaLayerRelease("cart");
}

function openCheckout(){
  if(typeof applyLang==="function") applyLang();
  else if(typeof fillAreas==="function") fillAreas();
  const done=$("#orderDone"); if(done){ done.hidden=true; done.innerHTML=""; }
  const invCard=document.querySelector("#checkoutModal .checkout-card");
  if(invCard) invCard.classList.remove("has-invoice");
  const sendBtn=$("#checkoutSend"); if(sendBtn) sendBtn.hidden=false;
  const cod=$("#payCod"); if(cod) cod.checked=true;
  updatePaySum();
  const m=$("#checkoutModal"); if(m) m.classList.add("show");
  if(window.naqaScrollLock) naqaScrollLock.lock();
  document.body.classList.add("modal-open");
  try{ if(typeof naqaSetDockOn==="function") naqaSetDockOn("cart"); }catch(e){}
  naqaLayerPush("checkout");
}
function closeCheckout(){
  const m=$("#checkoutModal"); if(m) m.classList.remove("show");
  document.body.classList.remove("modal-open");
  if(window.naqaScrollLock) naqaScrollLock.unlock();
  try{ if(typeof naqaSetDockOn==="function") naqaSetDockOn("home"); }catch(e){}
  naqaLayerRelease("checkout");
}
function orderSlipWhen(order, en){
  var when = "";
  try {
    when = new Date(order.at).toLocaleString(en?"en-GB":"ar-OM", {timeZone:"Asia/Muscat", day:"numeric", month:"short", year:"numeric"});
  } catch (e) {}
  return when;
}
function orderSlipItemRow(it, i, en){
  var name = en ? (it.nameEn||it.name||it.nameAr||"") : (it.nameAr||it.name||it.nameEn||"");
  var line = it.line!=null ? it.line : (Number(it.price)||0)*(Number(it.qty)||0);
  return '<div class="inv-row"><div class="inv-idx">'+(i+1)+'</div><div class="inv-name">'+esc(name)+'<span>× '+esc(it.qty)+'</span></div><div class="inv-amt">'+money(line)+'</div></div>';
}
function orderSlipSums(order, en){
  function tot(k, v){ return '<div class="inv-tot"><span>'+k+'</span><b>'+v+'</b></div>'; }
  var sums = tot(en?"Subtotal":"المجموع", money(order.subtotal));
  var del = Number(order.delivery)||0;
  sums += tot(en?"Delivery":"التوصيل", del>0 ? money(del) : (en?"Free":"مجاني"));
  if(Number(order.codFee)>0) sums += tot(en?"Cash on delivery":"رسوم الاستلام", money(order.codFee));
  return sums;
}
function orderSlipPayLabel(order, en){
  return order.payment==="transfer" ? (en?"Bank transfer":"تحويل بنكي") : (en?"Cash on delivery":"عند الاستلام");
}
function orderSlipHtml(order){
  if(!order) return "";
  var en = lang==="en";
  var when = orderSlipWhen(order, en);
  var pay = orderSlipPayLabel(order, en);
  var items = (order.items||[]).map(function(it, i){ return orderSlipItemRow(it, i, en); }).join("");
  var sums = orderSlipSums(order, en);
  return orderSlipArticle(order, en, when, pay, items, sums);
}
function orderSlipLabels(en){
  return {
    kind: en?"Invoice":"فاتورة",
    num: en?"Number":"الرقم",
    date: en?"Date":"التاريخ",
    to: en?"Billed to":"فاتورة إلى",
    item: en?"Item":"الصنف",
    amt: en?"Amount":"المبلغ",
    total: en?"Total":"الإجمالي",
    vat: en?"Includes 5% VAT · ":"شامل ضريبة ٥٪ · ",
    thanks: en?"Thank you for shopping at Naqa.":"شكراً لتسوقك من نقاء."
  };
}
function orderSlipArticle(order, en, when, pay, items, sums){
  var L = orderSlipLabels(en);
  return '<article class="inv">'
    +'<header class="inv-head"><div><p class="inv-mark">نقاء</p><p class="inv-sub">NAQA · OMAN</p></div><p class="inv-kind">'+L.kind+'</p></header>'
    +'<div class="inv-rule"></div>'
    +'<div class="inv-meta"><div><span>'+L.num+'</span><strong>'+esc(order.id)+'</strong></div><div><span>'+L.date+'</span><strong>'+esc(when)+'</strong></div></div>'
    +'<div class="inv-to"><span>'+L.to+'</span><strong>'+esc(order.name||"")+'</strong><p>'+esc(order.phone||"")+'</p><p>'+esc(order.area||"")+'</p>'
    +(order.note?'<p class="inv-note">'+esc(order.note)+'</p>':'')
    +'<em>'+esc(pay)+'</em></div>'
    +'<div class="inv-cols"><span>'+L.item+'</span><span>'+L.amt+'</span></div>'
    +items
    +'<div class="inv-sums">'+sums
    +'<div class="inv-grand"><span>'+L.total+'</span><b>'+money(order.total)+'</b></div>'
    +'<p class="inv-vat">'+L.vat+money(order.vat||0)+'</p></div>'
    +'<footer class="inv-foot">'+L.thanks+'</footer>'
    +'</article>';
}
function showInvoice(order){
  var done=$("#orderDone");
  if(!done || !order) return;
  done.hidden=false;
  done.innerHTML=orderSlipHtml(order);
  var card=document.querySelector("#checkoutModal .checkout-card");
  if(card) card.classList.add("has-invoice");
  var send=$("#checkoutSend");
  if(send) send.hidden=true;
  var cancel=$("#checkoutCancel");
  if(cancel) cancel.textContent = lang==="en" ? "Close" : "إغلاق";
}
function bindWhatsAppFallback(done, html, url, order, toastOnBlock){
  done.hidden=false;
  done.innerHTML=html;
  const fallback=done.querySelector("#orderWhatsAppFallback");
  if(fallback) fallback.addEventListener("click",function(event){
    event.preventDefault();
    const retry=window.open(url,"_blank");
    if(!retry){
      if(toastOnBlock && typeof toast==="function") toast(lang==="en"?"Allow pop-ups, then tap the WhatsApp link again":"اسمحي بالنوافذ المنبثقة ثم اضغطي رابط واتساب مرة أخرى");
      return;
    }
    window.__naqaPendingWhatsApp=null;
    cart=[];
    try{ saveCart(); }catch(e){}
    try{ renderCart(); }catch(e){}
    showInvoice(order);
  });
}
function resumePendingWhatsApp(){
  /* A blocked WhatsApp popup leaves one pending order; never create a second one. */
  if(!window.__naqaPendingWhatsApp) return false;
  const pending=window.__naqaPendingWhatsApp;
  const done=$("#orderDone");
  if(done && !done.querySelector("#orderWhatsAppFallback")){
    const html=(lang==="en"
      ? ("Order <b>"+pending.orderNo+"</b> is ready. <a href='"+esc(pending.url)+"' id='orderWhatsAppFallback' target='_blank' rel='noopener'>Tap here to open WhatsApp</a>. Your cart is still saved.")
      : ("الطلب <b>"+pending.orderNo+"</b> جاهز. <a href='"+esc(pending.url)+"' id='orderWhatsAppFallback' target='_blank' rel='noopener'>اضغطي هنا لفتح واتساب</a>. سلتك محفوظة."));
    bindWhatsAppFallback(done, html, pending.url, pending.order, false);
  }
  return true;
}
function checkoutFocusAlert(msg, el){
  alert(msg);
  if(el) el.focus();
  return null;
}
function checkoutField(id){
  const el=$("#"+id);
  return (el&&el.value||"").trim();
}
function checkoutPhoneOk(phone){
  return phone.replace(/\D/g,"").length>=8;
}
function checkoutRegionMissing(){
  return !$("#coRegion") || !$("#coRegion").value;
}
function readCheckoutCustomer(){
  const name=checkoutField("coName");
  const phone=checkoutField("coPhone");
  const gov=checkoutField("coGov");
  const note=checkoutField("coNote");
  if(!name) return checkoutFocusAlert(T("coNeedName"), $("#coName"));
  if(!checkoutPhoneOk(phone)) return checkoutFocusAlert(T("coNeedPhone"), $("#coPhone"));
  if(checkoutRegionMissing()) return checkoutFocusAlert(T("coNeedRegion")||T("coNeedGov"), $("#coRegion"));
  if(!gov) return checkoutFocusAlert(T("coNeedGov"), $("#coPlace"));
  const pay=getPayMethod();
  if(!pay){ alert(T("payNeed")||"اختاري طريقة الدفع"); return null; }
  return {name:name, phone:phone, gov:gov, note:note, pay:pay};
}
function checkoutQtyAlert(p, qty){
  alert(p.stock!=null && Number(p.stock)>=0 && qty>Number(p.stock)
    ? (lang==="en"?"Only "+Number(p.stock)+" left: "+pname(p):"المتاح فقط "+Number(p.stock)+": "+pname(p))
    : cartQtyLimitMessage());
}
function checkoutPricedLine(p, qty, unit){
  return {
    id:p.id, qty:qty, price:unit, brand:p.brand||"", sku:p.sku||"",
    name:pname(p), nameAr:p.nameAr||"", nameEn:p.nameEn||"",
    link:(typeof productLink==="function")?productLink(p.id):"",
    img:(p.imgs&&p.imgs[0])||"", line:unit*qty,
    was:(p.was!=null && Number(p.was)>unit)?Number(p.was):undefined,
    taxMode:p.taxMode||"vat5",
    taxCustom:p.taxMode==="custom"?Number(p.taxCustom):undefined
  };
}
function priceCheckoutLines(){
  /* Reprice from live catalog — never trust cart line prices (could be tampered via localStorage). */
  const priced=[];
  for(let k=0;k<cart.length;k++){
    const i=cart[k];
    const p=products.find(x=>x.id===i.id);
    if(!p || p.hidden){ alert(lang==="en"?"A product is unavailable. Refresh and try again.":"منتج غير متاح. حدّثي الصفحة وحاولي."); return null; }
    const qty=Number(i.qty);
    if(!cartQtyAllowed(p, qty)){ checkoutQtyAlert(p, qty); return null; }
    const unit=Number(p.price);
    if(!(unit>0)){ alert(lang==="en"?"Invalid price. Contact the store.":"سعر غير صالح. تواصلي مع المتجر."); return null; }
    priced.push(checkoutPricedLine(p, qty, unit));
  }
  if(!priced.length){ alert(T("alertEmpty")); return null; }
  return priced;
}
function checkoutBankBlock(pay, bankName, bankIban){
  let bankBlock="";
  if(pay==="transfer"){
    if(bankName || bankIban){
      bankBlock = lang==="en"
        ? ("\nBank: "+(bankName||"—")+"\nAccount / IBAN: "+(bankIban||"—"))
        : ("\nالبنك: "+(bankName||"—")+"\nالحساب / الآيبان: "+(bankIban||"—"));
    } else {
      bankBlock = lang==="en"
        ? ("\nBank details: not set yet — "+(typeof BANK_HINT_EN==="string"?BANK_HINT_EN:"ask the store for account number"))
        : ("\nالحساب البنكي: غير مضاف بعد — اسألي المتجر عن الرقم (أضيفيه في الإعدادات)");
    }
  }
  return bankBlock;
}
function checkoutOrderVat(priced, grand){
  return (typeof cartVatFromLines==="function"
    ? cartVatFromLines(priced.map(function(x){ return {price:x.price, qty:x.qty, taxMode:x.taxMode, taxCustom:x.taxCustom}; }))
    : (typeof vatOf==="function"?vatOf(grand):0));
}
function buildCheckoutOrder(f){
  const payLabel=f.pay==="transfer"
    ?(lang==="en"?"Bank account (manual) · awaiting proof of payment":"حساب بنكي يدوي · بانتظار إثبات الدفع")
    :(lang==="en"?"Cash on delivery (unpaid)":"دفع عند الاستلام (غير مدفوع)");
  return {
    id:f.orderNo, at:new Date().toISOString(), status:"new",
    name:f.name, phone:f.phone, area:f.gov, note:f.note,
    payment:f.pay, paymentLabel:payLabel, paid:false, paymentStatus:f.pay==="transfer"?"pending":"cod",
    subtotal:f.sub, delivery:f.delivery, codFee:f.codFee, shipping:f.ship, total:f.grand,
    vatRate:typeof vatRate==="function"?vatRate():0.05,
    vat:checkoutOrderVat(f.priced, f.grand),
    vatInclusive:true, currency:"OMR",
    items:f.priced, lang:lang,
    bankName:f.bankName||"", bankIban:f.bankIban||""
  };
}
function checkoutSaveLink(order, priced){
  /* Compact payload for order.html so the seller can save into their admin on their phone. */
  let saveLink="";
  try{
    const compact={
      id:order.id, at:order.at, n:order.name, p:order.phone, a:order.area, t:order.note,
      tot:order.total, pay:order.payment, del:order.delivery, cod:order.codFee, ship:order.shipping, sub:order.subtotal, vat:order.vat,
      its:priced.map(function(x){ return {i:x.id,q:x.qty,pr:x.price,s:x.sku,na:x.nameAr,ne:x.nameEn}; })
    };
    const raw=btoa(unescape(encodeURIComponent(JSON.stringify(compact))));
    var base=(typeof siteBasePath==="function")?siteBasePath():((location.pathname||"/").replace(/\/(admin|order)\.html$/i,"/").replace(/\/p\/[0-9]+\/?$/i,"/"));
    if(base.slice(-1)!=="/") base+="/";
    saveLink=location.origin+base+"order.html#"+raw;
  }catch(e){ saveLink=""; }
  return saveLink;
}
function persistCheckoutOrder(order, orderNo){
  const cap=(typeof ORDERS_CAP==="number" && ORDERS_CAP>0)?ORDERS_CAP:300;
  try{
    localStorage.setItem("naqa_last_order", orderNo);
    localStorage.setItem("naqa_last_order_full", JSON.stringify(order));
    var all=[];
    try{ all=JSON.parse(localStorage.getItem("naqa_orders")||"[]"); if(!Array.isArray(all)) all=[]; }catch(e){ all=[]; }
    all=all.filter(function(o){ return o && o.id!==orderNo; });
    all.unshift(order);
    localStorage.setItem("naqa_orders", JSON.stringify(all.slice(0,cap)));
  }catch(e){}
  if(typeof window.NAQA_ORDERS_HOOK==="function"){
    try{ window.NAQA_ORDERS_HOOK(order); }catch(e){}
  }
}
function checkoutDelLine(o){
  if(o.b.deliveryWaived) return lang==="en" ? "Delivery: free" : "التوصيل: مجاني";
  return lang==="en" ? ("Delivery: "+money(o.delivery)) : ("التوصيل: "+money(o.delivery));
}
function checkoutCodLine(o){
  if(o.pay==="transfer" || !(o.codFee>0)) return "";
  return lang==="en" ? ("\nCash on delivery: "+money(o.codFee)) : ("\nرسوم الاستلام: "+money(o.codFee));
}
function checkoutNoteLine(note){
  if(!note) return "";
  return lang==="en" ? ("\nNote: "+note) : ("\nملاحظة: "+note);
}
function checkoutPayShort(pay){
  if(pay==="transfer") return lang==="en" ? "Bank transfer — awaiting proof" : "تحويل بنكي — بانتظار الإثبات";
  return lang==="en" ? "Cash on delivery" : "عند الاستلام";
}
function checkoutSaveBlock(saveLink){
  if(!saveLink) return "";
  return lang==="en" ? ("\n\nOrder save link (for the store):\n"+saveLink) : ("\n\nرابط حفظ الطلب (للمتجر):\n"+saveLink);
}
function checkoutMsgBits(o){
  const lines=o.priced.map(function(x, n){
    return (n+1)+". "+x.name+"\n   × "+x.qty+"  ·  "+money(x.line);
  }).join("\n");
  const vatAmt = o.order.vat!=null?o.order.vat:(typeof vatOf==="function"?vatOf(o.grand):0);
  return {
    lines:lines, delLine:checkoutDelLine(o), codLine:checkoutCodLine(o), vatAmt:vatAmt,
    noteLine:checkoutNoteLine(o.note), payShort:checkoutPayShort(o.pay), saveBlock:checkoutSaveBlock(o.saveLink)
  };
}
function checkoutWaMessage(o){
  /* Names and totals only. SKUs and links make a WhatsApp preview banner and look like codes. */
  const b=checkoutMsgBits(o);
  /* Structured save link for the store (order.html#): the admin WhatsApp
     import decodes it into a full order with items and fees. It goes last so
     the human-readable order stays first. */
  const msg = lang==="en"
    ? ("Naqa — new order\n\nOrder "+o.orderNo+"\n\nName: "+o.name+"\nPhone: "+o.phone+"\nArea: "+o.gov+"\nPayment: "+b.payShort+o.bankBlock+b.noteLine+"\n\n"+b.lines+"\n\nSubtotal: "+money(o.sub)+"\n"+b.delLine+b.codLine+"\nTotal: "+money(o.grand)+"\nIncludes 5% VAT ("+money(b.vatAmt)+")"+(o.pay==="transfer"?"\nI will transfer and send proof.":"")+b.saveBlock)
    : ("نقاء — طلب جديد\n\nرقم الطلب: "+o.orderNo+"\n\nالاسم: "+o.name+"\nالجوال: "+o.phone+"\nالمنطقة: "+o.gov+"\nالدفع: "+b.payShort+o.bankBlock+b.noteLine+"\n\n"+b.lines+"\n\nالمجموع: "+money(o.sub)+"\n"+b.delLine+b.codLine+"\nالإجمالي: "+money(o.grand)+"\nشامل ضريبة ٥٪ ("+money(b.vatAmt)+")"+(o.pay==="transfer"?"\nسيتم التحويل وإرسال الإثبات.":"")+b.saveBlock);
  return msg;
}
function finishBlockedCheckout(done, waUrl, orderNo, grand, order){
  window.__naqaPendingWhatsApp={url:waUrl,orderNo:orderNo,grand:grand,order:order};
  if(done){
    const html=(lang==="en"
      ? ("Order <b>"+orderNo+"</b> is ready. WhatsApp was blocked by the browser. <a href='"+esc(waUrl)+"' id='orderWhatsAppFallback' target='_blank' rel='noopener'>Tap here to open WhatsApp</a>. Your cart is still saved.")
      : ("الطلب <b>"+orderNo+"</b> جاهز، لكن المتصفح منع فتح واتساب. <a href='"+esc(waUrl)+"' id='orderWhatsAppFallback' target='_blank' rel='noopener'>اضغطي هنا لفتح واتساب</a>. سلتك محفوظة."));
    bindWhatsAppFallback(done, html, waUrl, order, true);
  }
}
function clearCartAfterWhatsApp(){
  window.__naqaPendingWhatsApp=null;
  /* Clear cart only after WhatsApp actually opened. */
  cart=[];
  try{ saveCart(); }catch(e){}
  try{ renderCart(); }catch(e){}
}
function sendCheckout(){
  if(resumePendingWhatsApp()) return;
  const form=readCheckoutCustomer();
  if(!form) return;
  const priced=priceCheckoutLines();
  if(!priced) return;
  const sub=priced.reduce((s,x)=>s+x.line,0);
  const fees=feeBreakdown(sub, form.pay);
  const orderNo=(typeof makeOrderNo==="function")?makeOrderNo():("NQ-"+Date.now());
  const bankName=bankNameVal();
  const bankIban=bankIbanVal();
  const order=buildCheckoutOrder({
    name:form.name, phone:form.phone, gov:form.gov, note:form.note, pay:form.pay,
    priced:priced, sub:sub, delivery:fees.delivery, codFee:fees.codFee, ship:fees.shipping, grand:fees.grand,
    orderNo:orderNo, bankName:bankName, bankIban:bankIban
  });
  const saveLink=checkoutSaveLink(order, priced);
  persistCheckoutOrder(order, orderNo);
  const msg=checkoutWaMessage({
    priced:priced, b:fees, delivery:fees.delivery, pay:form.pay, codFee:fees.codFee, order:order,
    note:form.note, orderNo:orderNo, name:form.name, phone:form.phone, gov:form.gov,
    bankBlock:checkoutBankBlock(form.pay, bankName, bankIban),
    sub:sub, grand:fees.grand, saveLink:saveLink
  });
  const waUrl="https://wa.me/"+naqaWaNumber()+"?text="+encodeURIComponent(msg);
  const waWindow=window.open(waUrl, "_blank");
  const done=$("#orderDone");
  if(!waWindow){
    /* Do not empty the cart if Safari blocks the new tab. Keep one pending order
       and provide a user-initiated retry link instead of creating duplicates. */
    finishBlockedCheckout(done, waUrl, orderNo, fees.grand, order);
    return;
  }
  clearCartAfterWhatsApp();
  if(done){
    done.hidden=false;
    showInvoice(order);
  }
}
