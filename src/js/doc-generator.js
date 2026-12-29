(function (LV) {
  const CURRENCY_META = {
    INR: { html: '₹', pdf: 'Rs. ' },
    USD: { html: '$', pdf: '$' },
    EUR: { html: '€', pdf: 'EUR ' },
    GBP: { html: '£', pdf: 'GBP ' }
  };

  function formatMoney(val, currency, forPdf) {
    const meta = CURRENCY_META[currency] || CURRENCY_META.INR;
    const prefix = forPdf ? meta.pdf : meta.html;
    return prefix + Number(val || 0).toLocaleString('en-IN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
  }

  function renderQrToCanvas(canvas, text, size) {
    if (!window.qrcode || !canvas || !text) return false;
    const qr = window.qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    const count = qr.getModuleCount();
    const pad = 16;
    const cell = Math.max(2, Math.floor((size - pad * 2) / count));
    const realSize = count * cell + pad * 2;
    canvas.width = realSize;
    canvas.height = realSize;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, realSize, realSize);
    ctx.fillStyle = '#111315';
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (qr.isDark(r, c)) {
          ctx.fillRect(pad + c * cell, pad + r * cell, cell, cell);
        }
      }
    }
    return true;
  }

  function canvasToPngUint8Array(canvas) {
    const dataUrl = canvas.toDataURL('image/png');
    const b64 = dataUrl.split(',')[1];
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  }

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  LV.initDocGenerator = function () {
    const container = document.getElementById('doc-gen-root');
    if (!container) return;

    const modeButtons = document.querySelectorAll('[data-doc-mode]');
    const invoiceSub = document.getElementById('doc-sub-invoice');
    const hraSub = document.getElementById('doc-sub-hra');
    const qrSub = document.getElementById('doc-sub-qr');
    const examSub = document.getElementById('doc-sub-exam');

    // Invoice controls
    const invCurrency = document.getElementById('inv-currency');
    const invTaxMode = document.getElementById('inv-tax-mode');
    const invTaxRate = document.getElementById('inv-tax-rate');
    const invSeller = document.getElementById('inv-seller');
    const invGstin = document.getElementById('inv-gstin');
    const invClient = document.getElementById('inv-client');
    const invNum = document.getElementById('inv-number');
    const invDate = document.getElementById('inv-date');
    const invUpi = document.getElementById('inv-upi');
    const invItemsWrap = document.getElementById('inv-items-wrap');
    const invAddRowBtn = document.getElementById('inv-add-item');
    const invDownloadBtn = document.getElementById('inv-download-btn');
    const invPreviewEl = document.getElementById('inv-paper-preview');

    // HRA controls
    const hraTenant = document.getElementById('hra-tenant');
    const hraLandlord = document.getElementById('hra-landlord');
    const hraPan = document.getElementById('hra-pan');
    const hraAddress = document.getElementById('hra-address');
    const hraRent = document.getElementById('hra-rent');
    const hraPeriod = document.getElementById('hra-period');
    const hraMonths = document.getElementById('hra-months');
    const hraPanWarn = document.getElementById('hra-pan-warn');
    const hraPreviewEl = document.getElementById('hra-paper-preview');
    const hraDownloadBtn = document.getElementById('hra-download-btn');

    // QR controls
    const qrType = document.getElementById('qr-type');
    const qrUpiId = document.getElementById('qr-upi-id');
    const qrPayee = document.getElementById('qr-payee');
    const qrAmount = document.getElementById('qr-amount');
    const qrUrlText = document.getElementById('qr-url-text');
    const qrUpiGroup = document.getElementById('qr-upi-fields');
    const qrUrlGroup = document.getElementById('qr-url-fields');
    const qrCanvas = document.getElementById('qr-preview-canvas');
    const qrCaption = document.getElementById('qr-preview-caption');
    const qrDownloadBtn = document.getElementById('qr-download-btn');

    let invoiceItems = [
      { desc: 'Web App Design & Development', qty: 1, rate: 25000 },
      { desc: 'Technical SEO & Deployment Setup', qty: 1, rate: 5000 }
    ];

    function switchDocMode(mode) {
      modeButtons.forEach((b) => b.classList.toggle('is-active', b.getAttribute('data-doc-mode') === mode));
      if (invoiceSub) invoiceSub.style.display = mode === 'invoice' ? 'grid' : 'none';
      if (hraSub) hraSub.style.display = mode === 'hra' ? 'grid' : 'none';
      if (qrSub) qrSub.style.display = mode === 'qr' ? 'grid' : 'none';
      if (examSub) examSub.style.display = mode === 'exam' ? 'grid' : 'none';
    }

    modeButtons.forEach((btn) => {
      btn.addEventListener('click', () => switchDocMode(btn.getAttribute('data-doc-mode')));
    });

    /* ----- INVOICE LOGIC ----- */
    function computeInvoiceTotals() {
      const subtotal = invoiceItems.reduce((sum, it) => sum + (Number(it.qty) || 0) * (Number(it.rate) || 0), 0);
      const rate = Math.max(0, parseFloat(invTaxRate.value) || 0);
      const mode = invTaxMode.value;
      const taxAmount = mode === 'none' ? 0 : (subtotal * rate) / 100;
      const grandTotal = subtotal + taxAmount;
      return { subtotal, rate, mode, taxAmount, grandTotal };
    }

    function renderInvoiceItemInputs() {
      invItemsWrap.innerHTML = '';
      invoiceItems.forEach((item, idx) => {
        const row = document.createElement('div');
        row.className = 'line-item-row';

        const descIn = document.createElement('input');
        descIn.type = 'text';
        descIn.className = 'input';
        descIn.placeholder = 'Service or item';
        descIn.value = item.desc;
        descIn.addEventListener('input', () => {
          invoiceItems[idx].desc = descIn.value;
          renderInvoicePreview();
        });

        const qtyIn = document.createElement('input');
        qtyIn.type = 'number';
        qtyIn.min = '1';
        qtyIn.className = 'input';
        qtyIn.value = item.qty;
        qtyIn.addEventListener('input', () => {
          invoiceItems[idx].qty = parseFloat(qtyIn.value) || 0;
          renderInvoicePreview();
        });

        const rateIn = document.createElement('input');
        rateIn.type = 'number';
        rateIn.min = '0';
        rateIn.className = 'input';
        rateIn.value = item.rate;
        rateIn.addEventListener('input', () => {
          invoiceItems[idx].rate = parseFloat(rateIn.value) || 0;
          renderInvoicePreview();
        });

        const delBtn = document.createElement('button');
        delBtn.type = 'button';
        delBtn.className = 'btn btn-secondary btn-sm';
        delBtn.textContent = '×';
        delBtn.disabled = invoiceItems.length <= 1;
        delBtn.addEventListener('click', () => {
          invoiceItems.splice(idx, 1);
          renderInvoiceItemInputs();
          renderInvoicePreview();
        });

        row.append(descIn, qtyIn, rateIn, delBtn);
        invItemsWrap.appendChild(row);
      });
    }

    function getInvoiceUpiUri(grandTotal) {
      const pa = invUpi.value.trim();
      if (!pa || invCurrency.value !== 'INR') return '';
      const pn = encodeURIComponent(invSeller.value.trim() || 'Merchant');
      return `upi://pay?pa=${encodeURIComponent(pa)}&pn=${pn}&am=${grandTotal.toFixed(2)}&cu=INR`;
    }

    function renderInvoicePreview() {
      const cur = invCurrency.value;
      const { subtotal, rate, mode, taxAmount, grandTotal } = computeInvoiceTotals();
      const upiUri = getInvoiceUpiUri(grandTotal);

      let taxLines = '';
      if (mode === 'cgst-sgst' && rate > 0) {
        taxLines = `
          <tr><td colspan="3">CGST (${(rate / 2).toFixed(1)}%)</td><td class="num">${formatMoney(taxAmount / 2, cur, false)}</td></tr>
          <tr><td colspan="3">SGST (${(rate / 2).toFixed(1)}%)</td><td class="num">${formatMoney(taxAmount / 2, cur, false)}</td></tr>
        `;
      } else if (mode === 'igst' && rate > 0) {
        taxLines = `<tr><td colspan="3">IGST (${rate}%)</td><td class="num">${formatMoney(taxAmount, cur, false)}</td></tr>`;
      }

      invPreviewEl.innerHTML = `
        <div class="paper-head">
          <div>
            <h3 class="paper-title">${esc(invSeller.value || 'Your Business Name')}</h3>
            ${invGstin.value.trim() ? `<div class="mono" style="font-size:11.5px;color:#525866;">Tax ID / GSTIN: ${esc(invGstin.value)}</div>` : ''}
          </div>
          <div style="text-align:right;">
            <div style="font-weight:800;letter-spacing:0.06em;font-size:12px;">TAX INVOICE</div>
            <div class="mono" style="font-size:12px;">#${esc(invNum.value || 'INV-001')}</div>
            <div style="font-size:11.5px;color:#525866;">Date: ${esc(invDate.value || '2026-12-27')}</div>
          </div>
        </div>
        <div style="margin-bottom:10px;">
          <span style="font-size:11px;text-transform:uppercase;color:#6B7280;font-weight:700;">Bill To</span><br>
          <strong>${esc(invClient.value || 'Client Name / Company')}</strong>
        </div>
        <table class="paper-table">
          <thead>
            <tr><th>Description</th><th class="num">Qty</th><th class="num">Rate</th><th class="num">Amount</th></tr>
          </thead>
          <tbody>
            ${invoiceItems
              .map((it) => {
                const lineTotal = (Number(it.qty) || 0) * (Number(it.rate) || 0);
                return `<tr><td>${esc(it.desc)}</td><td class="num">${it.qty}</td><td class="num">${formatMoney(it.rate, cur, false)}</td><td class="num">${formatMoney(lineTotal, cur, false)}</td></tr>`;
              })
              .join('')}
            <tr><td colspan="3"><strong>Subtotal</strong></td><td class="num">${formatMoney(subtotal, cur, false)}</td></tr>
            ${taxLines}
            <tr><td colspan="3"><strong>Total Due</strong></td><td class="num"><strong>${formatMoney(grandTotal, cur, false)}</strong></td></tr>
          </tbody>
        </table>
        <div class="paper-footer">
          <div style="font-size:11.5px;color:#525866;">
            Generated locally via LocalVault Tools.<br>
            ${upiUri ? `Scan QR with any UPI app (${esc(invUpi.value)})` : 'Payment due as per agreed terms.'}
          </div>
          ${upiUri ? '<canvas id="inv-inline-qr" width="84" height="84" style="border:1px solid #E4DFD5;border-radius:4px;"></canvas>' : ''}
        </div>
      `;

      if (upiUri) {
        const inlineQr = document.getElementById('inv-inline-qr');
        renderQrToCanvas(inlineQr, upiUri, 110);
      }
    }

    invAddRowBtn.addEventListener('click', () => {
      invoiceItems.push({ desc: 'Consulting Service', qty: 1, rate: 2000 });
      renderInvoiceItemInputs();
      renderInvoicePreview();
    });

    [invCurrency, invTaxMode, invTaxRate, invSeller, invGstin, invClient, invNum, invDate, invUpi].forEach((el) => {
      if (el) el.addEventListener('input', renderInvoicePreview);
      if (el) el.addEventListener('change', renderInvoicePreview);
    });

    invDownloadBtn.addEventListener('click', async () => {
      const pdfDoc = await window.PDFLib.PDFDocument.create();
      const page = pdfDoc.addPage([595.28, 841.89]);
      const font = await pdfDoc.embedFont(window.PDFLib.StandardFonts.Helvetica);
      const bold = await pdfDoc.embedFont(window.PDFLib.StandardFonts.HelveticaBold);
      const cur = invCurrency.value;
      const { subtotal, rate, mode, taxAmount, grandTotal } = computeInvoiceTotals();

      let y = 790;
      page.drawText(invSeller.value || 'Your Business Name', { x: 48, y, size: 18, font: bold });
      page.drawText('INVOICE', { x: 470, y, size: 18, font: bold });
      y -= 18;
      if (invGstin.value.trim()) {
        page.drawText(`Tax ID / GSTIN: ${invGstin.value.trim()}`, { x: 48, y, size: 10, font });
      }
      page.drawText(`Invoice #: ${invNum.value || 'INV-001'}`, { x: 430, y, size: 10, font });
      y -= 14;
      page.drawText(`Date: ${invDate.value || '2026-12-27'}`, { x: 430, y, size: 10, font });

      y -= 24;
      page.drawLine({ start: { x: 48, y }, end: { x: 547, y }, thickness: 1.5 });
      y -= 24;
      page.drawText('BILL TO:', { x: 48, y, size: 9, font: bold });
      y -= 15;
      page.drawText(invClient.value || 'Client Name', { x: 48, y, size: 12, font: bold });

      y -= 30;
      page.drawText('Description', { x: 48, y, size: 10, font: bold });
      page.drawText('Qty', { x: 340, y, size: 10, font: bold });
      page.drawText('Rate', { x: 400, y, size: 10, font: bold });
      page.drawText('Amount', { x: 485, y, size: 10, font: bold });
      y -= 8;
      page.drawLine({ start: { x: 48, y }, end: { x: 547, y }, thickness: 1 });
      y -= 18;

      for (const it of invoiceItems) {
        const lineAmt = (Number(it.qty) || 0) * (Number(it.rate) || 0);
        page.drawText(String(it.desc || '').slice(0, 48), { x: 48, y, size: 10, font });
        page.drawText(String(it.qty || 0), { x: 340, y, size: 10, font });
        page.drawText(formatMoney(it.rate, cur, true), { x: 395, y, size: 10, font });
        page.drawText(formatMoney(lineAmt, cur, true), { x: 475, y, size: 10, font });
        y -= 20;
      }

      y -= 8;
      page.drawLine({ start: { x: 320, y }, end: { x: 547, y }, thickness: 0.75 });
      y -= 18;
      page.drawText('Subtotal:', { x: 340, y, size: 10, font });
      page.drawText(formatMoney(subtotal, cur, true), { x: 475, y, size: 10, font });

      if (mode === 'cgst-sgst' && rate > 0) {
        y -= 16;
        page.drawText(`CGST (${(rate / 2).toFixed(1)}%):`, { x: 340, y, size: 10, font });
        page.drawText(formatMoney(taxAmount / 2, cur, true), { x: 475, y, size: 10, font });
        y -= 16;
        page.drawText(`SGST (${(rate / 2).toFixed(1)}%):`, { x: 340, y, size: 10, font });
        page.drawText(formatMoney(taxAmount / 2, cur, true), { x: 475, y, size: 10, font });
      } else if (mode === 'igst' && rate > 0) {
        y -= 16;
        page.drawText(`IGST (${rate}%):`, { x: 340, y, size: 10, font });
        page.drawText(formatMoney(taxAmount, cur, true), { x: 475, y, size: 10, font });
      }

      y -= 22;
      page.drawText('Total Due:', { x: 340, y, size: 12, font: bold });
      page.drawText(formatMoney(grandTotal, cur, true), { x: 470, y, size: 12, font: bold });

      const upiUri = getInvoiceUpiUri(grandTotal);
      if (upiUri) {
        const tmp = document.createElement('canvas');
        if (renderQrToCanvas(tmp, upiUri, 180)) {
          const qrPng = await pdfDoc.embedPng(canvasToPngUint8Array(tmp));
          page.drawImage(qrPng, { x: 48, y: Math.max(80, y - 95), width: 88, height: 88 });
          page.drawText(`UPI Pay: ${invUpi.value.trim()}`, { x: 48, y: Math.max(66, y - 109), size: 9, font });
        }
      }

      const bytes = await pdfDoc.save();
      LV.downloadBlob(new Blob([bytes], { type: 'application/pdf' }), `${(invNum.value || 'invoice').replace(/\s+/g, '-')}.pdf`);
    });

    /* ----- HRA RENT RECEIPT LOGIC ----- */
    function renderHraPreview() {
      const monthly = Math.max(0, parseFloat(hraRent.value) || 0);
      const months = Math.max(1, Math.min(12, parseInt(hraMonths.value, 10) || 1));
      const total = monthly * months;
      const annualized = monthly * 12;

      if (annualized > 100000 && !hraPan.value.trim()) {
        hraPanWarn.textContent = `Annualized rent is ₹${annualized.toLocaleString('en-IN')}/yr (> ₹1,00,000). Landlord PAN is generally required for HRA tax exemption.`;
        hraPanWarn.className = 'status-banner is-visible is-warn';
      } else if (hraPan.value.trim()) {
        hraPanWarn.textContent = `Landlord PAN included (${hraPan.value.trim().toUpperCase()}). Total receipt: ₹${total.toLocaleString('en-IN')}.`;
        hraPanWarn.className = 'status-banner is-visible is-ok';
      } else {
        hraPanWarn.className = 'status-banner';
      }

      hraPreviewEl.innerHTML = `
        <div class="paper-head">
          <div>
            <h3 class="paper-title">RENT RECEIPT</h3>
            <div style="font-size:12px;color:#525866;">House Rent Allowance (HRA) Claim</div>
          </div>
          <div style="text-align:right;">
            <div class="mono" style="font-weight:700;">Amount: ${formatMoney(total, 'INR', false)}</div>
            <div style="font-size:11.5px;color:#525866;">Period: ${esc(hraPeriod.value || 'Apr 2026 - Mar 2027')} (${months} mo)</div>
          </div>
        </div>
        <p style="line-height:1.7;margin:10px 0;">
          Received a sum of <strong>${formatMoney(total, 'INR', false)}</strong> (@ ${formatMoney(monthly, 'INR', false)}/month for ${months} month${months > 1 ? 's' : ''})
          from <strong>${esc(hraTenant.value || 'Tenant Name')}</strong> towards rent of residential property located at:<br>
          <em>${esc(hraAddress.value || 'Rented Property Address')}</em>.
        </p>
        <div class="paper-footer" style="margin-top:24px;padding-top:14px;border-top:1px dashed #CEC7B9;">
          <div>
            <div><strong>Landlord:</strong> ${esc(hraLandlord.value || 'Landlord Name')}</div>
            <div class="mono" style="font-size:12px;"><strong>Landlord PAN:</strong> ${esc((hraPan.value || 'Not Provided').toUpperCase())}</div>
          </div>
          <div style="text-align:right;font-size:11.5px;color:#525866;">
            Signature of Landlord<br>(Affix Revenue Stamp if cash > ₹5,000)
          </div>
        </div>
      `;
    }

    [hraTenant, hraLandlord, hraPan, hraAddress, hraRent, hraPeriod, hraMonths].forEach((el) => {
      if (el) el.addEventListener('input', renderHraPreview);
    });

    hraDownloadBtn.addEventListener('click', async () => {
      const monthly = Math.max(0, parseFloat(hraRent.value) || 0);
      const months = Math.max(1, Math.min(12, parseInt(hraMonths.value, 10) || 1));
      const total = monthly * months;

      const pdfDoc = await window.PDFLib.PDFDocument.create();
      const page = pdfDoc.addPage([595.28, 420]);
      const font = await pdfDoc.embedFont(window.PDFLib.StandardFonts.Helvetica);
      const bold = await pdfDoc.embedFont(window.PDFLib.StandardFonts.HelveticaBold);

      page.drawRectangle({ x: 36, y: 36, width: 523, height: 348, borderWidth: 1.2 });
      page.drawText('RENT RECEIPT (HRA EXEMPTION)', { x: 56, y: 344, size: 15, font: bold });
      page.drawText(`Total: ${formatMoney(total, 'INR', true)}`, { x: 400, y: 344, size: 13, font: bold });
      page.drawText(`Period: ${hraPeriod.value || 'Apr 2026 - Mar 2027'} (${months} months)`, { x: 56, y: 322, size: 10, font });
      page.drawLine({ start: { x: 56, y: 310 }, end: { x: 539, y: 310 }, thickness: 1 });

      const line1 = `Received a sum of ${formatMoney(total, 'INR', true)} (${formatMoney(monthly, 'INR', true)}/month x ${months})`;
      const line2 = `from ${hraTenant.value || 'Tenant Name'} towards rent of property at:`;
      const line3 = hraAddress.value || 'Residential Property Address';

      page.drawText(line1, { x: 56, y: 274, size: 11, font });
      page.drawText(line2, { x: 56, y: 254, size: 11, font });
      page.drawText(line3.slice(0, 78), { x: 56, y: 232, size: 11, font: bold });

      page.drawText(`Landlord Name: ${hraLandlord.value || 'Landlord Name'}`, { x: 56, y: 120, size: 10.5, font: bold });
      page.drawText(`Landlord PAN: ${(hraPan.value || 'N/A').toUpperCase()}`, { x: 56, y: 100, size: 10.5, font });
      page.drawText('Landlord Signature', { x: 410, y: 92, size: 10, font });
      page.drawLine({ start: { x: 395, y: 108 }, end: { x: 530, y: 108 }, thickness: 0.75 });

      const bytes = await pdfDoc.save();
      LV.downloadBlob(new Blob([bytes], { type: 'application/pdf' }), 'hra-rent-receipt.pdf');
    });

    /* ----- STANDALONE QR GENERATOR LOGIC ----- */
    function renderStandaloneQr() {
      const isUpi = qrType.value === 'upi';
      qrUpiGroup.style.display = isUpi ? 'grid' : 'none';
      qrUrlGroup.style.display = isUpi ? 'none' : 'grid';

      let payload = '';
      if (isUpi) {
        const pa = qrUpiId.value.trim();
        const pn = encodeURIComponent(qrPayee.value.trim() || 'Merchant');
        const am = parseFloat(qrAmount.value);
        payload = pa ? `upi://pay?pa=${encodeURIComponent(pa)}&pn=${pn}${am > 0 ? '&am=' + am.toFixed(2) : ''}&cu=INR` : '';
        qrCaption.textContent = pa ? `UPI ID: ${pa}${am > 0 ? ' • ₹' + am.toFixed(2) : ''}` : 'Enter a UPI ID to generate QR';
      } else {
        payload = qrUrlText.value.trim();
        qrCaption.textContent = payload || 'Enter URL or text to generate QR';
      }

      if (payload) {
        renderQrToCanvas(qrCanvas, payload, 360);
        qrDownloadBtn.disabled = false;
      } else {
        const ctx = qrCanvas.getContext('2d');
        ctx.clearRect(0, 0, qrCanvas.width, qrCanvas.height);
        qrDownloadBtn.disabled = true;
      }
    }

    [qrType, qrUpiId, qrPayee, qrAmount, qrUrlText].forEach((el) => {
      if (el) el.addEventListener('input', renderStandaloneQr);
      if (el) el.addEventListener('change', renderStandaloneQr);
    });

    qrDownloadBtn.addEventListener('click', () => {
      qrCanvas.toBlob((blob) => {
        if (blob) LV.downloadBlob(blob, qrType.value === 'upi' ? 'upi-payment-qr.png' : 'qr-code.png');
      }, 'image/png');
    });

    /* ----- EXAM NEGATIVE-MARKING & CUTOFF SCORE LOGIC ----- */
    const EXAM_PRESETS = {
      upsc: { label: 'UPSC CSE Prelims (GS-I)', totalQ: 100, pos: 2.0, neg: 0.6667, cutoff: 95 },
      jee: { label: 'NTA JEE Main (B.E./B.Tech)', totalQ: 75, pos: 4.0, neg: 1.0, cutoff: 93 },
      neet: { label: 'NTA NEET UG (Medical)', totalQ: 180, pos: 4.0, neg: 1.0, cutoff: 640 },
      'ssc-cgl': { label: 'SSC CGL Tier-I', totalQ: 100, pos: 2.0, neg: 0.5, cutoff: 145 },
      'ibps-po': { label: 'IBPS / SBI PO Prelims', totalQ: 100, pos: 1.0, neg: 0.25, cutoff: 58 },
      gate: { label: 'GATE 100-Mark (1M/2M Mix)', totalQ: 65, pos: 1.5385, neg: 0.5128, cutoff: 35 }
    };

    const examPreset = document.getElementById('exam-preset');
    const examName = document.getElementById('exam-name');
    const examTotalQ = document.getElementById('exam-total-q');
    const examCorrect = document.getElementById('exam-correct');
    const examWrong = document.getElementById('exam-wrong');
    const examPos = document.getElementById('exam-pos');
    const examNeg = document.getElementById('exam-neg');
    const examCutoff = document.getElementById('exam-cutoff');
    const examPreview = document.getElementById('exam-preview');
    const examDownloadBtn = document.getElementById('exam-download-btn');

    function applyExamPreset(key) {
      const p = EXAM_PRESETS[key];
      if (!p || !examTotalQ) return;
      examName.value = p.label;
      examTotalQ.value = String(p.totalQ);
      examPos.value = String(p.pos);
      examNeg.value = String(p.neg);
      examCutoff.value = String(p.cutoff);
      const sampleCorrect = Math.max(1, Math.round(p.totalQ * 0.62));
      const sampleWrong = Math.max(0, Math.min(p.totalQ - sampleCorrect, Math.round(p.totalQ * 0.16)));
      examCorrect.value = String(sampleCorrect);
      examWrong.value = String(sampleWrong);
    }

    function computeExamStats() {
      const totalQ = Math.max(1, parseInt(examTotalQ?.value, 10) || 100);
      const correct = Math.max(0, Math.min(totalQ, parseInt(examCorrect?.value, 10) || 0));
      const wrong = Math.max(0, Math.min(totalQ - correct, parseInt(examWrong?.value, 10) || 0));
      const unattempted = Math.max(0, totalQ - correct - wrong);
      const posMark = Math.max(0, parseFloat(examPos?.value) || 0);
      const negMark = Math.max(0, parseFloat(examNeg?.value) || 0);
      const cutoff = parseFloat(examCutoff?.value) || 0;

      const grossMarks = correct * posMark;
      const penaltyMarks = wrong * negMark;
      const netScore = grossMarks - penaltyMarks;
      const maxMarks = totalQ * posMark;
      const pct = maxMarks > 0 ? (netScore / maxMarks) * 100 : 0;
      const attempted = correct + wrong;
      const accuracy = attempted > 0 ? (correct / attempted) * 100 : 0;
      const cutoffDiff = netScore - cutoff;
      const qualified = netScore >= cutoff;

      return {
        title: (examName?.value || 'Competitive Exam Mock').trim(),
        totalQ,
        correct,
        wrong,
        unattempted,
        attempted,
        posMark,
        negMark,
        grossMarks,
        penaltyMarks,
        netScore,
        maxMarks,
        pct,
        accuracy,
        cutoff,
        cutoffDiff,
        qualified
      };
    }

    function renderExamPreview() {
      if (!examPreview) return;
      const s = computeExamStats();
      const statusColor = s.qualified ? '#0F766E' : '#B91C1C';
      const statusLabel = s.qualified ? `ABOVE CUTOFF (+${s.cutoffDiff.toFixed(2)})` : `BELOW CUTOFF (${s.cutoffDiff.toFixed(2)})`;
      examPreview.innerHTML = `
        <div class="paper-head">
          <div>
            <h3 class="paper-title">${esc(s.title)}</h3>
            <div style="font-size:11.5px;color:#525866;">Marking Scheme: +${s.posMark.toFixed(2)} correct / -${s.negMark.toFixed(2)} wrong</div>
          </div>
          <div style="text-align:right;">
            <div style="font-weight:800;font-size:12px;color:${statusColor};">${statusLabel}</div>
            <div class="mono" style="font-size:18px;font-weight:800;">${s.netScore.toFixed(2)} / ${s.maxMarks.toFixed(0)}</div>
          </div>
        </div>
        <table class="paper-table">
          <thead>
            <tr><th>Metric</th><th class="num">Count / Value</th><th class="num">Score Impact</th></tr>
          </thead>
          <tbody>
            <tr><td>Correct Answers</td><td class="num">${s.correct} Q</td><td class="num">+${s.grossMarks.toFixed(2)}</td></tr>
            <tr><td>Wrong Answers (Negative)</td><td class="num">${s.wrong} Q</td><td class="num">-${s.penaltyMarks.toFixed(2)}</td></tr>
            <tr><td>Unattempted Questions</td><td class="num">${s.unattempted} Q</td><td class="num">0.00</td></tr>
            <tr><td>Attempt Accuracy</td><td class="num">${s.accuracy.toFixed(1)}%</td><td class="num">${s.attempted}/${s.totalQ} Attempted</td></tr>
            <tr><td>Target Cutoff vs Score</td><td class="num">${s.cutoff.toFixed(2)}</td><td class="num">${s.pct.toFixed(1)}% of Max</td></tr>
            <tr class="paper-total"><td colspan="2">Net Final Score</td><td class="num">${s.netScore.toFixed(2)}</td></tr>
          </tbody>
        </table>
      `;
    }

    if (examPreset) {
      examPreset.addEventListener('change', () => {
        if (examPreset.value !== 'custom') applyExamPreset(examPreset.value);
        renderExamPreview();
      });
      [examName, examTotalQ, examCorrect, examWrong, examPos, examNeg, examCutoff].forEach((el) => {
        if (el) el.addEventListener('input', () => {
          if (el !== examName) examPreset.value = 'custom';
          renderExamPreview();
        });
      });
    }

    if (examDownloadBtn) {
      examDownloadBtn.addEventListener('click', async () => {
        const s = computeExamStats();
        const pdfDoc = await window.PDFLib.PDFDocument.create();
        const page = pdfDoc.addPage([595.28, 841.89]);
        const font = await pdfDoc.embedFont(window.PDFLib.StandardFonts.Helvetica);
        const bold = await pdfDoc.embedFont(window.PDFLib.StandardFonts.HelveticaBold);

        let y = 780;
        page.drawText('LOCALVAULT EXAM SCORECARD', { x: 54, y, size: 17, font: bold });
        y -= 24;
        page.drawText(`Exam: ${s.title.replace(/[^\x20-\x7E]/g, ' ')}`, { x: 54, y, size: 12, font: bold });
        y -= 18;
        page.drawText(`Scheme: +${s.posMark.toFixed(2)} per correct, -${s.negMark.toFixed(2)} per wrong | Total Q: ${s.totalQ}`, { x: 54, y, size: 10, font });
        y -= 18;
        page.drawLine({ start: { x: 54, y }, end: { x: 541, y }, thickness: 1 });
        y -= 28;

        const rows = [
          ['Correct Answers', `${s.correct} Q (+${s.grossMarks.toFixed(2)})`],
          ['Wrong Answers (Penalty)', `${s.wrong} Q (-${s.penaltyMarks.toFixed(2)})`],
          ['Unattempted Questions', `${s.unattempted} Q`],
          ['Attempted / Accuracy', `${s.attempted} / ${s.totalQ} (${s.accuracy.toFixed(1)}%)`],
          ['Percentage of Max Marks', `${s.pct.toFixed(2)}% (Max ${s.maxMarks.toFixed(0)})`],
          ['Target Cutoff Marks', `${s.cutoff.toFixed(2)} (${s.qualified ? 'QUALIFIED' : 'BELOW CUTOFF'} by ${Math.abs(s.cutoffDiff).toFixed(2)})`],
          ['NET FINAL SCORE', `${s.netScore.toFixed(2)} / ${s.maxMarks.toFixed(0)}`]
        ];

        for (let i = 0; i < rows.length; i += 1) {
          const [k, v] = rows[i];
          const f = i === rows.length - 1 ? bold : font;
          page.drawText(k, { x: 54, y, size: i === rows.length - 1 ? 12 : 11, font: f });
          page.drawText(v, { x: 300, y, size: i === rows.length - 1 ? 12 : 11, font: f });
          y -= 24;
        }

        page.drawText('Generated 100% locally in your browser via LocalVault Tools.', { x: 54, y: 72, size: 9, font });
        const bytes = await pdfDoc.save();
        LV.downloadBlob(new Blob([bytes], { type: 'application/pdf' }), 'exam-scorecard-summary.pdf');
      });
    }

    const preExamCfg = window.__PAGE_CONFIG__ || {};
    if (preExamCfg.tool === 'doc-gen' && preExamCfg.defaults && preExamCfg.defaults.examPreset && examPreset) {
      examPreset.value = preExamCfg.defaults.examPreset;
      applyExamPreset(preExamCfg.defaults.examPreset);
    }
    renderExamPreview();

    // Apply page config defaults
    const cfg = window.__PAGE_CONFIG__ || {};
    if (cfg.tool === 'doc-gen' && cfg.defaults) {
      if (cfg.defaults.currency) invCurrency.value = cfg.defaults.currency;
      if (cfg.defaults.taxMode) invTaxMode.value = cfg.defaults.taxMode;
      if (cfg.defaults.taxRate !== undefined) invTaxRate.value = cfg.defaults.taxRate;
      if (cfg.defaults.qrType) qrType.value = cfg.defaults.qrType;
      if (cfg.defaults.docMode) switchDocMode(cfg.defaults.docMode);
    } else {
      switchDocMode('invoice');
    }

    renderInvoiceItemInputs();
    renderInvoicePreview();
    renderHraPreview();
    renderStandaloneQr();
  };
})(window.LocalVault);
