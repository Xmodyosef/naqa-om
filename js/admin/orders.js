(function (w) {
  var A = w.NaqaAdmin;
  A.orderDatePreset = A.orderDatePreset || "all";
  A.applyOrderDatePreset = function (v) {
    A.orderDatePreset = v || "all";
    var today = A.dayKey(new Date());
    if (v === "all" || !v) {
      A.orderDateFrom = "";
      A.orderDateTo = "";
      return;
    }
    if (v === "today") {
      A.orderDateFrom = today;
      A.orderDateTo = today;
      return;
    }
    var days = Number(v) || 0;
    if (days > 0) {
      var d = new Date();
      d.setDate(d.getDate() - (days - 1));
      A.orderDateFrom = A.dayKey(d);
      A.orderDateTo = today;
    }
  };

  /* الطلبات الظاهرة حالياً (فلتر + بحث + تاريخ) — بدون شرط التحديد */
  A.getFilteredOrders = function () {
    var out = [];
    (A.orders || []).forEach(function (o) {
      if (!o || !o.id) return;
      if (A.ordersInRange && !A.ordersInRange(o.at)) return;
      if (!(A.orderFilter === "all" || A.normalizeStatus(o.status) === A.orderFilter)) return;
      var q = String(A.orderQuery || "").trim().toLowerCase();
      if (q) {
        var bits = [o.id, o.name, o.phone, o.city, o.area, o.address, o.note, o.payment];
        (o.items || []).forEach(function (it) { bits.push(it.name, it.nameAr, it.nameEn, it.sku); });
        var haystack = bits.join(" ").toLowerCase();
        var terms = q.split(/\s+/).filter(Boolean);
        if (!terms.every(function (term) { return haystack.indexOf(term) >= 0; })) return;
      }
      out.push(o);
    });
    out.sort(function (a, b) { return String(b.at || "").localeCompare(String(a.at || "")); });
    return out;
  };

  /* المحدد فقط — للطباعة والتصدير عند وجود تحديد */
  A.getSelectedOrders = function () {
    var sel = A.selectedOrderIds || {};
    var out = [];
    (A.orders || []).forEach(function (o) {
      if (o && o.id && sel[o.id]) out.push(o);
    });
    out.sort(function (a, b) { return String(b.at || "").localeCompare(String(a.at || "")); });
    return out;
  };

  /* للتوافق: إن وُجد تحديد → المحدد، وإلا الظاهر */
  A.getVisibleOrders = function () {
    var sel = A.getSelectedOrders();
    if (sel.length) return sel;
    return A.getFilteredOrders();
  };

  A.countSelectedOrders = function () {
    var n = 0;
    Object.keys(A.selectedOrderIds || {}).forEach(function (k) {
      if (A.selectedOrderIds[k]) n++;
    });
    return n;
  };

  function pdfLbl(key, en, ar) {
    return A.t(key) || (A.lang === "en" ? en : ar);
  }
  function pdfMoney(n) {
    try { return A.fmtMoney(n); } catch (e2) { return String(n == null ? "—" : n); }
  }
  function pdfWhenPrint() {
    try { return A.fmtDateTimeNum(new Date()); } catch (e) { return new Date().toISOString(); }
  }
  function pdfPrintedLabel() {
    return A.t("o_pdfPrinted") || (A.lang === "en" ? "Printed" : "تاريخ الطباعة");
  }
  function pdfPhoneLab() {
    return A.t("o_pdfPhone") || A.t("o_pdfContact") || (A.lang === "en" ? "Mobile number" : "رقم الجوال");
  }
  function pdfPayFromPaid(o) {
    try {
      if (A.paidLabel) {
        var pl = A.paidLabel(o);
        if (pl) return pl;
      }
    } catch (e0) {}
    return "";
  }
  function pdfPayTextResult(o) {
    try {
      if (!A.payText) return null;
      var tt = String(A.payText(o) || "");
      return tt.replace(/\s*[·•]\s*الرسوم\s*انحذفت?/gi, "").replace(/\s*[·•]\s*fees\s*removed/gi, "").trim() || tt;
    } catch (e1) {
      return null;
    }
  }
  function pdfPayRaw(o) {
    return String((o && (o.paymentStatus || o.payStatus || o.payment || o.pay)) || "").toLowerCase();
  }
  function pdfPayStatusWord(s) {
    if (s === "confirmed" || s.indexOf("confirm") >= 0) return A.t("payConfirmed") || "Confirmed";
    if (s === "pending" || s.indexOf("pending") >= 0) return A.t("payPending") || "Pending";
    if (s === "cod" || s.indexOf("cod") >= 0 || s.indexOf("استلام") >= 0) return A.t("payCod") || "COD";
    return "";
  }
  function pdfPayFallback(o) {
    return pdfPayStatusWord(pdfPayRaw(o)) || o.payment || "—";
  }
  function pdfPayLabel(o) {
    var paid = pdfPayFromPaid(o);
    if (paid) return paid;
    if (A.payText) {
      var pt = pdfPayTextResult(o);
      if (pt != null) return pt;
    }
    return pdfPayFallback(o);
  }
  function pdfCopySum(sums, o, key, dest) {
    if (o[key] != null && isFinite(Number(o[key]))) sums[dest] = Number(o[key]);
  }
  function pdfOrderSums(o) {
    var sums = A.orderTotals ? A.orderTotals(o) : {
      grand: o.total || 0, paid: o.subtotal || 0, del: o.delivery || 0,
      cod: o.codFee || 0, discount: 0, tax: o.vat || 0, beforeTax: 0
    };
    /* طلب بلا بنود فقط يأخذ أرقامه من الحقول المخزّنة؛ مع البنود تُحسب كلها منها */
    if (!(o.items && o.items.length)) {
      pdfCopySum(sums, o, "subtotal", "paid");
      pdfCopySum(sums, o, "delivery", "del");
      pdfCopySum(sums, o, "codFee", "cod");
      pdfCopySum(sums, o, "vat", "tax");
      pdfCopySum(sums, o, "total", "grand");
    }
    return sums;
  }
  function pdfItemName(it) {
    var name = A.lang === "en" ? (it.nameEn || it.name || it.nameAr) : (it.nameAr || it.name || it.nameEn);
    return name || "";
  }
  function pdfItemRow(it, i, money, omr) {
    var name = pdfItemName(it);
    var unit = it.price != null ? Number(it.price) : 0;
    var qty = it.qty != null ? Number(it.qty) : 1;
    var line = it.line != null ? Number(it.line) : (unit * qty);
    var itemLab = A.esc(pdfLbl("o_pdfItems", "Item", "الصنف"));
    var qtyLab = A.esc(pdfLbl("o_pdfQty", "Qty", "الكمية"));
    var priceLab = A.esc(pdfLbl("o_pdfPrice", "Price", "السعر"));
    var lineLab = A.esc(pdfLbl("o_pdfLine", "Total", "الإجمالي"));
    return "<tr>"
      + "<td class='c-n' data-label='#'>" + (i + 1) + "</td>"
      + "<td class='c-name' data-label='" + itemLab + "'>" + A.esc(name) + "</td>"
      + "<td class='c-sku' data-label='SKU'>" + A.esc(it.sku || "—") + "</td>"
      + "<td class='c-q' data-label='" + qtyLab + "'>" + A.esc(qty) + "</td>"
      + "<td class='c-p' data-label='" + priceLab + "'>" + A.esc(money(unit)) + " <span class='omr'>" + A.esc(omr) + "</span></td>"
      + "<td class='c-l' data-label='" + lineLab + "'>" + A.esc(money(line)) + " <span class='omr'>" + A.esc(omr) + "</span></td>"
      + "</tr>";
  }
  function pdfItemsTable(o, money, omr) {
    return "<div class='table-scroll'><table class='items'><thead><tr>"
      + "<th class='c-n'>#</th>"
      + "<th class='c-name'>" + A.esc(pdfLbl("o_pdfItems", "Item", "الصنف")) + "</th>"
      + "<th class='c-sku'>SKU</th>"
      + "<th class='c-q'>" + A.esc(pdfLbl("o_pdfQty", "Qty", "الكمية")) + "</th>"
      + "<th class='c-p'>" + A.esc(pdfLbl("o_pdfPrice", "Price", "السعر")) + "</th>"
      + "<th class='c-l'>" + A.esc(pdfLbl("o_pdfLine", "Total", "الإجمالي")) + "</th>"
      + "</tr></thead><tbody>"
      + o.items.map(function (it, i) { return pdfItemRow(it, i, money, omr); }).join("")
      + "</tbody></table></div>";
  }
  function pdfItemsHtml(o, money, omr) {
    if (Array.isArray(o.items) && o.items.length) return pdfItemsTable(o, money, omr);
    if (o.itemsText) return "<pre class='note'>" + A.esc(o.itemsText) + "</pre>";
    return "<p class='empty-items'>" + A.esc(A.lang === "en" ? "No line items" : "ما في أصناف مسجّلة") + "</p>";
  }
  function pdfSumRows(sums, money, omr) {
    var sumRows = "";
    /* الخصم داخل أسعار البنود أصلاً: نعرض الإجمالي قبل الخصم أولاً حتى يُجمع العمود صحيحاً */
    if (sums.discount > 0.0005) {
      sumRows += "<div class='sum-row'><span>" + A.esc(pdfLbl("o_pdfGross", "Items before discount", "قيمة المنتجات قبل الخصم")) + "</span><b>" + A.esc(money(sums.gross != null ? sums.gross : (sums.paid + sums.discount))) + " " + A.esc(omr) + "</b></div>";
      sumRows += "<div class='sum-row disc'><span>" + A.esc(A.t("o_disc") || "خصم") + "</span><b>−" + A.esc(money(sums.discount)) + " " + A.esc(omr) + "</b></div>";
    }
    sumRows += "<div class='sum-row'><span>" + A.esc(pdfLbl("o_sub", "Products", "قيمة المنتجات")) + "</span><b>" + A.esc(money(sums.paid)) + " " + A.esc(omr) + "</b></div>";
    if (sums.del > 0.0005) {
      sumRows += "<div class='sum-row'><span>" + A.esc(A.t("o_del") || "توصيل") + "</span><b>" + A.esc(money(sums.del)) + " " + A.esc(omr) + "</b></div>";
    }
    if (sums.cod > 0.0005) {
      sumRows += "<div class='sum-row'><span>" + A.esc(A.t("o_cod") || "رسوم الاستلام") + "</span><b>" + A.esc(money(sums.cod)) + " " + A.esc(omr) + "</b></div>";
    }
    sumRows += "<div class='sum-row grand'><span>" + A.esc(A.t("o_grand") || "المجموع") + "</span><b>" + A.esc(money(sums.grand)) + " " + A.esc(omr) + "</b></div>";
    /* الضريبة مشمولة في الأسعار: سطر معلومات بعد الإجمالي، لا بند يُجمع */
    if (sums.tax > 0.0005) {
      sumRows += "<div class='sum-row'><span>" + A.esc(((A.t("vatOf") || "") + " " + (A.t("o_pdfVat") || "الضريبة")).trim()) + "</span><b>" + A.esc(money(sums.tax)) + " " + A.esc(omr) + "</b></div>";
    }
    return sumRows;
  }
  function pdfPageLab(idx, totalN) {
    return pdfLbl("o_pdfPageOf", "Order {n} of {t}", "طلب {n} من {t}")
      .split("{n}").join(String(idx + 1))
      .split("{t}").join(String(totalN));
  }
  function pdfDocHead(brand, printed, whenPrint, pageLab) {
    return "<header class='doc-head'>"
      + "<div class='brand'>"
      + "<div class='brand-name'>نقاء · Naqa</div>"
      + "<div class='brand-sub'>" + A.esc(brand) + "</div>"
      + "</div>"
      + "<div class='doc-meta'>"
      + "<div>" + A.esc(printed) + ": " + A.esc(whenPrint) + "</div>"
      + "<div>" + A.esc(pageLab) + "</div>"
      + "</div>"
      + "</header>";
  }
  function pdfOrderTitle(o, st, when, payTxt, paidBadge) {
    return "<div class='order-title'>"
      + "<div class='order-title-top'>"
      + "<div class='oid'><span>" + A.esc(A.lang === "en" ? "Order No." : "رقم الطلب") + "</span><b>" + A.esc(o.id) + "</b></div>"
      + "<div class='order-title-badges'>"
      + "<span class='st'>" + A.esc(A.statusLabel(st)) + "</span>"
      + (payTxt ? ("<span class='st pay " + (paidBadge ? "ok" : "no") + "'>" + A.esc(payTxt) + "</span>") : "")
      + "</div>"
      + "</div>"
      + (when ? ("<div class='when'>" + A.esc(when) + "</div>") : "")
      + "</div>";
  }
  function pdfGrid(o, phoneLab, payTxt, payLabel, st) {
    var addr = o.address || o.addr;
    return "<div class='grid'>"
      + "<div class='cell'><div class='k'>" + A.esc(pdfLbl("o_pdfCustomer", "Customer", "العميلة")) + "</div><div class='v'>" + A.esc(o.name || "—") + "</div></div>"
      + "<div class='cell'><div class='k'>" + A.esc(phoneLab) + "</div><div class='v dir-ltr'>" + A.esc(o.phone || "—") + "</div></div>"
      + "<div class='cell'><div class='k'>" + A.esc(pdfLbl("o_pdfArea", "Area", "المنطقة")) + "</div><div class='v'>" + A.esc(o.area || "—") + "</div></div>"
      + "<div class='cell'><div class='k'>" + A.esc(pdfLbl("o_pdfCity", "City", "المدينة")) + "</div><div class='v'>" + A.esc(o.city || "—") + "</div></div>"
      + (addr ? ("<div class='cell span2'><div class='k'>" + A.esc(pdfLbl("o_pdfAddress", "Address", "العنوان")) + "</div><div class='v'>" + A.esc(addr) + "</div></div>") : "")
      + "<div class='cell'><div class='k'>" + A.esc(pdfLbl("payLine", "Payment", "الدفع")) + "</div><div class='v'>" + A.esc(payTxt || payLabel(o)) + "</div></div>"
      + "<div class='cell'><div class='k'>" + A.esc(pdfLbl("o_pdfStatus", "Status", "الحالة")) + "</div><div class='v'>" + A.esc(A.statusLabel(st)) + "</div></div>"
      + "</div>";
  }
  function pdfOrderPage(o, idx, ctx) {
    var st = A.normalizeStatus(o.status);
    var when = "";
    try { when = o.at ? A.fmtDateTimeNum(o.at) : ""; } catch (e2) { when = o.at || ""; }
    var sums = pdfOrderSums(o);
    var itemsHtml = pdfItemsHtml(o, ctx.money, ctx.omr);
    var sumRows = pdfSumRows(sums, ctx.money, ctx.omr);
    var pageLab = pdfPageLab(idx, ctx.totalN);
    var paidBadge = A.isOrderPaid && A.isOrderPaid(o);
    var payTxt = A.paidLabel ? A.paidLabel(o) : ctx.payLabel(o);
    var note = o.note ? ("<div class='note-line'><span class='k'>" + A.esc(A.t("note") || "ملاحظة") + ":</span> " + A.esc(o.note) + "</div>") : "";
    return "<section class='page'>"
      + pdfDocHead(ctx.brand, ctx.printed, ctx.whenPrint, pageLab)
      + pdfOrderTitle(o, st, when, payTxt, paidBadge)
      + "<div class='body-block'>"
      + pdfGrid(o, ctx.phoneLab, payTxt, ctx.payLabel, st)
      + note
      + itemsHtml
      + "<div class='summary'>" + sumRows + "</div>"
      + "</div>"
      + "<footer class='foot'>" + A.esc(pdfLbl("o_pdfThanks", "Thank you for your order · Naqa", "نشكركِ من أعماق القلب على طلبكِ · نقاء")) + "</footer>"
      + "</section>";
  }
  function pdfInvoiceCss() {
    return "@page{size:A4 portrait;margin:12mm}"
      + "*,*::before,*::after{box-sizing:border-box}"
      + "html,body{margin:0;padding:0}"
      + "body{font-family:'Noto Naskh Arabic','Noto Kufi Arabic',Tahoma,'Segoe UI',Arial,sans-serif;"
      + "color:#1a1412;font-size:13px;line-height:1.55;-webkit-text-size-adjust:100%;"
      + "-webkit-print-color-adjust:exact;print-color-adjust:exact}"
      + ".toolbar{position:sticky;top:0;z-index:50;display:flex;gap:8px;flex-wrap:wrap;justify-content:center;"
      + "align-items:center;padding:10px 12px;padding-top:max(10px,env(safe-area-inset-top));"
      + "background:#1a1412;color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.18)}"
      + ".toolbar button{border:0;border-radius:999px;padding:11px 18px;font:700 14px inherit;"
      + "cursor:pointer;min-height:44px}"
      + ".toolbar .print{background:#8d3048;color:#fff}"
      + ".toolbar .close{background:#fff;color:#1a1412}"
      + ".wrap{padding:12px 10px 32px}"
      + ".page{width:100%;max-width:190mm;margin:0 auto;background:#fff;box-sizing:border-box;page-break-after:always}"
      + ".page:last-child{page-break-after:auto}"
      + ".doc-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;"
      + "border-bottom:2.5px solid #8d3048;padding:0 0 12px;margin:0 0 14px}"
      + ".brand{min-width:0;flex:1 1 auto}"
      + ".brand-name{font-size:clamp(17px,4.5vw,22px);font-weight:800;color:#8d3048;line-height:1.2}"
      + ".brand-sub{font-size:11px;color:#5c534e;margin-top:4px}"
      + ".doc-meta{flex:0 1 auto;font-size:11px;color:#5c534e;line-height:1.5;max-width:48%}"
      + "[dir=rtl] .doc-meta{text-align:left}"
      + "[dir=ltr] .doc-meta{text-align:right}"
      + ".order-title{display:flex;flex-direction:column;gap:10px;margin:0 0 14px;"
      + "padding:12px 14px;background:#fdf8f6;border:1px solid #efe4df;border-radius:12px}"
      + ".order-title-top{display:flex;flex-wrap:wrap;align-items:flex-start;justify-content:space-between;gap:8px 12px}"
      + ".oid span{display:block;font-size:10px;color:#8a7f78;font-weight:700;margin-bottom:2px}"
      + ".oid b{display:block;font-size:clamp(15px,4vw,18px);font-weight:800;color:#1a1412;"
      + "direction:ltr;unicode-bidi:isolate}"
      + ".order-title-badges{display:flex;flex-wrap:wrap;align-items:center;gap:8px}"
      + ".st{display:inline-block;background:#8d3048;color:#fff;border-radius:999px;"
      + "padding:6px 14px;font-size:12px;font-weight:800;line-height:1.2;white-space:nowrap}"
      + ".st.pay.ok{background:#1d7a3a}"
      + ".st.pay.no{background:#a33b52}"
      + ".when{font-size:12px;color:#5c534e;font-variant-numeric:tabular-nums}"
      + ".grid{display:grid;grid-template-columns:1fr 1fr;gap:12px 14px;margin:0 0 14px}"
      + ".cell.span2{grid-column:1 / -1}"
      + ".cell .k{font-size:10px;color:#8a7f78;font-weight:700;margin-bottom:3px}"
      + ".cell .v{font-size:13px;font-weight:700;word-break:break-word;overflow-wrap:break-word}"
      + ".dir-ltr{direction:ltr;unicode-bidi:isolate;text-align:start;overflow-wrap:anywhere;word-break:break-word}"
      + ".note-line{font-size:12px;background:#faf6f4;border-radius:8px;padding:10px 14px;margin:0 0 12px;border:1px solid #efe4df}"
      + ".note-line .k{font-weight:800;color:#8d3048}"
      + "table.items{width:100%;border-collapse:collapse;margin:0;font-size:12px;table-layout:fixed}"
      + "table.items th{background:#8d3048;color:#fff;font-weight:800;padding:9px 6px;text-align:start;white-space:nowrap;vertical-align:middle}"
      + "table.items td{padding:9px 6px;border-bottom:1px solid #e8ddd8;vertical-align:top}"
      + "table.items thead{display:table-header-group}"
      + "table.items tr{break-inside:avoid;page-break-inside:avoid}"
      + ".summary,.cell,.doc-head,.note-line,.order-title,.foot{break-inside:avoid;page-break-inside:avoid}"
      + "table.items tbody tr:nth-child(even) td{background:#fdf8f6}"
      + ".c-n{width:7%;max-width:2.2rem;text-align:center!important;color:#8a7f78}"
      + ".c-name{width:36%;min-width:9rem;word-break:normal;overflow-wrap:break-word;line-height:1.5;white-space:normal;hyphens:none;-webkit-hyphens:none}"
      + ".c-sku{width:16%;font-size:10px;color:#6b625c;word-break:break-all;direction:ltr;unicode-bidi:isolate}"
      + ".c-q{width:11%;text-align:end!important;font-variant-numeric:tabular-nums;white-space:nowrap}"
      + ".c-p,.c-l{width:15%;text-align:end!important;font-variant-numeric:tabular-nums;white-space:nowrap}"
      + ".omr{font-size:10px;opacity:.9}"
      + ".summary{margin:16px 0 0;padding:12px 14px;background:#fdf8f6;border:1.5px solid #e2d4cf;"
      + "border-radius:10px;max-width:340px;width:100%;margin-inline-start:auto}"
      + ".sum-row{display:flex;justify-content:space-between;align-items:baseline;gap:12px;font-size:12px;padding:5px 0}"
      + ".sum-row.disc b{color:#8d3048}"
      + ".sum-row.grand{margin-top:6px;padding-top:10px;border-top:2px solid #8d3048;font-size:15px;font-weight:800;color:#8d3048}"
      + ".foot{margin-top:24px;padding:14px 10px 6px;border-top:1px solid #e2d4cf;text-align:center;"
      + "font-size:12px;line-height:1.7;color:#5c3a40;font-weight:600}"
      + "pre.note{white-space:pre-wrap;font-size:11px;background:#faf6f4;padding:12px;border-radius:8px}"
      + ".empty-items{color:#8a7f78;font-size:11px;text-align:center;padding:12px}"
      + "@media screen and (max-width:560px){"
      + "  .grid{grid-template-columns:1fr}"
      + "  .doc-head{flex-direction:column}"
      + "  .doc-meta{max-width:100%;text-align:start!important}"
      + "  .table-scroll{overflow:visible;margin:0;padding:0}"
      + "  table.items{min-width:0;table-layout:auto}"
      + "  table.items thead{display:none}"
      + "  table.items tbody tr{display:block;border:1px solid #e8ddd8;border-radius:10px;padding:6px 12px;margin:0 0 10px;background:#fff}"
      + "  table.items tbody td{display:flex;justify-content:space-between;align-items:baseline;gap:14px;width:auto!important;max-width:none!important;min-width:0!important;border-bottom:1px dashed #efe4df;padding:7px 0;text-align:end!important}"
      + "  table.items tbody td:last-child{border-bottom:0}"
      + "  table.items tbody td::before{content:attr(data-label);font-size:11px;font-weight:800;color:#8a7f78;text-align:start;flex:0 0 auto}"
      + "  table.items tbody tr:nth-child(even) td{background:transparent}"
      + "  .summary{max-width:none}"
      + "  .wrap{padding:8px 8px 36px}"
      + "}"
      + "@media print{"
      + "  .toolbar{display:none!important}"
      + "  .wrap{padding:0!important}"
      + "  body{background:#fff!important}"
      + "  .page{max-width:none;width:100%;box-shadow:none!important;margin:0;padding:0!important;border-radius:0!important}"
      + "  .table-scroll{overflow:visible}"
      + "  table.items{min-width:0;table-layout:fixed}"
      + "}"
      + "@media screen{"
      + "  body{background:#ebe4e0}"
      + "  .page{padding:16px 14px 18px;border-radius:12px;box-shadow:0 2px 14px rgba(0,0,0,.08);margin:0 auto 14px}"
      + "}";
  }
  function pdfDocTitle(list, brand) {
    if (list.length > 1) {
      var first = list[0] && list[0].id ? " · " + String(list[0].id) : "";
      var last = list[list.length - 1] && list[list.length - 1].id ? " … " + String(list[list.length - 1].id) : "";
      return brand + " — " + (A.lang === "en" ? "Invoices" : "فواتير") + " (" + list.length + ")" + first + last;
    }
    return brand + " — " + (list[0] && list[0].id ? String(list[0].id) : "invoice");
  }
  function pdfToolbar() {
    return "<div class='toolbar'>"
      + "<button type='button' class='print' onclick='if(document.fonts&&document.fonts.ready){document.fonts.ready.then(function(){window.print()})}else{window.print()}'>"
      + (A.lang === "en" ? "Print / Save as PDF" : "طباعة / حفظ PDF")
      + "</button>"
      + "<button type='button' class='close' onclick='window.close()'>"
      + (A.lang === "en" ? "Close" : "إغلاق")
      + "</button></div>";
  }
  function pdfShell(lang, dir, docTitle, css, toolbar, pages) {
    return "<!doctype html><html lang='" + lang + "' dir='" + dir + "'><head><meta charset='utf-8'>"
      + "<meta name='viewport' content='width=device-width,initial-scale=1,viewport-fit=cover'>"
      + "<title>" + A.esc(docTitle) + "</title>"
      + "<link rel='preconnect' href='https://fonts.googleapis.com'>"
      + "<link rel='preconnect' href='https://fonts.gstatic.com' crossorigin>"
      + "<link href='https://fonts.googleapis.com/css2?family=Noto+Naskh+Arabic:wght@400;600;700&family=Noto+Sans+Arabic:wght@400;600;700&display=swap' rel='stylesheet'>"
      + "<style>" + css + "</style></head><body>"
      + toolbar
      + "<div class='wrap'>" + pages + "</div>"
      + "</body></html>";
  }
  function pdfWriteWin(w, html) {
    w.document.open();
    w.document.write(html);
    w.document.close();
    try { w.focus(); } catch (eF) {}
    try {
      if (w.document.fonts && w.document.fonts.ready) {
        w.document.fonts.ready.then(function () { try { w.focus(); } catch (eF2) {} });
      }
    } catch (eF3) {}
  }
  function pdfDeliver(viewWin, html) {
    if (viewWin && !viewWin.closed) {
      try {
        pdfWriteWin(viewWin, html);
        A.setMsg("orderStatus", A.t("o_pdfReady") || "PDF");
        try { if (A.toast) A.toast(A.lang === "en" ? "Invoice opened" : "انفتحت الفاتورة", "ok"); } catch (eT) {}
        return;
      } catch (eWrite) {}
    }
    try {
      var w2 = window.open("", "_blank");
      if (w2) {
        pdfWriteWin(w2, html);
        A.setMsg("orderStatus", A.t("o_pdfReady") || "PDF");
        return;
      }
    } catch (e2) {}
    A.setMsg("orderStatus", A.lang === "en"
      ? "Allow pop-ups to open the invoice"
      : "اسمحي بالنوافذ المنبثقة لفتح الفاتورة");
  }
  A.printOrdersPdf = function () {
    var list = A.getSelectedOrders ? A.getSelectedOrders() : [];
    if (!list.length && A.getFilteredOrders) list = A.getFilteredOrders();
    if (!list.length) {
      A.setMsg("orderStatus", A.t("o_printNeedSel") || A.t("o_printEmpty") || "");
      return;
    }
    var viewWin = null;
    try { viewWin = window.open("about:blank", "_blank"); } catch (eW) { viewWin = null; }
    var dir = A.lang === "en" ? "ltr" : "rtl";
    var lang = A.lang === "en" ? "en" : "ar";
    var brand = A.t("o_pdfHead") || "Naqa";
    var printed = pdfPrintedLabel();
    var whenPrint = pdfWhenPrint();
    var omr = A.t("omr") || "ر.ع";
    var phoneLab = pdfPhoneLab();
    var ctx = {
      money: pdfMoney, payLabel: pdfPayLabel, omr: omr, brand: brand,
      printed: printed, whenPrint: whenPrint, phoneLab: phoneLab, totalN: list.length
    };
    var pages = list.map(function (o, idx) { return pdfOrderPage(o, idx, ctx); }).join("");
    var html = pdfShell(lang, dir, pdfDocTitle(list, brand), pdfInvoiceCss(), pdfToolbar(), pages);
    pdfDeliver(viewWin, html);
  };

  A.paintStatusBar = function () {
        if (A.updateOrdersBadge) A.updateOrdersBadge();
  };
  A.syncOrdersTab = function () {
    var btn = document.querySelector('#tabs button[data-tab="orders"]');
    if (!btn || !A.t) return;
    var n = (A.orders && A.orders.length) || 0;
    var label = A.t("tab_orders");
    btn.textContent = n ? (label + " (" + n + ")") : label;
  };

  A.selectedOrderIds = A.selectedOrderIds || {};
  function exportOrderSkip(o, hasSel, sel) {
    if (!o || !o.id) return true;
    if (hasSel) return !sel[o.id];
    if (A.ordersInRange && !A.ordersInRange(o.at)) return true;
    if (!(A.orderFilter === "all" || A.normalizeStatus(o.status) === A.orderFilter)) return true;
    var q = String(A.orderQuery || "").trim().toLowerCase();
    if (q) {
      var bits = [o.id, o.name, o.phone, o.city, o.area, o.address, o.note];
      (o.items || []).forEach(function (it) { bits.push(it.name, it.nameAr, it.sku); });
      if (bits.join(" ").toLowerCase().indexOf(q) < 0) return true;
    }
    return false;
  }
  function exportItemPiece(it, ar) {
    var n = ar ? (it.nameAr || it.name || it.nameEn) : (it.nameEn || it.name || it.nameAr);
    var qty = it.qty != null ? it.qty : 1;
    var sku = it.sku ? String(it.sku) : "";
    var piece = String(n || "").replace(/[\r\n|;,]+/g, " ").replace(/\s+/g, " ").trim();
    if (sku) piece += " [" + sku.replace(/[\r\n|;,]+/g, " ") + "]";
    piece += " ×" + qty;
    return piece;
  }
  function exportItemsText(o, ar) {
    if (Array.isArray(o.items) && o.items.length) {
      return o.items.map(function (it) { return exportItemPiece(it, ar); }).join(" · ");
    }
    return String(o.itemsText || "").replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
  }
  function exportWhen(o) {
    try { return o.at ? A.fmtDateTimeNum(o.at) : (o.at || ""); } catch (e) { return o.at || ""; }
  }
  function exportTotal(o) {
    if (o.total != null && o.total !== "") {
      var nTot = Number(o.total);
      return isFinite(nTot) ? nTot : String(o.total);
    }
    return "";
  }
  function exportPay(o) {
    return String(A.paidLabel ? A.paidLabel(o) : (A.payText ? A.payText(o) : ""));
  }
  function exportOrderRow(o, ar, hasSel, sel) {
    if (exportOrderSkip(o, hasSel, sel)) return null;
    var st = A.normalizeStatus(o.status);
    var stLabel = A.statusLabel ? A.statusLabel(st) : st;
    return [
      String(o.id || ""),
      String(exportWhen(o) || ""),
      String(stLabel || st || ""),
      String(o.name || ""),
      String(o.phone || ""),
      String(o.area || ""),
      exportTotal(o),
      exportPay(o),
      String(exportItemsText(o, ar) || "")
    ];
  }
  function exportOrdersFile(rows, fmt, ar) {
    if (fmt === "csv") {
      if (A.downloadCsv) A.downloadCsv("naqa-orders.csv", rows);
      return;
    }
    if (A.downloadXlsx) {
      A.downloadXlsx("naqa-orders.xlsx", rows, ar ? "الطلبات" : "Orders");
      return;
    }
    if (A.downloadCsv) A.downloadCsv("naqa-orders.csv", rows);
  }

  A.exportOrdersCsv = function (opts) {
    opts = opts || {};
    var ar = A.lang !== "en";
    var headers = ar
      ? ["رقم الطلب", "التاريخ", "الحالة", "الاسم", "الجوال", "المنطقة", "الإجمالي", "الدفع", "المنتجات"]
      : ["Order ID", "Date", "Status", "Name", "Phone", "Area", "Total", "Payment", "Items"];
    var rows = [headers];
    var sel = A.selectedOrderIds || {};
    var hasSel = Object.keys(sel).some(function (k) { return !!sel[k]; });
    var count = 0;
    (A.orders || []).forEach(function (o) {
      var row = exportOrderRow(o, ar, hasSel, sel);
      if (!row) return;
      rows.push(row);
      count++;
    });
    if (count === 0) {
      A.setMsg("orderStatus", A.t("exportNone") || "");
      return;
    }
    /* تنزيل واحد بالصيغة التي يختارها المستخدم */
    var fmt = (opts && opts.format) || "xlsx";
    exportOrdersFile(rows, fmt, ar);
    A.setMsg("orderStatus", hasSel ? (A.t("exportOkSel") || A.t("exportOk")) : A.t("exportOk"));
  };

  function impHeaderIdx(header) {
    return function () {
      for (var i = 0; i < arguments.length; i++) {
        var ix = header.indexOf(String(arguments[i]).toLowerCase());
        if (ix >= 0) return ix;
      }
      return -1;
    };
  }

  function impStatusMap() {
    var stMap = { done: "ship" };
    (A.STATUS_ORDER || []).forEach(function (k) {
      stMap[k] = k;
      var arL = A.I18N && A.I18N.ar && A.I18N.ar["st_" + k];
      var enL = A.I18N && A.I18N.en && A.I18N.en["st_" + k];
      if (arL) stMap[arL] = k;
      if (enL) stMap[String(enL).toLowerCase()] = k;
      if (A.STATUS && A.STATUS[k]) stMap[A.STATUS[k]] = k;
    });
    return stMap;
  }

  function impColMap(header) {
    var idx = impHeaderIdx(header);
    return {
      idI: idx("id", "order id", "رقم الطلب"),
      atI: idx("at", "date", "التاريخ"),
      stI: idx("status", "الحالة"),
      nameI: idx("name", "الاسم"),
      phoneI: idx("phone", "الجوال", "رقم الجوال"),
      areaI: idx("area", "المنطقة"),
      totalI: idx("total", "الإجمالي")
    };
  }

  function impBuildPlan(table, idI) {
    var plan = [];
    for (var r = 1; r < table.length; r++) {
      var row = table[r] || [];
      var id = String(row[idI] || "").trim();
      if (!id) continue;
      plan.push({ id: id, row: row });
    }
    return plan;
  }

  function impApplyField(cur, row, ix, key) {
    if (ix >= 0) cur[key] = row[ix] || cur[key] || "";
  }

  function impApplyStatus(cur, row, stI, stMap, isNew) {
    if (stI < 0 || !row[stI]) return;
    var mapped = stMap[String(row[stI]).trim()] || stMap[String(row[stI]).trim().toLowerCase()];
    if (mapped) cur.status = mapped;
    else if (isNew) cur.status = "new";
  }

  function impApplyRow(pl, cols, stMap, by) {
    var row = pl.row;
    var isNew = !by[pl.id];
    var cur = by[pl.id] || { id: pl.id };
    if (cols.atI >= 0 && row[cols.atI]) cur.at = row[cols.atI];
    impApplyStatus(cur, row, cols.stI, stMap, isNew);
    impApplyField(cur, row, cols.nameI, "name");
    impApplyField(cur, row, cols.phoneI, "phone");
    impApplyField(cur, row, cols.areaI, "area");
    if (cols.totalI >= 0 && row[cols.totalI] !== "" && row[cols.totalI] != null) cur.total = Number(row[cols.totalI]);
    by[pl.id] = cur;
  }

  function impConfirmPlan(plan) {
    var ask = (A.t("impConfirm") || (A.lang === "en" ? "Apply {n} row(s)? A backup file downloads first." : "تطبيق {n} صف؟ تُنزَّل نسخة احتياطية أولاً."))
      .split("{n}").join(String(plan.length));
    if (!confirm(ask)) {
      A.setMsg("orderStatus", A.t("impCancelled") || (A.lang === "en" ? "Import cancelled" : "أُلغي الاستيراد"));
      return false;
    }
    if (A.downloadJson) {
      var ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
      A.downloadJson("naqa-orders-backup-" + ts + ".json", { orders: A.orders || [] });
    }
    return true;
  }

  function impRunTable(table) {
    if (!table || !table.length) {
      A.setMsg("orderStatus", A.t("importFail"));
      return;
    }
    var header = (table[0] || []).map(function (h) { return String(h || "").toLowerCase().trim(); });
    /* عناوين موحّدة: يقبل ملف التصدير نفسه (عربي/إنجليزي) والأسماء الآلية */
    var cols = impColMap(header);
    if (cols.idI < 0) {
      A.setMsg("orderStatus", A.t("importFail"));
      return;
    }
    /* تسميات الحالة المصدّرة تعود إلى مفاتيحها */
    var stMap = impStatusMap();
    var plan = impBuildPlan(table, cols.idI);
    if (!plan.length) {
      A.setMsg("orderStatus", A.t("importFail"));
      return;
    }
    if (!impConfirmPlan(plan)) return;
    var by = {};
    (A.orders || []).forEach(function (o) { if (o && o.id) by[o.id] = o; });
    plan.forEach(function (pl) { impApplyRow(pl, cols, stMap, by); });
    A.orders = Object.keys(by).map(function (k) { return by[k]; });
    if (A.saveOrders) A.saveOrders();
    A.setMsg("orderStatus", A.t("importOk"));
    A.paintOrders();
  }

  A.importOrdersCsv = function (file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var text = String(reader.result || "");
        var table = A.parseCsv ? A.parseCsv(text) : null;
        impRunTable(table);
      } catch (e) {
        A.setMsg("orderStatus", A.t("importFail"));
      }
    };
    reader.readAsText(file);
  };

  function taxQty(it) {
    return Math.max(1, Number(it && it.qty) || 1);
  }

  function taxUnit(it, qty) {
    var unit = Number(it && it.price);
    if (!isFinite(unit)) {
      var line0 = Number(it && it.line);
      unit = isFinite(line0) ? line0 / qty : 0;
    }
    return unit;
  }

  function taxProductMatch(it, p) {
    return (it.id != null && String(p.id) === String(it.id)) || (it.sku && p.sku && String(p.sku) === String(it.sku));
  }

  function taxFindProduct(it) {
    if (!(A.products && it && (it.id != null || it.sku))) return null;
    return A.products.find(function (p) {
      return taxProductMatch(it, p);
    }) || null;
  }

  function taxMerged(prod) {
    return prod && A.merged ? A.merged(prod) : (prod || {});
  }

  function taxWas(it, merged) {
    return Number(it && it.was != null ? it.was : merged.was);
  }

  function taxMode(it, merged) {
    return (it && it.taxMode) || merged.taxMode || "vat5";
  }

  function taxCustom(it, merged) {
    return it && it.taxCustom != null ? Number(it.taxCustom) : Number(merged.taxCustom);
  }

  function taxRateMark(mode, custom) {
    if (mode === "exempt") return { rate: 0, mark: "0%" };
    if (mode === "custom" && isFinite(custom) && custom >= 0) {
      return {
        rate: custom / 100,
        mark: (Math.round(custom * 10) / 10).toString().replace(/\.0$/, "") + "%"
      };
    }
    return { rate: 0.05, mark: "5%" };
  }

  function taxOff(was, unit) {
    if (isFinite(was) && was > unit + 0.0005) return Math.round((was - unit) / was * 100);
    return 0;
  }

  function taxAmount(rate, paid) {
    return rate <= 0 ? 0 : paid * rate / (1 + rate);
  }

  A.itemTaxView = function (it) {
    var qty = taxQty(it);
    var unit = taxUnit(it, qty);
    var prod = taxFindProduct(it);
    var merged = taxMerged(prod);
    var was = taxWas(it, merged);
    var rm = taxRateMark(taxMode(it, merged), taxCustom(it, merged));
    var off = taxOff(was, unit);
    var paid = unit * qty;
    return { qty: qty, unit: unit, was: was, off: off, tax: taxAmount(rm.rate, paid), mark: rm.mark };
  };


  A.fmtMoney = function (n) {
    n = Number(n);
    if (!isFinite(n)) return "—";
    var s = n.toFixed(3).replace(/\.?0+$/, "");
    if (s === "-0") s = "0";
    return s;
  };

  A.orderTotals = function (o) {
    var paid = 0, discount = 0, tax = 0;
    (o.items || []).forEach(function (it) {
      var v = A.itemTaxView(it);
      paid += v.unit * v.qty;
      if (v.off > 0 && isFinite(v.was) && v.was > v.unit) discount += (v.was - v.unit) * v.qty;
      tax += v.tax;
    });
    var hasItems = !!(o.items && o.items.length);
    if (!hasItems && o.subtotal != null) paid = Number(o.subtotal) || 0;
    var del = o.delivery != null ? Number(o.delivery) : 0;
    var cod = o.codFee != null ? Number(o.codFee) : 0;
    if (!isFinite(del)) del = 0;
    if (!isFinite(cod)) cod = 0;
    /* البنود هي مصدر الحقيقة: الإجمالي يُحسب منها، ولا يُؤخذ من total المخزّن إلا لطلب بلا بنود */
    var grand = hasItems ? (paid + del + cod) : (o.total != null ? Number(o.total) : (paid + del + cod));
    if (!isFinite(grand)) grand = paid + del + cod;
    return {
      paid: paid,
      gross: paid + discount,
      discount: discount,
      beforeTax: Math.max(0, paid - tax),
      tax: tax,
      del: del,
      cod: cod,
      grand: grand
    };
  };

  A.syncExportLabel = function () {
    var n = A.countSelectedOrders ? A.countSelectedOrders() : 0;
    var exp = document.getElementById("exportOrdersBtn");
    if (exp) {
      var base = A.t("exportOrders") || "تصدير الطلبات";
      exp.textContent = n ? (base + " (" + n + ")") : base;
    }
    var all = document.getElementById("ordSelectAll");
    if (all) {
      var boxes = document.querySelectorAll("#ordersList .order-pick");
      all.checked = !!(boxes.length && Array.prototype.every.call(boxes, function (b) { return b.checked; }));
      all.indeterminate = !!(boxes.length && n > 0 && !all.checked && Array.prototype.some.call(boxes, function (b) { return b.checked; }));
    }
  };

  function ordersToolsOnChange(e) {
    var t = e.target;
    if (!t) return;
    if (t.id === "ordDateFrom" || t.id === "ordDateTo") {
      A.orderDatePreset = "custom";
      A.orderDateFrom = (document.getElementById("ordDateFrom") || {}).value || "";
      A.orderDateTo = (document.getElementById("ordDateTo") || {}).value || "";
      if (A.paintDateFaces) A.paintDateFaces();
      /* لا نعيد بناء أدوات التاريخ — فقط نحدّث القائمة */
      A.paintOrders({ skipTools: true });
      return;
    }
    if (t.id === "ordSelectAll") {
      var on = !!t.checked;
      /* مسح التحديد السابق ثم تحديد الظاهر فقط — عشان ما يبقى «جديد» فقط */
      A.selectedOrderIds = {};
      document.querySelectorAll("#ordersList .order-pick").forEach(function (cb) {
        var id = cb.getAttribute("data-oid");
        cb.checked = on;
        if (id) A.selectedOrderIds[id] = !!on;
      });
      A.syncExportLabel();
    }
  }

  function ordersExportPick(t, pop, format) {
    if (pop) pop.hidden = true;
    if (format === "pdf") A.printOrdersPdf();
    else A.exportOrdersCsv({ format: format });
  }

  function ordersToolsOnClick(e) {
    var t = e.target;
    if (!t) return;
    var pop = document.getElementById("exportPop");
    if (t.id === "exportOrdersBtn" || (t.closest && t.closest("#exportOrdersBtn"))) {
      if (pop) {
        pop.hidden = !pop.hidden;
        var b = document.getElementById("exportOrdersBtn");
        if (b) b.setAttribute("aria-expanded", pop.hidden ? "false" : "true");
      }
      return;
    }
    if (t.id === "exportPickExcel") return ordersExportPick(t, pop, "xlsx");
    if (t.id === "exportPickCsv") return ordersExportPick(t, pop, "csv");
    if (t.id === "exportPickPdf") return ordersExportPick(t, pop, "pdf");
  }

  function ordersBindExportPop() {
    if (A._exportPopBound) return;
    A._exportPopBound = true;
    document.addEventListener("click", function (ev) {
      var popEl = document.getElementById("exportPop");
      if (!popEl || popEl.hidden) return;
      if (ev.target && ev.target.closest && ev.target.closest(".export-menu")) return;
      popEl.hidden = true;
      var b = document.getElementById("exportOrdersBtn");
      if (b) b.setAttribute("aria-expanded", "false");
    });
  }

  function ordersToolsHtml(from, to) {
    return '<div class="orders-filter-inline" id="ordersToolsPanel">'
      + '<label class="date-one-wrap" title="' + A.esc(A.t("f_from") || "من") + '">'
      + '<span class="date-one-show" id="ordDateFromShow">' + A.esc(A.t("f_from") || "من") + '</span>'
      + '<input type="date" lang="en" dir="ltr" class="date-one" id="ordDateFrom" value="' + A.esc(from) + '" aria-label="' + A.esc(A.t("f_from") || "من") + '">'
      + '</label>'
      + '<label class="date-one-wrap" title="' + A.esc(A.t("f_to") || "إلى") + '">'
      + '<span class="date-one-show" id="ordDateToShow">' + A.esc(A.t("f_to") || "إلى") + '</span>'
      + '<input type="date" lang="en" dir="ltr" class="date-one" id="ordDateTo" value="' + A.esc(to) + '" aria-label="' + A.esc(A.t("f_to") || "إلى") + '">'
      + '</label>'
      + '<label class="pick-all-lab" title="' + A.esc(A.t("selectAllOrders") || "تحديد الكل") + '">'
      + '<input type="checkbox" id="ordSelectAll"><span class="pick-all-txt">' + A.esc(A.t("selectAllOrders") || "تحديد الكل") + '</span></label>'
      + '<div class="export-menu">'
      + '<button type="button" class="export-one" id="exportOrdersBtn" aria-haspopup="true" aria-expanded="false">' + A.esc(A.t("exportOrders") || "تصدير الطلبات") + '</button>'
      + '<div class="export-pop" id="exportPop" hidden>'
      + '<button type="button" id="exportPickPdf">' + A.esc(A.t("exportAsPdf") || "PDF") + '</button>'
      + '<button type="button" id="exportPickExcel">' + A.esc(A.t("exportAsExcel") || "Excel") + '</button>'
      + '<button type="button" id="exportPickCsv">CSV</button>'
      + '</div></div>'
      + '<button type="button" class="export-one" id="waImportBtn" aria-expanded="false">' + A.esc(A.t("o_waPaste") || "لصق واتساب") + '</button>'
      + '<div id="waImportBox" hidden style="flex-basis:100%;display:flex;gap:8px;align-items:flex-start">'
      + '<textarea id="waImportText" rows="4" style="flex:1;min-width:0" placeholder="' + A.esc(A.t("o_waImportPh") || "الصقي رسالة طلب واتساب هنا…") + '"></textarea>'
      + '<button type="button" class="export-one" id="waImportGo">' + A.esc(A.t("o_waImportGo") || "استيراد الطلبات") + '</button>'
      + '</div>'
      + '</div>';
  }

  A.ensureOrdersTools = function () {
    var tools = document.getElementById("ordersTools");
    if (!tools) return;
    if (!tools._ready) {
      tools._ready = true;
      tools.addEventListener("change", ordersToolsOnChange);
      tools.addEventListener("click", ordersToolsOnClick);
    }
    ordersBindExportPop();
    /* ابني الأدوات مرة واحدة فقط — إلا إذا ناقص زر PDF (نسخة قديمة) */
    /* لو كنا في المالية واستبدلنا الأدوات — أعد بناء أدوات الطلبات */
    if (tools.querySelector("#ordersToolsPanel") && !tools.querySelector("#financeToolsPanel")) {
      A.syncExportLabel();
      return;
    }
    tools.innerHTML = ordersToolsHtml(A.orderDateFrom || "", A.orderDateTo || "");
    A.syncExportLabel();
    if (A.paintDateFaces) A.paintDateFaces();
  };

  A.paintDateFaces = function () {
    var fmt = function (iso, empty) {
      if (!iso) return empty;
      var parts = String(iso).split("-");
      if (parts.length === 3) return parts[2] + "/" + parts[1] + "/" + parts[0];
      return iso;
    };
    var fromEl = document.getElementById("ordDateFrom");
    var toEl = document.getElementById("ordDateTo");
    var fromShow = document.getElementById("ordDateFromShow");
    var toShow = document.getElementById("ordDateToShow");
    if (fromShow) fromShow.textContent = fmt(fromEl && fromEl.value, A.t("f_from") || "من");
    if (toShow) toShow.textContent = fmt(toEl && toEl.value, A.t("f_to") || "إلى");
  };

  function waImportGo() {
    var ta2 = document.getElementById("waImportText");
    var n = A.importWhatsAppOrdersText ? A.importWhatsAppOrdersText(ta2 ? ta2.value : "") : 0;
    if (!(n > 0)) {
      A.setMsg("orderStatus", A.t("o_waImportNone") || "ما لقينا طلبات صالحة في النص");
      return;
    }
    var doneMsg = String(A.t("o_waImportDone") || "تم استيراد {n} طلب").replace("{n}", n);
    if (A._lastImportWarned) {
      doneMsg += " · " + String(A.t("o_waImportWarn") || "").replace("{n}", A._lastImportWarned);
    }
    A.setMsg("orderStatus", doneMsg);
    if (ta2) ta2.value = "";
    A.paintOrders();
  }

  /* استيراد طلبات واتساب باللصق */
  if (!A._waImportBound) {
    A._waImportBound = true;
    document.addEventListener("click", function (e) {
      var t = e.target;
      if (!t || !t.closest) return;
      var toggle = t.closest("#waImportBtn");
      if (toggle) {
        var box = document.getElementById("waImportBox");
        if (box) {
          box.hidden = !box.hidden;
          toggle.setAttribute("aria-expanded", box.hidden ? "false" : "true");
          if (!box.hidden) { var ta = document.getElementById("waImportText"); if (ta) ta.focus(); }
        }
        return;
      }
      if (!t.closest("#waImportGo")) return;
      waImportGo();
    });
  }

  /* زر الطباعة ثابت بجانب البحث + نسخ + إلغاء مطوّل (بدون حذف) */
  if (!A._pdfBtnBound) {
    A._pdfBtnBound = true;
    document.addEventListener("click", function (e) {
      var t = e.target;
      if (!t) return;
      var copyEl = t.closest && (t.closest("[data-copy-id]") || t.closest("[data-copy-phone]"));
      if (copyEl) {
        e.preventDefault();
        e.stopPropagation();
        var val = copyEl.getAttribute("data-copy-id") || copyEl.getAttribute("data-copy-phone") || "";
        if (A.copyText) A.copyText(val, "orderStatus", copyEl);
        return;
      }
      var btn = (t.id === "printOrdersPdf") ? t : (t.closest && t.closest("#printOrdersPdf"));
      if (!btn) return;
      e.preventDefault();
      if (btn.disabled) {
        A.setMsg("orderStatus", A.t("o_printNeedSel") || "");
        return;
      }
      A.printOrdersPdf();
    });
    document.addEventListener("change", function (e) {
      var t = e.target;
      if (!t || !t.classList || !t.classList.contains("order-pick")) return;
      var id = t.getAttribute("data-oid");
      if (!id) return;
      A.selectedOrderIds = A.selectedOrderIds || {};
      A.selectedOrderIds[id] = !!t.checked;
      A.syncExportLabel();
    });
    /* Hold-to-cancel (pointer events) */
    var holdState = { timer: null, start: 0, btn: null, id: "", ms: 1100 };
    var holdTick = null;
    function holdClear(success) {
      if (holdState.timer) clearTimeout(holdState.timer);
      if (holdTick) clearInterval(holdTick);
      holdState.timer = null; holdTick = null;
      if (holdState.btn) {
        holdState.btn.classList.remove("holding");
        var fill = holdState.btn.querySelector(".hold-fill");
        if (fill && !success) fill.style.width = "0%";
        if (success) holdState.btn.classList.add("done");
      }
      holdState.btn = null; holdState.id = "";
    }
    function holdStart(btn) {
      holdClear(false);
      var id = btn.getAttribute("data-hold-cancel");
      if (!id) return;
      holdState.btn = btn;
      holdState.id = id;
      holdState.start = Date.now();
      btn.classList.add("holding");
      var fill = btn.querySelector(".hold-fill");
      if (fill) fill.style.width = "0%";
      holdTick = setInterval(function () {
        if (!holdState.btn) return;
        var p = Math.min(1, (Date.now() - holdState.start) / holdState.ms);
        var f = holdState.btn.querySelector(".hold-fill");
        if (f) f.style.width = (p * 100) + "%";
      }, 40);
      holdState.timer = setTimeout(function () {
        var oid = holdState.id;
        holdClear(true);
        if (A.holdToCancelOrder) A.holdToCancelOrder(oid);
      }, holdState.ms);
    }
    document.addEventListener("pointerdown", function (e) {
      var btn = e.target && e.target.closest && e.target.closest("[data-hold-cancel]");
      if (!btn) return;
      e.preventDefault();
      holdStart(btn);
    });
    function onHoldEnd(e) {
      if (!holdState.btn) return;
      /* أكملي الضغط: لا تلغي إذا اكتمل المؤقت للتو */
      holdClear(false);
    }
    document.addEventListener("pointerup", onHoldEnd, true);
    document.addEventListener("pointercancel", onHoldEnd, true);
    document.addEventListener("pointerleave", function (e) {
      if (!holdState.btn) return;
      if (e.target === holdState.btn) holdClear(false);
    }, true);
  }

  function keepVisibleOrderSelection() {
    /* حافظ على التحديد فقط للطلبات الظاهرة حالياً */
    var keep = {};
    var filtered = A.getFilteredOrders ? A.getFilteredOrders() : (A.orders || []);
    var ids = {};
    filtered.forEach(function (o) { if (o && o.id) ids[o.id] = true; });
    Object.keys(A.selectedOrderIds || {}).forEach(function (k) {
      if (A.selectedOrderIds[k] && ids[k]) keep[k] = true;
    });
    A.selectedOrderIds = keep;
  }

  function orderMatchesList(o) {
    if (A.ordersInRange && !A.ordersInRange(o.at)) return false;
    if (!(A.orderFilter === "all" || A.normalizeStatus(o.status) === A.orderFilter)) return false;
    var q = String(A.orderQuery || "").trim().toLowerCase();
    if (!q) return true;
    var bits = [o.id, o.name, o.phone, o.city, o.area, o.address, o.note];
    (o.items || []).forEach(function (it) { bits.push(it.name, it.nameAr, it.sku); });
    return bits.join(" ").toLowerCase().indexOf(q) >= 0;
  }

  function orderItemName(it) {
    return (A.lang === "en" ? (it.nameEn || it.name || it.nameAr) : (it.nameAr || it.name || it.nameEn)) || "";
  }

  function orderMoney(n) { return A.esc(A.fmtMoney(n)); }

  function orderPriceBit(tax) {
    if (tax.off > 0) {
      return '<s class="price-was">' + orderMoney(tax.was) + '</s>'
        + '<b class="off-mark">−' + tax.off + '%</b>'
        + '<span>' + orderMoney(tax.unit) + '</span>';
    }
    return '<span>' + orderMoney(tax.unit) + '</span>';
  }

  function orderLineHtml(it) {
    var name = orderItemName(it);
    var tax = A.itemTaxView(it);
    var thumb = it.img ? ('<img src="' + A.esc(it.img) + '" alt="" class="line-thumb">') : "";
    var priceBit = orderPriceBit(tax);
    return '<li class="line">' + thumb + '<div class="line-main"><strong>' + A.esc(name) + '</strong>'
      + '<div class="line-meta">' + priceBit + '<span class="line-qty">×' + A.esc(tax.qty) + '</span>'
      + '<span class="tax-mark">' + A.esc(tax.mark) + '</span>'
      + '<span class="tax-amt">' + orderMoney(tax.tax) + '</span></div></div></li>';
  }

  function orderItemsHtml(o) {
    if (Array.isArray(o.items) && o.items.length) {
      return '<ul class="items">' + o.items.map(orderLineHtml).join("") + "</ul>";
    }
    if (o.itemsText) return '<pre class="note" style="white-space:pre-wrap">' + A.esc(o.itemsText) + "</pre>";
    return "";
  }

  function orderWhen(o) {
    try {
      return o.at ? A.fmtDateNum(o.at) : "";
    } catch (e) { return o.at || ""; }
  }

  function orderStatusPick(o, st) {
    return '<select class="status-one ' + A.esc(st) + '" data-st-pick data-oid="' + A.esc(o.id) + '" aria-label="' + A.esc(A.t("statusTo")) + '">'
      + A.STATUS_ORDER.map(function (k) {
        return '<option value="' + k + '"' + (st === k ? " selected" : "") + '>' + A.esc(A.statusLabel(k)) + '</option>';
      }).join("") + '</select>';
  }

  function orderTotRows(sums) {
    var totRows = "";
    if (sums.discount > 0.0005) {
      totRows += '<div class="tot-row"><span>' + A.t("o_pdfGross") + '</span><b>' + A.esc(A.fmtMoney(sums.gross)) + '</b></div>';
      totRows += '<div class="tot-row disc"><span>' + A.t("o_disc") + '</span><b>−' + A.esc(A.fmtMoney(sums.discount)) + '</b></div>';
    }
    totRows += '<div class="tot-row"><span>' + A.t("o_sub") + '</span><b>' + A.esc(A.fmtMoney(sums.paid)) + '</b></div>';
    if (sums.del > 0.0005) {
      totRows += '<div class="tot-row"><span>' + A.t("o_del") + '</span><b>' + A.esc(A.fmtMoney(sums.del)) + '</b></div>';
    }
    if (sums.cod > 0.0005) {
      totRows += '<div class="tot-row"><span>' + A.t("o_cod") + '</span><b>' + A.esc(A.fmtMoney(sums.cod)) + '</b></div>';
    }
    totRows += '<div class="tot-row grand"><span>' + A.t("o_grand") + '</span><b>' + A.esc(A.fmtMoney(sums.grand)) + ' ' + A.t("omr") + '</b></div>';
    if (sums.tax > 0.0005) {
      totRows += '<div class="tot-row"><span>' + A.esc(((A.t("vatOf") || "") + " " + (A.t("o_pdfVat") || "")).trim()) + '</span><b>' + A.esc(A.fmtMoney(sums.tax)) + '</b></div>';
    }
    return totRows;
  }

  function orderPhoneActions(o, phoneDigits) {
    if (!phoneDigits) return "";
    return ('<button type="button" class="mini order-copy-btn" data-copy-phone="' + A.esc(phoneDigits) + '">' + A.esc(A.lang === "en" ? "Copy phone" : "نسخ الجوال") + '</button>')
      + ('<a class="mini" style="background:#25D366;display:inline-block;color:#fff;text-decoration:none;text-align:center" href="https://wa.me/' + A.esc(phoneDigits) + '" target="_blank" rel="noopener">' + A.t("wa") + '</a>');
  }

  function orderHoldBtn(o, st) {
    if (st === "cancel") return "";
    return '<button type="button" class="mini hold-cancel" data-hold-cancel="' + A.esc(o.id) + '" aria-label="' + A.esc(A.lang === "en" ? "Hold to cancel" : "اضغطي مطوّلاً للإلغاء") + '">'
      + '<span class="hold-fill" aria-hidden="true"></span>'
      + '<span class="hold-label">' + A.esc(A.lang === "en" ? "Hold to cancel" : "اضغطي مطوّلاً للإلغاء") + '</span>'
      + '</button>';
  }

  function orderActionsHtml(o, st, phoneDigits) {
    return '<div class="actions">'
      + (A.payState(o) === "pending" ? ('<button type="button" class="mini" data-pay="' + A.esc(o.id) + '">' + A.t("confirmPay") + '</button>') : "")
      + ('<button type="button" class="mini order-copy-btn" data-copy-id="' + A.esc(o.id) + '">' + A.esc(A.lang === "en" ? "Copy ID" : "نسخ الرقم") + '</button>')
      + orderPhoneActions(o, phoneDigits)
      + orderHoldBtn(o, st)
      + '</div>';
  }

  function orderIsOpen(o) {
    return !!(A.openOrderIds && A.openOrderIds[o.id]);
  }
  function orderIsPicked(o) {
    return !!(A.selectedOrderIds && A.selectedOrderIds[o.id]);
  }
  function orderPayFlag(o) {
    var on = A.isOrderPaid && A.isOrderPaid(o);
    var label = A.paidLabel ? A.paidLabel(o) : "";
    return '<span class="pay-flag ' + (on ? "on" : "off") + '">' + A.esc(label) + '</span>';
  }
  function orderPayLine(o) {
    var label = A.paidLabel ? A.paidLabel(o) : A.payText(o);
    return "<small>" + A.esc(A.t("payLine")) + ": <b>" + A.esc(label) + "</b></small>";
  }
  function orderCardHtml(o) {
    var st = A.normalizeStatus(o.status);
    var items = orderItemsHtml(o);
    var when = orderWhen(o);
    var phoneDigits = String(o.phone || "").replace(/\D/g, "").replace(/^00/, "");
    var statusPick = orderStatusPick(o, st);
    var open = orderIsOpen(o);
    var sums = A.orderTotals(o);
    var tot = A.fmtMoney(sums.grand) + " " + A.t("omr");
    var totals = '<div class="order-totals">' + orderTotRows(sums) + '</div>';
    var picked = orderIsPicked(o);
    return '<article class="order" data-oid="' + A.esc(o.id) + '">'
      + '<div class="order-head">'
      + '<label class="order-pick-lab"><input type="checkbox" class="order-pick" data-oid="' + A.esc(o.id) + '"' + (picked ? " checked" : "") + ' aria-label="select"></label>'
      + '<button type="button" class="order-id" data-copy-id="' + A.esc(o.id) + '" title="' + A.esc(A.t("copied") || "نسخ") + '">' + A.esc(o.id) + '</button>'
      + '<button type="button" class="order-sum" data-open-order="' + A.esc(o.id) + '" aria-expanded="' + (open ? "true" : "false") + '">'
      + '<span class="order-when">' + A.esc(when) + '</span>'
      + '<b class="order-tot">' + A.esc(tot) + '</b>'
      + '</button>'
      + orderPayFlag(o)
      + statusPick
      + '</div>'
      + '<div class="order-body"' + (open ? "" : " hidden") + '>'
      + "<small>" + A.esc(o.name || "—") + " · " + A.esc(o.phone || "—") + " · " + A.esc(o.area || "—") + "</small>"
      + orderPayLine(o)
      + (o.note ? ("<small>" + A.t("note") + ": " + A.esc(o.note) + "</small>") : "")
      + items
      + totals
      + orderActionsHtml(o, st, phoneDigits)
      + '</div></article>';
  }

  function orderPageSlice(list) {
    /* pagination — same control as products */
    var per = 50;
    var total = list.length;
    var pages = Math.max(1, Math.ceil(total / per) || 1);
    var page = A.orderPage || 1;
    if (page > pages) page = pages;
    if (page < 1) page = 1;
    A.orderPage = page;
    return {
      page: page,
      pages: pages,
      total: total,
      slice: list.slice((page - 1) * per, page * per)
    };
  }

  function orderPagerHtml(page, pages, total) {
    if (!(total > 0)) return "";
    return '<div class="pager naqa-pager" id="ordPager" role="navigation" aria-label="pages">'
      + '<button type="button" class="pager-btn" data-ord-page="' + (page - 1) + '"' + (page <= 1 ? " disabled" : "") + ">"
      +   A.esc(A.t("pagePrev") || (A.lang === "en" ? "Previous" : "السابق"))
      + '</button>'
      + '<span class="pager-meta"><b>' + page + '</b><span class="pager-sep">/</span>' + pages
      +   '<span class="pager-dot">·</span><span class="pager-total">' + total + '</span></span>'
      + '<button type="button" class="pager-btn" data-ord-page="' + (page + 1) + '"' + (page >= pages ? " disabled" : "") + ">"
      +   A.esc(A.t("pageNext") || (A.lang === "en" ? "Next" : "التالي"))
      + '</button>'
      + '</div>';
  }

  function paintOrdersEmpty(box, filteredEmpty) {
    if (!filteredEmpty) {
      box.innerHTML = '<p class="note">' + A.t("o_empty") + '</p>';
    } else {
      var emptyF = A.t("o_emptyFilter") || "";
      box.innerHTML = emptyF ? ('<p class="note">' + emptyF + '</p>') : "";
    }
    try { A.syncExportLabel(); } catch (e0) {}
  }

  A.paintOrders = function (opts) {
    opts = opts || {};
    if (opts.resetPage) A.orderPage = 1;

    opts = opts || {};
    try { A.syncOrdersTab(); } catch (e) {}
    A.orders.forEach(function (o) { o.status = A.normalizeStatus(o.status); });
    try { if (A.updateOrdersBadge) A.updateOrdersBadge(); } catch (e2) {}
    A.paintStatusBar();
    if (!opts.skipTools) A.ensureOrdersTools();
    else A.syncExportLabel();
    keepVisibleOrderSelection();
    var box = document.getElementById("ordersList");
    if (!box) return;
    var list = A.orders.filter(orderMatchesList);
    if (!A.orders.length) {
      paintOrdersEmpty(box, false);
      return;
    }
    if (!list.length) {
      paintOrdersEmpty(box, true);
      return;
    }
    list.sort(function (a, b) { return String(b.at || "").localeCompare(String(a.at || "")); });
    var pageInfo = orderPageSlice(list);
    box.innerHTML = pageInfo.slice.map(orderCardHtml).join("") + orderPagerHtml(pageInfo.page, pageInfo.pages, pageInfo.total);
    try { A.syncExportLabel(); } catch (e3) {}
    if (A.bindOrderPager) A.bindOrderPager();
  };

  A.bindOrderPager = function () {
    var box = document.getElementById("ordersBox");
    if (!box || box._naqaOrdPager) return;
    box._naqaOrdPager = true;
    box.addEventListener("click", function (e) {
      var btn = e.target && e.target.closest && e.target.closest("[data-ord-page]");
      if (!btn || btn.disabled) return;
      e.preventDefault();
      var n = parseInt(btn.getAttribute("data-ord-page"), 10);
      if (!n || n < 1) return;
      A.orderPage = n;
      if (A.paintOrders) A.paintOrders({ skipTools: true });
      try {
        var el = document.getElementById("ordersBox");
        if (el && el.scrollIntoView) el.scrollIntoView({ behavior: "smooth", block: "start" });
      } catch (err) {}
    });
  };
})(window);
