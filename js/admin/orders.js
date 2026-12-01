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

  A.printOrdersPdf = function () {
    var list = A.getSelectedOrders ? A.getSelectedOrders() : [];
    if (!list.length && A.getFilteredOrders) list = A.getFilteredOrders();
    if (!list.length) {
      A.setMsg("orderStatus", A.t("o_printNeedSel") || A.t("o_printEmpty") || "");
      return;
    }

    /* نفتح عارض PDF (مو تنزيل). النافذة تُفتح مع الضغطة حتى ما يمنعها المتصفح */
    var viewWin = null;
    try {
      viewWin = window.open("about:blank", "_blank");
      if (viewWin) {
        try {
          viewWin.document.open();
          viewWin.document.write('<!doctype html><meta charset=utf-8><title>PDF</title><body style="margin:0;font:600 15px system-ui;display:flex;align-items:center;justify-content:center;height:100vh;direction:rtl;color:#5c3a40">جاري فتح الفاتورة…</body>');
          viewWin.document.close();
        } catch (eDoc) {}
      }
    } catch (eW) { viewWin = null; }

    var fileName = "naqa-orders.pdf";
    if (list.length === 1 && list[0] && list[0].id) {
      fileName = "naqa-" + String(list[0].id).replace(/[^\w\-]+/g, "_") + ".pdf";
    } else {
      try {
        var d = new Date();
        fileName = "naqa-orders-" + d.getFullYear()
          + String(d.getMonth() + 1).padStart(2, "0")
          + String(d.getDate()).padStart(2, "0") + ".pdf";
      } catch (eN) {}
    }

    var deliverPdfFile = function (blob) {
      if (!blob || !blob.size) throw new Error("empty pdf");
      if (!/\.pdf$/i.test(fileName)) fileName += ".pdf";
      blob = new Blob([blob], { type: "application/pdf" });

      return blob.slice(0, 5).arrayBuffer().then(function (head) {
        var sig = String.fromCharCode.apply(null, new Uint8Array(head));
        if (sig.indexOf("%PDF") !== 0) throw new Error("not a real pdf signature: " + sig);

        var url = URL.createObjectURL(blob);

        /* 1) افتح في عارض PDF — هذا المطلوب (مو تحميل) */
        var opened = false;
        if (viewWin && !viewWin.closed) {
          try {
            viewWin.location.href = url;
            opened = true;
          } catch (eLoc) {
            try { viewWin.location.replace(url); opened = true; } catch (e2) {}
          }
        }
        if (!opened) {
          try {
            var w = window.open(url, "_blank");
            if (w) opened = true;
          } catch (eO) {}
        }

        /* 2) لو المتصفح منع النافذة: iframe مخفي + محاولة أخيرة */
        if (!opened) {
          try {
            var fr = document.createElement("iframe");
            fr.style.cssText = "position:fixed;right:0;bottom:0;width:1px;height:1px;opacity:0;pointer-events:none";
            fr.src = url;
            document.body.appendChild(fr);
            opened = true;
            setTimeout(function () { try { fr.remove(); } catch (eR) {} }, 60000);
          } catch (eF) {}
        }

        A.setMsg("orderStatus", A.t("o_pdfReady") || "PDF");
        try {
          if (A.toast) A.toast(A.lang === "en" ? "PDF opened" : "انفتح ملف PDF", "ok");
        } catch (eT) {}

        /* لا نلغي الـ URL بسرعة — العارض يحتاجه */
        setTimeout(function () {
          try { URL.revokeObjectURL(url); } catch (eU) {}
        }, 120000);
        return null;
      });
    };

    var basePath = "";
    try {
      basePath = (location.pathname || "").replace(/\/[^/]*$/, "/");
      if (!basePath) basePath = "/";
    } catch (eP) { basePath = "/"; }

    var loadScript = function (src) {
      return new Promise(function (resolve, reject) {
        var s = document.createElement("script");
        s.src = src;
        s.async = true;
        s.onload = function () { resolve(); };
        s.onerror = function () { reject(new Error("script " + src)); };
        document.head.appendChild(s);
      });
    };

    var arrayBufferToBase64 = function (buffer) {
      var bytes = new Uint8Array(buffer);
      var chunk = 0x8000;
      var binary = "";
      for (var i = 0; i < bytes.length; i += chunk) {
        binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
      }
      return btoa(binary);
    };

    var ensureJsPdf = function () {
      if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
      if (window.jsPDF) return Promise.resolve(window.jsPDF);
      return loadScript("https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js").then(function () {
        if (window.jspdf && window.jspdf.jsPDF) return window.jspdf.jsPDF;
        if (window.jsPDF) return window.jsPDF;
        throw new Error("jsPDF missing");
      });
    };

    var ensureArabicReshaper = function () {
      if (window.ArabicReshaper) return Promise.resolve();
      return loadScript(basePath + "js/admin/arabic-reshaper.js?v=20261201p1").catch(function () {
        /* اختياري — نكمل بدون ربط الحروف إن فشل */
      });
    };

    var fontCache = A._pdfFontB64 || null;
    var ensureFont = function () {
      if (fontCache) return Promise.resolve(fontCache);
      var url = basePath + "media/fonts/NotoNaskhArabic-Regular.ttf";
      return fetch(url).then(function (r) {
        if (!r.ok) throw new Error("font " + r.status);
        return r.arrayBuffer();
      }).then(function (buf) {
        fontCache = arrayBufferToBase64(buf);
        A._pdfFontB64 = fontCache;
        return fontCache;
      });
    };

    /* حماية الأرقام واللاتيني من العكس — السبب الرئيسي لفساد ر.ع والتذييل */
    var arShape = function (s) {
      s = String(s == null ? "" : s);
      if (!s) return "";
      var holds = [];
      s = s.replace(/[0-9]+([.,][0-9]+)?|[A-Za-z][A-Za-z0-9._-]*/g, function (m) {
        holds.push(m);
        return "«" + (holds.length - 1) + "»";
      });
      try {
        if (window.ArabicReshaper && ArabicReshaper.convertArabic) {
          s = ArabicReshaper.convertArabic(s);
        }
      } catch (eR) {}
      if (/[\u0600-\u06FF]/.test(s) || /«\d+»/.test(s)) {
        s = s.split("").reverse().join("");
      }
      s = s.replace(/[»](\d+)[«]/g, function (_, n) {
        return holds[Number(n)] || "";
      });
      s = s.replace(/«(\d+)»/g, function (_, n) {
        return holds[Number(n)] || "";
      });
      return s;
    };

    var textAr = function (doc, str, x, y, opts) {
      opts = opts || {};
      var t = arShape(str);
      doc.setFont(opts.font || "NotoNaskhArabic", "normal");
      doc.text(t, x, y, { align: opts.align || "right", baseline: opts.baseline || "alphabetic" });
    };

    var textArWrap = function (doc, str, x, y, maxW, lineH) {
      lineH = lineH || 5;
      var t = arShape(str);
      doc.setFont("NotoNaskhArabic", "normal");
      var lines = doc.splitTextToSize(t, maxW);
      if (!Array.isArray(lines)) lines = [String(lines || "")];
      for (var i = 0; i < lines.length; i++) {
        doc.text(lines[i], x, y + i * lineH, { align: "right" });
      }
      return lines.length * lineH;
    };

    var money = function (n) {
      try { return A.fmtMoney(n); } catch (e2) { return String(n == null ? "—" : n); }
    };

    /* مبلغ + ر.ع بدون تمرير العملة على arShape (كانت تطلع pÉ.p-) */
    var moneyOmr = function (doc, n, x, y, bold) {
      var m = money(n);
      doc.setFont("helvetica", bold ? "bold" : "normal");
      doc.text(m, x - 12, y, { align: "right" });
      doc.setFont("NotoNaskhArabic", "normal");
      doc.text(arShape("ر.ع"), x, y, { align: "right" });
    };

    var drawOrderPage = function (doc, o, pageIndex, totalN, fontName) {
      var pageW = doc.internal.pageSize.getWidth();
      var pageH = doc.internal.pageSize.getHeight();
      var margin = 12;
      var right = pageW - margin;
      var left = margin;
      var y = margin;
      var en = A.lang === "en";
      var st = A.normalizeStatus(o.status);
      var contentW = pageW - margin * 2;

      /* رأس */
      doc.setFont(fontName, "normal");
      doc.setFontSize(16);
      doc.setTextColor(141, 48, 72);
      textAr(doc, en ? "Naqa · Order invoice" : "نقاء · فاتورة طلب", right, y + 2);
      var whenPrint = "";
      try { whenPrint = A.fmtDateTimeNum(new Date()); } catch (e) { whenPrint = new Date().toISOString(); }
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(90, 80, 75);
      doc.text(String(whenPrint), left, y + 2, { align: "left" });
      y += 7;
      doc.setDrawColor(141, 48, 72);
      doc.setLineWidth(0.55);
      doc.line(left, y, right, y);
      y += 8;

      /* رقم + حالة + تاريخ + دفع */
      doc.setFont(fontName, "normal");
      doc.setFontSize(9);
      doc.setTextColor(100, 90, 85);
      textAr(doc, en ? "Order No." : "رقم الطلب", right, y);
      y += 6;
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.setTextColor(26, 20, 18);
      doc.text(String(o.id || "—"), right, y, { align: "right" });
      y += 6;
      doc.setFont(fontName, "normal");
      doc.setFontSize(10);
      doc.setTextColor(141, 48, 72);
      textAr(doc, A.statusLabel(st) || st, right, y);
      var paidTxt = "";
      try { paidTxt = A.paidLabel ? A.paidLabel(o) : ""; } catch (eP) {}
      if (paidTxt) {
        doc.setFontSize(9);
        doc.setTextColor(29, 122, 58);
        textAr(doc, paidTxt, right - 40, y);
      }
      y += 5;
      var when = "";
      try { when = o.at ? A.fmtDateTimeNum(o.at) : ""; } catch (e2) { when = o.at || ""; }
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(90, 80, 75);
      if (when) doc.text(String(when), right, y, { align: "right" });
      y += 7;

      /* صندوق العميل — أطول ليشمل الدفع والملاحظة */
      var payLine = "";
      try {
        payLine = A.paidLabel ? A.paidLabel(o) : (A.payText ? A.payText(o) : (o.payment || ""));
      } catch (ePay) { payLine = o.payment || ""; }
      var note = o.note || "";
      var addr = o.address || o.addr || "";
      var boxH = 34;
      if (addr) boxH += 10;
      if (payLine) boxH += 8;
      if (note) boxH += 10;
      doc.setFillColor(253, 248, 246);
      doc.setDrawColor(239, 228, 223);
      doc.roundedRect(left, y - 3, contentW, boxH, 2, 2, "FD");
      var rowY = y + 2;
      var colR = right - 3;
      var mid = left + contentW / 2 - 2;
      doc.setFontSize(7.5);
      doc.setTextColor(130, 120, 115);
      textAr(doc, en ? "Customer" : "العميلة", colR, rowY);
      textAr(doc, en ? "Mobile" : "الجوال", mid, rowY);
      rowY += 5;
      doc.setFontSize(10);
      doc.setTextColor(26, 20, 18);
      textAr(doc, o.name || "—", colR, rowY);
      doc.setFont("helvetica", "normal");
      doc.text(String(o.phone || "—"), mid, rowY, { align: "right" });
      rowY += 7;
      doc.setFontSize(7.5);
      doc.setTextColor(130, 120, 115);
      textAr(doc, en ? "Area" : "المنطقة", colR, rowY);
      textAr(doc, en ? "City" : "المدينة", mid, rowY);
      rowY += 5;
      doc.setFontSize(10);
      doc.setTextColor(26, 20, 18);
      textAr(doc, o.area || "—", colR, rowY);
      textAr(doc, o.city || "—", mid, rowY);
      rowY += 7;
      if (addr) {
        doc.setFontSize(7.5);
        doc.setTextColor(130, 120, 115);
        textAr(doc, en ? "Address" : "العنوان", colR, rowY);
        rowY += 4.5;
        doc.setFontSize(9);
        doc.setTextColor(26, 20, 18);
        rowY += textArWrap(doc, addr, colR, rowY, contentW - 8, 4.2) - 1;
        rowY += 2;
      }
      if (payLine) {
        doc.setFontSize(7.5);
        doc.setTextColor(130, 120, 115);
        textAr(doc, en ? "Payment" : "الدفع", colR, rowY);
        rowY += 4.5;
        doc.setFontSize(9);
        doc.setTextColor(26, 20, 18);
        textAr(doc, String(payLine), colR, rowY);
        rowY += 6;
      }
      if (note) {
        doc.setFontSize(7.5);
        doc.setTextColor(130, 120, 115);
        textAr(doc, en ? "Note" : "ملاحظة", colR, rowY);
        rowY += 4.5;
        doc.setFontSize(9);
        doc.setTextColor(26, 20, 18);
        textArWrap(doc, note, colR, rowY, contentW - 8, 4.2);
      }
      y += boxH + 6;

      /* ملخص المبالغ */
      var sums = A.orderTotals ? A.orderTotals(o) : {
        grand: o.total || 0, paid: o.subtotal || 0, del: o.delivery || 0,
        cod: o.codFee || 0, discount: 0, tax: o.vat || 0
      };
      if (o.subtotal != null && isFinite(Number(o.subtotal))) sums.paid = Number(o.subtotal);
      if (o.delivery != null && isFinite(Number(o.delivery))) sums.del = Number(o.delivery);
      if (o.codFee != null && isFinite(Number(o.codFee))) sums.cod = Number(o.codFee);
      if (o.vat != null && isFinite(Number(o.vat))) sums.tax = Number(o.vat);
      if (o.total != null && isFinite(Number(o.total))) sums.grand = Number(o.total);

      /* جدول: أعمدة من اليسار لليمين بصرياً = # | الصنف | SKU | كمية | سعر | إجمالي
         مع محاذاة يمين داخل كل خلية — الاسم يلتف ولا يغطي الباقي */
      var items = Array.isArray(o.items) ? o.items : [];
      /* widths sum ≈ 186 for A4 with margin 12 */
      var colW = [8, 78, 26, 14, 22, 26];
      var tableW = colW.reduce(function (a, b) { return a + b; }, 0);
      var tableLeft = left + (contentW - tableW) / 2;

      var colRight = function (c) {
        var x = tableLeft;
        for (var i = 0; i <= c; i++) x += colW[i];
        return x - 1.2;
      };

      var drawHead = function (rowTop) {
        doc.setFillColor(141, 48, 72);
        doc.rect(tableLeft, rowTop - 4.5, tableW, 8, "F");
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(8);
        var heads = en
          ? ["#", "Item", "SKU", "Qty", "Price", "Total"]
          : ["#", "الصنف", "SKU", "الكمية", "السعر", "الإجمالي"];
        for (var c = 0; c < heads.length; c++) {
          var cx = colRight(c);
          if (c === 1 || (!en && (c === 3 || c === 4 || c === 5))) {
            doc.setFont(fontName, "normal");
            doc.text(arShape(heads[c]), cx, rowTop, { align: "right" });
          } else if (!en && c === 0) {
            doc.setFont("helvetica", "bold");
            doc.text(heads[c], cx, rowTop, { align: "right" });
          } else {
            doc.setFont("helvetica", "bold");
            doc.text(heads[c], cx, rowTop, { align: "right" });
          }
        }
        return rowTop + 6;
      };

      y = drawHead(y);
      if (!items.length) {
        doc.setTextColor(120, 110, 105);
        doc.setFontSize(9);
        textAr(doc, en ? "No line items" : "ما في أصناف مسجّلة", right, y + 4);
        y += 12;
      } else {
        items.forEach(function (it, i) {
          if (y > pageH - 50) {
            doc.addPage();
            y = margin + 8;
            y = drawHead(y);
          }
          var name = (en ? (it.nameEn || it.name || it.nameAr) : (it.nameAr || it.name || it.nameEn)) || "";
          var unit = it.price != null ? Number(it.price) : 0;
          var qty = it.qty != null ? Number(it.qty) : 1;
          var line = it.line != null ? Number(it.line) : (unit * qty);
          var nameShaped = arShape(name);
          doc.setFont(fontName, "normal");
          doc.setFontSize(8);
          var nameLines = doc.splitTextToSize(nameShaped, colW[1] - 3);
          if (!Array.isArray(nameLines)) nameLines = [String(nameLines || "")];
          if (nameLines.length > 4) nameLines = nameLines.slice(0, 4);
          var rowH = Math.max(7, nameLines.length * 4.2 + 2);

          doc.setDrawColor(232, 221, 216);
          doc.setLineWidth(0.2);
          doc.line(tableLeft, y + rowH - 2, tableLeft + tableW, y + rowH - 2);

          doc.setTextColor(26, 20, 18);
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.text(String(i + 1), colRight(0), y + 2, { align: "right" });
          doc.setFont(fontName, "normal");
          for (var li = 0; li < nameLines.length; li++) {
            doc.text(nameLines[li], colRight(1), y + 2 + li * 4.2, { align: "right" });
          }
          doc.setFont("helvetica", "normal");
          doc.setFontSize(7.5);
          var sku = String(it.sku || "—");
          if (sku.length > 14) sku = sku.slice(0, 12) + "…";
          doc.text(sku, colRight(2), y + 2, { align: "right" });
          doc.text(String(qty), colRight(3), y + 2, { align: "right" });
          doc.text(money(unit), colRight(4), y + 2, { align: "right" });
          doc.setFont("helvetica", "bold");
          doc.text(money(line), colRight(5), y + 2, { align: "right" });
          y += rowH;
        });
      }
      y += 6;

      /* الملخص — أرقام helvetica + ر.ع منفصل */
      var sumLines = [];
      sumLines.push([en ? "Products" : "قيمة المنتجات", sums.paid]);
      if (sums.discount > 0.0005) sumLines.push([en ? "Discount" : "خصم", -sums.discount]);
      if (sums.del > 0.0005) sumLines.push([en ? "Delivery" : "توصيل", sums.del]);
      if (sums.cod > 0.0005) sumLines.push([en ? "COD fee" : "رسوم الاستلام", sums.cod]);
      if (sums.tax > 0.0005) sumLines.push([en ? "VAT" : "الضريبة", sums.tax]);
      sumLines.push([en ? "Total" : "المجموع", sums.grand]);

      var sumRight = right;
      var numX = left + 55;
      sumLines.forEach(function (pair, idx) {
        var last = idx === sumLines.length - 1;
        if (last) {
          doc.setDrawColor(141, 48, 72);
          doc.setLineWidth(0.5);
          doc.line(left, y - 3, right, y - 3);
          y += 2;
        }
        doc.setFontSize(last ? 11 : 9);
        doc.setTextColor(last ? 141 : 26, last ? 48 : 20, last ? 72 : 18);
        textAr(doc, pair[0], sumRight, y);
        var val = pair[1];
        var neg = val < 0;
        var abs = Math.abs(val);
        doc.setFont("helvetica", last ? "bold" : "normal");
        var m = (neg ? "−" : "") + money(abs);
        doc.text(m, numX, y, { align: "left" });
        if (last) {
          doc.setFont(fontName, "normal");
          doc.setFontSize(10);
          doc.text(arShape("ر.ع"), numX + doc.getTextWidth(m) + 3, y, { align: "left" });
        }
        y += last ? 7 : 5.5;
      });

      /* تذييل قصير — بدون reverse فاسد */
      y = Math.max(y + 8, pageH - 18);
      doc.setDrawColor(226, 212, 207);
      doc.setLineWidth(0.25);
      doc.line(left, y, right, y);
      y += 5;
      doc.setFontSize(8);
      doc.setTextColor(90, 60, 65);
      textAr(doc, en ? "Thank you · Naqa" : "شكراً لثقتكِ بنقاء", right, y);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(140, 130, 125);
      doc.text((pageIndex + 1) + " / " + totalN, left, y, { align: "left" });
    };

    Promise.all([ensureJsPdf(), ensureFont(), ensureArabicReshaper()]).then(function (res) {
      var JsPDF = res[0];
      var b64 = res[1];
      var doc = new JsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
      var fontName = "NotoNaskhArabic";
      doc.addFileToVFS("NotoNaskhArabic-Regular.ttf", b64);
      doc.addFont("NotoNaskhArabic-Regular.ttf", fontName, "normal");

      list.forEach(function (o, idx) {
        if (idx > 0) doc.addPage();
        drawOrderPage(doc, o, idx, list.length, fontName);
      });

      /* PDF حقيقي: بايتات %PDF- مع اسم الملف .pdf — بدون فتح blob: في تاب */
      var ab = doc.output("arraybuffer");
      var blob = new Blob([ab], { type: "application/pdf" });
      return deliverPdfFile(blob);
    }).catch(function (err) {
      if (viewWin && !viewWin.closed) {
        try { viewWin.close(); } catch (e2) {}
      }
      A.setMsg("orderStatus", A.t("o_pdfFail") || "fail");
      try { console.warn("pdf fail", err); } catch (eC) {}
      try { if (A.toast) A.toast(A.lang === "en" ? "PDF failed" : "فشل إنشاء PDF — حاولي مرة ثانية", "warn"); } catch (eT) {}
    });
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
      if (!o || !o.id) return;
      if (hasSel) {
        if (!sel[o.id]) return;
      } else {
        if (A.ordersInRange && !A.ordersInRange(o.at)) return;
        if (!(A.orderFilter === "all" || A.normalizeStatus(o.status) === A.orderFilter)) return;
        var q = String(A.orderQuery || "").trim().toLowerCase();
        if (q) {
          var bits = [o.id, o.name, o.phone, o.city, o.area, o.address, o.note];
          (o.items || []).forEach(function (it) { bits.push(it.name, it.nameAr, it.sku); });
          if (bits.join(" ").toLowerCase().indexOf(q) < 0) return;
        }
      }
      var st = A.normalizeStatus(o.status);
      var stLabel = A.statusLabel ? A.statusLabel(st) : st;
      var items = "";
      if (Array.isArray(o.items) && o.items.length) {
        items = o.items.map(function (it) {
          var n = ar ? (it.nameAr || it.name || it.nameEn) : (it.nameEn || it.name || it.nameAr);
          var qty = it.qty != null ? it.qty : 1;
          var sku = it.sku ? String(it.sku) : "";
          var piece = String(n || "").replace(/[\r\n|;,]+/g, " ").replace(/\s+/g, " ").trim();
          if (sku) piece += " [" + sku.replace(/[\r\n|;,]+/g, " ") + "]";
          piece += " ×" + qty;
          return piece;
        }).join(" · ");
      } else {
        items = String(o.itemsText || "").replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
      }
      var when = "";
      try { when = o.at ? A.fmtDateTimeNum(o.at) : (o.at || ""); } catch (e) { when = o.at || ""; }
      var totalVal = "";
      if (o.total != null && o.total !== "") {
        var nTot = Number(o.total);
        totalVal = isFinite(nTot) ? nTot : String(o.total);
      }
      rows.push([
        String(o.id || ""),
        String(when || ""),
        String(stLabel || st || ""),
        String(o.name || ""),
        String(o.phone || ""),
        String(o.area || ""),
        totalVal,
        String(A.paidLabel ? A.paidLabel(o) : (A.payText ? A.payText(o) : "")),
        String(items || "")
      ]);
      count++;
    });
    if (count === 0) {
      A.setMsg("orderStatus", A.t("exportNone") || "");
      return;
    }
    if (A.downloadXlsx) A.downloadXlsx("naqa-orders.xlsx", rows, ar ? "الطلبات" : "Orders");
    if (A.downloadCsv) A.downloadCsv("naqa-orders.csv", rows);
    A.setMsg("orderStatus", hasSel ? (A.t("exportOkSel") || A.t("exportOk")) : A.t("exportOk"));
  };

  A.importOrdersCsv = function (file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var text = String(reader.result || "");
        var table = A.parseCsv ? A.parseCsv(text) : null;
        if (!table || !table.length) {
          A.setMsg("orderStatus", A.t("importFail"));
          return;
        }
        var header = (table[0] || []).map(function (h) { return String(h || "").toLowerCase().trim(); });
        var idx = function (name) { return header.indexOf(name); };
        var idI = idx("id"), atI = idx("at"), stI = idx("status"), nameI = idx("name"), phoneI = idx("phone"), areaI = idx("area"), totalI = idx("total");
        if (idI < 0) {
          A.setMsg("orderStatus", A.t("importFail"));
          return;
        }
        var by = {};
        (A.orders || []).forEach(function (o) { if (o && o.id) by[o.id] = o; });
        for (var r = 1; r < table.length; r++) {
          var row = table[r] || [];
          var id = String(row[idI] || "").trim();
          if (!id) continue;
          var cur = by[id] || { id: id };
          if (atI >= 0 && row[atI]) cur.at = row[atI];
          if (stI >= 0 && row[stI]) cur.status = A.normalizeStatus(row[stI]);
          if (nameI >= 0) cur.name = row[nameI] || cur.name || "";
          if (phoneI >= 0) cur.phone = row[phoneI] || cur.phone || "";
          if (areaI >= 0) cur.area = row[areaI] || cur.area || "";
          if (totalI >= 0 && row[totalI] !== "" && row[totalI] != null) cur.total = Number(row[totalI]);
          by[id] = cur;
        }
        A.orders = Object.keys(by).map(function (k) { return by[k]; });
        if (A.saveOrders) A.saveOrders();
        A.setMsg("orderStatus", A.t("importOk"));
        A.paintOrders();
      } catch (e) {
        A.setMsg("orderStatus", A.t("importFail"));
      }
    };
    reader.readAsText(file);
  };

  A.itemTaxView = function (it) {
    var qty = Math.max(1, Number(it && it.qty) || 1);
    var unit = Number(it && it.price);
    if (!isFinite(unit)) {
      var line0 = Number(it && it.line);
      unit = isFinite(line0) ? line0 / qty : 0;
    }
    var prod = null;
    if (A.products && it && (it.id != null || it.sku)) {
      prod = A.products.find(function (p) {
        return (it.id != null && String(p.id) === String(it.id)) || (it.sku && p.sku && String(p.sku) === String(it.sku));
      }) || null;
    }
    var merged = prod && A.merged ? A.merged(prod) : (prod || {});
    var was = Number(it && it.was != null ? it.was : merged.was);
    var mode = (it && it.taxMode) || merged.taxMode || "vat5";
    var custom = it && it.taxCustom != null ? Number(it.taxCustom) : Number(merged.taxCustom);
    var rate = 0.05;
    var mark = "5%";
    if (mode === "exempt") { rate = 0; mark = "0%"; }
    else if (mode === "custom" && isFinite(custom) && custom >= 0) {
      rate = custom / 100;
      mark = (Math.round(custom * 10) / 10).toString().replace(/\.0$/, "") + "%";
    }
    var off = 0;
    if (isFinite(was) && was > unit + 0.0005) off = Math.round((was - unit) / was * 100);
    var paid = unit * qty;
    var tax = rate <= 0 ? 0 : paid * rate / (1 + rate);
    return { qty: qty, unit: unit, was: was, off: off, tax: tax, mark: mark };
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
    if (!(o.items && o.items.length) && o.subtotal != null) paid = Number(o.subtotal) || 0;
    var del = o.delivery != null ? Number(o.delivery) : 0;
    var cod = o.codFee != null ? Number(o.codFee) : 0;
    if (!isFinite(del)) del = 0;
    if (!isFinite(cod)) cod = 0;
    var grand = o.total != null ? Number(o.total) : (paid + del + cod);
    return {
      paid: paid,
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

  A.ensureOrdersTools = function () {
    var tools = document.getElementById("ordersTools");
    if (!tools) return;
    if (!tools._ready) {
      tools._ready = true;
      tools.addEventListener("change", function (e) {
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
          return;
        }
      });
      tools.addEventListener("click", function (e) {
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
        if (t.id === "exportPickExcel") {
          if (pop) pop.hidden = true;
          A.exportOrdersCsv();
          return;
        }
        if (t.id === "exportPickPdf") {
          if (pop) pop.hidden = true;
          A.printOrdersPdf();
        }
      });
    }
      if (!A._exportPopBound) {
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
    /* ابني الأدوات مرة واحدة فقط — إلا إذا ناقص زر PDF (نسخة قديمة) */
    /* لو كنا في المالية واستبدلنا الأدوات — أعد بناء أدوات الطلبات */
    if (tools.querySelector("#ordersToolsPanel") && !tools.querySelector("#financeToolsPanel")) {
      A.syncExportLabel();
      return;
    }
    var from = A.orderDateFrom || "";
    var to = A.orderDateTo || "";
    tools.innerHTML =
      '<div class="orders-filter-inline" id="ordersToolsPanel">'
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
      + '</div></div>'
      + '</div>';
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
    /* حافظ على التحديد فقط للطلبات الظاهرة حالياً */
    (function () {
      var keep = {};
      var filtered = A.getFilteredOrders ? A.getFilteredOrders() : (A.orders || []);
      var ids = {};
      filtered.forEach(function (o) { if (o && o.id) ids[o.id] = true; });
      Object.keys(A.selectedOrderIds || {}).forEach(function (k) {
        if (A.selectedOrderIds[k] && ids[k]) keep[k] = true;
      });
      A.selectedOrderIds = keep;
    })();
    var box = document.getElementById("ordersList");
    if (!box) return;
    var list = A.orders.filter(function (o) {
      if (A.ordersInRange && !A.ordersInRange(o.at)) return false;
      if (!(A.orderFilter === "all" || A.normalizeStatus(o.status) === A.orderFilter)) return false;
      var q = String(A.orderQuery || "").trim().toLowerCase();
      if (!q) return true;
      var bits = [o.id, o.name, o.phone, o.city, o.area, o.address, o.note];
      (o.items || []).forEach(function (it) { bits.push(it.name, it.nameAr, it.sku); });
      return bits.join(" ").toLowerCase().indexOf(q) >= 0;
    });
    if (!A.orders.length) {
      box.innerHTML = '<p class="note">' + A.t("o_empty") + '</p>';
      try { A.syncExportLabel(); } catch (e0) {}
      return;
    }
    if (!list.length) {
      var emptyF = A.t("o_emptyFilter") || "";
      box.innerHTML = emptyF ? ('<p class="note">' + emptyF + '</p>') : "";
      try { A.syncExportLabel(); } catch (e0b) {}
      return;
    }
    var cardHtml = function (o) {
      var st = A.normalizeStatus(o.status);
      var items = "";
      if (Array.isArray(o.items) && o.items.length) {
        items = '<ul class="items">' + o.items.map(function (it) {
          var name = (A.lang === "en" ? (it.nameEn || it.name || it.nameAr) : (it.nameAr || it.name || it.nameEn)) || "";
          var tax = A.itemTaxView(it);
          var thumb = it.img ? ('<img src="' + A.esc(it.img) + '" alt="" class="line-thumb">') : "";
          var money = function (n) { return A.esc(A.fmtMoney(n)); };
          var priceBit = "";
          if (tax.off > 0) {
            priceBit = '<s class="price-was">' + money(tax.was) + '</s>'
              + '<b class="off-mark">−' + tax.off + '%</b>'
              + '<span>' + money(tax.unit) + '</span>';
          } else {
            priceBit = '<span>' + money(tax.unit) + '</span>';
          }
          return '<li class="line">' + thumb + '<div class="line-main"><strong>' + A.esc(name) + '</strong>'
            + '<div class="line-meta">' + priceBit + '<span class="line-qty">×' + A.esc(tax.qty) + '</span>'
            + '<span class="tax-mark">' + A.esc(tax.mark) + '</span>'
            + '<span class="tax-amt">' + money(tax.tax) + '</span></div></div></li>';
        }).join("") + "</ul>";
      } else if (o.itemsText) {
        items = '<pre class="note" style="white-space:pre-wrap">' + A.esc(o.itemsText) + "</pre>";
      }
      var when = "";
      try {
        when = o.at ? A.fmtDateNum(o.at) : "";
      } catch (e) { when = o.at || ""; }
      var phoneDigits = String(o.phone || "").replace(/\D/g, "").replace(/^00/, "");
      var statusPick = '<select class="status-one ' + A.esc(st) + '" data-st-pick data-oid="' + A.esc(o.id) + '" aria-label="' + A.esc(A.t("statusTo")) + '">'
        + A.STATUS_ORDER.map(function (k) {
          return '<option value="' + k + '"' + (st === k ? " selected" : "") + '>' + A.esc(A.statusLabel(k)) + '</option>';
        }).join("") + '</select>';
      var open = A.openOrderIds && A.openOrderIds[o.id];
      var sums = A.orderTotals(o);
      var tot = A.fmtMoney(sums.grand) + " " + A.t("omr");
      var totRows = "";
      totRows += '<div class="tot-row"><span>' + A.t("o_preTax") + '</span><b>' + A.esc(A.fmtMoney(sums.beforeTax)) + '</b></div>';
      if (sums.discount > 0.0005) {
        totRows += '<div class="tot-row disc"><span>' + A.t("o_disc") + '</span><b>−' + A.esc(A.fmtMoney(sums.discount)) + '</b></div>';
      }
      if (sums.del > 0.0005) {
        totRows += '<div class="tot-row"><span>' + A.t("o_del") + '</span><b>' + A.esc(A.fmtMoney(sums.del)) + '</b></div>';
      }
      if (sums.cod > 0.0005) {
        totRows += '<div class="tot-row"><span>' + A.t("o_cod") + '</span><b>' + A.esc(A.fmtMoney(sums.cod)) + '</b></div>';
      }
      totRows += '<div class="tot-row grand"><span>' + A.t("o_grand") + '</span><b>' + A.esc(A.fmtMoney(sums.grand)) + ' ' + A.t("omr") + '</b></div>';
      var totals = '<div class="order-totals">' + totRows + '</div>';
      var picked = !!(A.selectedOrderIds && A.selectedOrderIds[o.id]);
      return '<article class="order" data-oid="' + A.esc(o.id) + '">'
        + '<div class="order-head">'
        + '<label class="order-pick-lab"><input type="checkbox" class="order-pick" data-oid="' + A.esc(o.id) + '"' + (picked ? " checked" : "") + ' aria-label="select"></label>'
        + '<button type="button" class="order-id" data-copy-id="' + A.esc(o.id) + '" title="' + A.esc(A.t("copied") || "نسخ") + '">' + A.esc(o.id) + '</button>'
        + '<button type="button" class="order-sum" data-open-order="' + A.esc(o.id) + '" aria-expanded="' + (open ? "true" : "false") + '">'
        + '<span class="order-when">' + A.esc(when) + '</span>'
        + '<b class="order-tot">' + A.esc(tot) + '</b>'
        + '</button>'
        + '<span class="pay-flag ' + (A.isOrderPaid && A.isOrderPaid(o) ? "on" : "off") + '">' + A.esc(A.paidLabel ? A.paidLabel(o) : "") + '</span>'
        + statusPick
        + '</div>'
        + '<div class="order-body"' + (open ? "" : " hidden") + '>'
        + "<small>" + A.esc(o.name || "—") + " · " + A.esc(o.phone || "—") + " · " + A.esc(o.area || "—") + "</small>"
        + "<small>" + A.esc(A.t("payLine")) + ": <b>" + A.esc(A.paidLabel ? A.paidLabel(o) : A.payText(o)) + "</b></small>"
        + (o.note ? ("<small>" + A.t("note") + ": " + A.esc(o.note) + "</small>") : "")
        + items
        + totals
        + '<div class="actions">'
        + (A.payState(o) === "pending" ? ('<button type="button" class="mini" data-pay="' + A.esc(o.id) + '">' + A.t("confirmPay") + '</button>') : "")
        + ('<button type="button" class="mini order-copy-btn" data-copy-id="' + A.esc(o.id) + '">' + A.esc(A.lang === "en" ? "Copy ID" : "نسخ الرقم") + '</button>')
        + (phoneDigits ? ('<button type="button" class="mini order-copy-btn" data-copy-phone="' + A.esc(phoneDigits) + '">' + A.esc(A.lang === "en" ? "Copy phone" : "نسخ الجوال") + '</button>') : "")
        + (phoneDigits ? ('<a class="mini" style="background:#25D366;display:inline-block;color:#fff;text-decoration:none;text-align:center" href="https://wa.me/' + A.esc(phoneDigits) + '" target="_blank" rel="noopener">' + A.t("wa") + '</a>') : "")
        + (st !== "cancel" ? (
            '<button type="button" class="mini hold-cancel" data-hold-cancel="' + A.esc(o.id) + '" aria-label="' + A.esc(A.lang === "en" ? "Hold to cancel" : "اضغطي مطوّلاً للإلغاء") + '">'
            + '<span class="hold-fill" aria-hidden="true"></span>'
            + '<span class="hold-label">' + A.esc(A.lang === "en" ? "Hold to cancel" : "اضغطي مطوّلاً للإلغاء") + '</span>'
            + '</button>'
          ) : "")
        + '</div></div></article>';
    };
    list.sort(function (a, b) { return String(b.at || "").localeCompare(String(a.at || "")); });
    /* pagination — same control as products */
    var per = 50;
    var total = list.length;
    var pages = Math.max(1, Math.ceil(total / per) || 1);
    var page = A.orderPage || 1;
    if (page > pages) page = pages;
    if (page < 1) page = 1;
    A.orderPage = page;
    var slice = list.slice((page - 1) * per, page * per);
    var pager = "";
    if (total > 0) {
      pager = '<div class="pager naqa-pager" id="ordPager" role="navigation" aria-label="pages">'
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
    box.innerHTML = slice.map(cardHtml).join("") + pager;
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
