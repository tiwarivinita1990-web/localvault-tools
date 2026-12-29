window.LocalVault = window.LocalVault || {};

(function (LV) {
  const SCRIPT_DIR =
    typeof document !== 'undefined' && document.currentScript && document.currentScript.src
      ? new URL('.', document.currentScript.src).href
      : new URL('./assets/js/', window.location.href).href;
  const VENDOR_DIR = new URL('../vendor/', SCRIPT_DIR).href;

  function esc(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function reconstructLines(items) {
    if (!Array.isArray(items) || items.length === 0) return [];
    const rows = [];
    for (const item of items) {
      const s = String(item?.str || '').replace(/\s+/g, ' ').trim();
      if (!s) continue;
      const t = Array.isArray(item.transform) ? item.transform : [1, 0, 0, 1, 0, 0];
      const x = Number(t[4]) || 0;
      const y = Number(t[5]) || 0;
      let row = rows.find((r) => Math.abs(r.y - y) <= 3.5);
      if (!row) {
        row = { y, cells: [] };
        rows.push(row);
      }
      row.cells.push({ x, str: s });
    }
    rows.sort((a, b) => b.y - a.y);
    return rows
      .map((r) => {
        r.cells.sort((a, b) => a.x - b.x);
        return r.cells.map((c) => c.str).join('  ').trim();
      })
      .filter(Boolean);
  }

  LV.parseLocalPdfEntities = function (rawText) {
    const text = String(rawText || '');
    const pans = [...new Set(text.match(/\b[A-Z]{5}[0-9]{4}[A-Z]\b/g) || [])];
    const gstins = [...new Set(text.match(/\b\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]\b/g) || [])];
    const emails = [...new Set(text.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || [])];
    const upis = emails.filter((e) => /@(?:okaxis|okicici|okhdfcbank|oksbi|ybl|ibl|axl|paytm|upi)\b/i.test(e));
    const dates = [...new Set(text.match(/\b\d{1,2}[-/]\d{1,2}[-/]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b/g) || [])].slice(0, 15);
    const amounts = [...new Set(text.match(/(?:₹|Rs\.?|INR)\s*\d[\d,]*(?:\.\d{1,2})?|\b\d{1,3}(?:,\d{2,3})+\.\d{2}\b/gi) || [])].slice(0, 20);

    const keyLines = [];
    const labelRegex = /\b(?:basic\s*(?:salary|pay)|gross\s*(?:salary|earnings?|pay|total)|net\s*(?:pay|salary|payable)|hra|tds|income\s*tax|total\s*amount|grand\s*total|invoice\s*no|cgpa|total\s*marks|score)\b/i;
    for (const line of text.split('\n')) {
      const trimmed = line.trim();
      if (trimmed && labelRegex.test(trimmed) && keyLines.length < 20) {
        keyLines.push(trimmed);
      }
    }

    return {
      pans,
      gstins,
      emails,
      upis,
      dates,
      amounts,
      keyLines,
      wordCount: text.trim() ? text.trim().split(/\s+/).length : 0,
    };
  };

  let cachedPdfjs = null;
  async function getPdfJs() {
    if (cachedPdfjs) return cachedPdfjs;
    const mod = await import(`${VENDOR_DIR}pdf.min.mjs`);
    if (mod.GlobalWorkerOptions) {
      mod.GlobalWorkerOptions.workerSrc = `${VENDOR_DIR}pdf.worker.min.mjs`;
    }
    cachedPdfjs = mod;
    return mod;
  }

  LV.initPdfExtractor = function () {
    const dropzone = document.getElementById('extract-dropzone');
    const fileInput = document.getElementById('extract-file-input');
    const folderInput = document.getElementById('extract-folder-input');
    const pwdInput = document.getElementById('extract-pdf-password');
    const textOutput = document.getElementById('extract-text-output');
    const entitiesBox = document.getElementById('extract-entities-box');
    const statusEl = document.getElementById('extract-status');

    const statPages = document.getElementById('extract-stat-pages');
    const statWords = document.getElementById('extract-stat-words');
    const statAmounts = document.getElementById('extract-stat-amounts');
    const statIds = document.getElementById('extract-stat-ids');

    const copyBtn = document.getElementById('extract-copy-btn');
    const txtBtn = document.getElementById('extract-txt-btn');
    const jsonBtn = document.getElementById('extract-json-btn');
    const toInvoiceBtn = document.getElementById('extract-to-invoice-btn');

    if (!dropzone || !fileInput) return;

    let lastExtractPayload = null;

    async function processPdfFiles(files) {
      const pdfs = Array.from(files || []).filter(
        (f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)
      );
      if (!pdfs.length) {
        LV.setStatus(statusEl, 'error', 'No PDF files selected. Please pick one or more .pdf files from your system.');
        return;
      }

      LV.setStatus(statusEl, 'warn', `Extracting text & data locally from ${pdfs.length} PDF file(s)...`);
      try {
        const pdfjs = await getPdfJs();
        const password = (pwdInput?.value || '').trim();
        const combinedChunks = [];
        const fileSummaries = [];
        let totalPages = 0;

        for (const f of pdfs) {
          const buf = await LV.readFileAsArrayBuffer(f);
          const task = pdfjs.getDocument({
            data: new Uint8Array(buf),
            password: password || undefined,
            standardFontDataUrl: `${VENDOR_DIR}standard_fonts/`,
          });
          const pdf = await task.promise;
          totalPages += pdf.numPages;

          const pageRows = [];
          for (let p = 1; p <= pdf.numPages; p++) {
            const page = await pdf.getPage(p);
            const tc = await page.getTextContent();
            const lines = reconstructLines(tc.items || []);
            if (lines.length) {
              pageRows.push(`--- ${f.name} (Page ${p}/${pdf.numPages}) ---\n` + lines.join('\n'));
            }
          }
          const fileText = pageRows.join('\n\n');
          combinedChunks.push(fileText);
          fileSummaries.push({
            fileName: f.name,
            pages: pdf.numPages,
            sizeBytes: f.size,
            entities: LV.parseLocalPdfEntities(fileText),
            text: fileText,
          });
        }

        const fullText = combinedChunks.join('\n\n').trim();
        if (!fullText) {
          LV.setStatus(statusEl, 'warn', 'Loaded PDF(s) cleanly, but no embedded selectable text was found (may be a pure image scan).');
          return;
        }

        const entities = LV.parseLocalPdfEntities(fullText);
        lastExtractPayload = {
          extractedAt: new Date().toISOString(),
          fileCount: pdfs.length,
          totalPages,
          entities,
          files: fileSummaries,
        };

        textOutput.value = fullText;
        statPages.textContent = String(totalPages);
        statWords.textContent = String(entities.wordCount);
        statAmounts.textContent = String(entities.amounts.length);
        statIds.textContent = String(entities.pans.length + entities.gstins.length);

        const chips = [];
        if (entities.pans.length) chips.push(`<p><strong>PANs:</strong> <span class="mono">${esc(entities.pans.join(', '))}</span></p>`);
        if (entities.gstins.length) chips.push(`<p><strong>GSTINs:</strong> <span class="mono">${esc(entities.gstins.join(', '))}</span></p>`);
        if (entities.upis.length) chips.push(`<p><strong>UPI IDs:</strong> <span class="mono">${esc(entities.upis.join(', '))}</span></p>`);
        if (entities.dates.length) chips.push(`<p><strong>Dates:</strong> <span class="mono">${esc(entities.dates.slice(0, 8).join(', '))}</span></p>`);
        if (entities.amounts.length) chips.push(`<p><strong>Detected ₹ Amounts:</strong> <span class="mono">${esc(entities.amounts.slice(0, 10).join(' | '))}</span></p>`);
        if (entities.keyLines.length) {
          chips.push(`<div style="margin-top:8px;"><strong>Detected Key Fields (Salary / Marks / Invoice):</strong><ul style="margin:6px 0 0;padding-left:18px;font-size:12.5px;">${entities.keyLines.map((l) => `<li class="mono">${esc(l)}</li>`).join('')}</ul></div>`);
        }

        entitiesBox.innerHTML = chips.length
          ? chips.join('')
          : '<div class="empty-state">Text extracted cleanly on the left. No standard PAN/GSTIN/₹ patterns matched.</div>';

        copyBtn.disabled = false;
        txtBtn.disabled = false;
        jsonBtn.disabled = false;
        if (toInvoiceBtn) toInvoiceBtn.disabled = false;

        LV.setStatus(statusEl, 'ok', `Extracted ${totalPages} page(s) (${entities.wordCount} words) from ${pdfs.length} local PDF(s) cleanly in browser RAM.`);
      } catch (err) {
        const msg = String(err?.message || err);
        if (msg.toLowerCase().includes('password')) {
          LV.setStatus(statusEl, 'error', 'PDF is password-protected. Enter the PDF Password above and re-select the file.');
        } else {
          LV.setStatus(statusEl, 'error', 'Failed to extract PDF: ' + msg);
        }
      }
    }

    LV.bindDropzone(dropzone, fileInput, processPdfFiles);

    if (folderInput) {
      folderInput.addEventListener('change', () => {
        if (folderInput.files && folderInput.files.length) {
          processPdfFiles(folderInput.files);
          folderInput.value = '';
        }
      });
    }

    copyBtn?.addEventListener('click', async () => {
      if (!textOutput.value) return;
      try {
        await navigator.clipboard.writeText(textOutput.value);
        LV.setStatus(statusEl, 'ok', 'Copied extracted PDF text to clipboard.');
      } catch (_) {
        textOutput.select();
        document.execCommand('copy');
        LV.setStatus(statusEl, 'ok', 'Text selected & copied.');
      }
    });

    txtBtn?.addEventListener('click', () => {
      if (!textOutput.value) return;
      LV.downloadBlob(new Blob([textOutput.value], { type: 'text/plain;charset=utf-8' }), 'localvault-extracted-text.txt');
    });

    jsonBtn?.addEventListener('click', () => {
      if (!lastExtractPayload) return;
      LV.downloadBlob(
        new Blob([JSON.stringify(lastExtractPayload, null, 2)], { type: 'application/json' }),
        'localvault-extracted-data.json'
      );
    });

    toInvoiceBtn?.addEventListener('click', () => {
      if (!lastExtractPayload) return;
      const e = lastExtractPayload.entities;
      const gstinEl = document.getElementById('inv-gstin');
      const upiEl = document.getElementById('inv-upi');
      const dateEl = document.getElementById('inv-date');
      if (gstinEl && e.gstins[0]) gstinEl.value = e.gstins[0];
      if (upiEl && e.upis[0]) upiEl.value = e.upis[0];
      if (dateEl && e.dates[0] && /^\d{4}-\d{2}-\d{2}$/.test(e.dates[0])) dateEl.value = e.dates[0];
      LV.activateToolTab('doc-gen');
      const docInvoiceBtn = document.getElementById('doc-mode-invoice');
      if (docInvoiceBtn) docInvoiceBtn.click();
      gstinEl?.dispatchEvent(new Event('input'));
      LV.setStatus(statusEl, 'ok', 'Detected GSTIN / UPI / metadata sent to Document Studio.');
    });
  };
})(window.LocalVault);
