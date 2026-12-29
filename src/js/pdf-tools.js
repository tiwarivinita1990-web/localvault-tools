(function (LV) {
  function parsePageRanges(rangeStr, totalPages) {
    const pages = new Set();
    const parts = (rangeStr || '').split(',').map((s) => s.trim()).filter(Boolean);
    for (const part of parts) {
      if (/^\d+$/.test(part)) {
        const p = parseInt(part, 10);
        if (p >= 1 && p <= totalPages) pages.add(p - 1);
      } else if (/^(\d+)\s*-\s*(\d+)$/.test(part)) {
        const [, aStr, bStr] = part.match(/^(\d+)\s*-\s*(\d+)$/);
        let start = parseInt(aStr, 10);
        let end = parseInt(bStr, 10);
        if (start > end) [start, end] = [end, start];
        for (let p = Math.max(1, start); p <= Math.min(totalPages, end); p++) {
          pages.add(p - 1);
        }
      } else {
        throw new Error(`Invalid range syntax: "${part}". Use format like 1-3, 5`);
      }
    }
    const indices = Array.from(pages).sort((a, b) => a - b);
    if (indices.length === 0) {
      throw new Error(`No valid pages matched (document has ${totalPages} pages).`);
    }
    return indices;
  }

  /* ============================================================
     1. PDF MERGER
     ============================================================ */
  LV.initPdfMerge = function () {
    const dropzone = document.getElementById('merge-dropzone');
    const fileInput = document.getElementById('merge-file-input');
    if (!dropzone || !fileInput) return;

    const queueEl = document.getElementById('merge-queue');
    const mergeBtn = document.getElementById('merge-run-btn');
    const clearBtn = document.getElementById('merge-clear-btn');
    const downloadBtn = document.getElementById('merge-download-btn');
    const filesStat = document.getElementById('merge-stat-files');
    const pagesStat = document.getElementById('merge-stat-pages');
    const sizeStat = document.getElementById('merge-stat-size');
    const statusEl = document.getElementById('merge-status');

    let items = [];
    let mergedBlob = null;

    function renderQueue() {
      queueEl.innerHTML = '';
      let totalPages = 0;
      let totalBytes = 0;

      items.forEach((item, idx) => {
        totalPages += item.pageCount;
        totalBytes += item.size;

        const li = document.createElement('li');
        li.className = 'file-item';

        const meta = document.createElement('div');
        meta.className = 'file-item-meta';
        meta.innerHTML = `
          <div class="file-item-name">${idx + 1}. ${escapeHtml(item.name)}</div>
          <div class="file-item-sub">${item.pageCount} page${item.pageCount > 1 ? 's' : ''} • ${LV.formatBytes(item.size)}</div>
        `;

        const actions = document.createElement('div');
        actions.className = 'file-item-actions';

        const upBtn = document.createElement('button');
        upBtn.type = 'button';
        upBtn.className = 'btn btn-secondary btn-sm';
        upBtn.textContent = 'Up';
        upBtn.disabled = idx === 0;
        upBtn.addEventListener('click', () => {
          [items[idx - 1], items[idx]] = [items[idx], items[idx - 1]];
          renderQueue();
        });

        const downBtn = document.createElement('button');
        downBtn.type = 'button';
        downBtn.className = 'btn btn-secondary btn-sm';
        downBtn.textContent = 'Down';
        downBtn.disabled = idx === items.length - 1;
        downBtn.addEventListener('click', () => {
          [items[idx + 1], items[idx]] = [items[idx], items[idx + 1]];
          renderQueue();
        });

        const rmBtn = document.createElement('button');
        rmBtn.type = 'button';
        rmBtn.className = 'btn btn-secondary btn-sm';
        rmBtn.textContent = 'Remove';
        rmBtn.addEventListener('click', () => {
          items.splice(idx, 1);
          renderQueue();
        });

        actions.append(upBtn, downBtn, rmBtn);
        li.append(meta, actions);
        queueEl.appendChild(li);
      });

      filesStat.textContent = String(items.length);
      pagesStat.textContent = String(totalPages);
      sizeStat.textContent = mergedBlob ? LV.formatBytes(mergedBlob.size) : LV.formatBytes(totalBytes);
      mergeBtn.disabled = items.length < 2;
      clearBtn.disabled = items.length === 0;
    }

    async function handleFiles(files) {
      LV.clearStatus(statusEl);
      for (const file of files) {
        if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) continue;
        try {
          const bytes = await LV.readFileAsArrayBuffer(file);
          const pdfDoc = await window.PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true });
          items.push({
            name: file.name,
            size: file.size,
            bytes,
            pageCount: pdfDoc.getPageCount()
          });
        } catch (err) {
          LV.setStatus(statusEl, 'error', `Could not read "${file.name}": ${err.message}`);
        }
      }
      mergedBlob = null;
      downloadBtn.disabled = true;
      renderQueue();
    }

    mergeBtn.addEventListener('click', async () => {
      if (items.length < 2) return;
      mergeBtn.disabled = true;
      mergeBtn.textContent = 'Merging...';
      LV.clearStatus(statusEl);

      try {
        const merged = await window.PDFLib.PDFDocument.create();
        for (const item of items) {
          const src = await window.PDFLib.PDFDocument.load(item.bytes, { ignoreEncryption: true });
          const copied = await merged.copyPages(src, src.getPageIndices());
          copied.forEach((p) => merged.addPage(p));
        }
        const outBytes = await merged.save();
        mergedBlob = new Blob([outBytes], { type: 'application/pdf' });
        sizeStat.textContent = LV.formatBytes(mergedBlob.size);
        downloadBtn.disabled = false;
        LV.setStatus(statusEl, 'ok', `Merged ${items.length} PDFs (${merged.getPageCount()} total pages, ${LV.formatBytes(mergedBlob.size)}) locally.`);
      } catch (err) {
        LV.setStatus(statusEl, 'error', 'Failed to merge PDFs: ' + err.message);
      } finally {
        mergeBtn.disabled = items.length < 2;
        mergeBtn.textContent = 'Merge PDFs Locally';
      }
    });

    downloadBtn.addEventListener('click', () => {
      if (mergedBlob) LV.downloadBlob(mergedBlob, 'merged-localvault.pdf');
    });

    clearBtn.addEventListener('click', () => {
      items = [];
      mergedBlob = null;
      downloadBtn.disabled = true;
      LV.clearStatus(statusEl);
      renderQueue();
    });

    LV.bindDropzone(dropzone, fileInput, handleFiles);
    const mergeFolderInput = document.getElementById('merge-folder-input');
    if (mergeFolderInput) {
      mergeFolderInput.addEventListener('change', () => {
        if (mergeFolderInput.files && mergeFolderInput.files.length) {
          handleFiles(Array.from(mergeFolderInput.files).filter((f) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)));
          mergeFolderInput.value = '';
        }
      });
    }
    renderQueue();
  };

  /* ============================================================
     2. PDF SPLITTER & PAGE EXTRACTOR
     ============================================================ */
  LV.initPdfSplit = function () {
    const dropzone = document.getElementById('split-dropzone');
    const fileInput = document.getElementById('split-file-input');
    if (!dropzone || !fileInput) return;

    const rangeInput = document.getElementById('split-range');
    const rotateSelect = document.getElementById('split-rotate');
    const watermarkInput = document.getElementById('split-watermark');
    const extractBtn = document.getElementById('split-extract-btn');
    const burstBtn = document.getElementById('split-burst-btn');
    const pagesStat = document.getElementById('split-stat-pages');
    const sizeStat = document.getElementById('split-stat-size');
    const nameStat = document.getElementById('split-file-name');
    const resultsList = document.getElementById('split-results-list');
    const statusEl = document.getElementById('split-status');

    let sourceDocBytes = null;
    let sourceName = '';
    let totalPages = 0;

    const cfg = window.__PAGE_CONFIG__ || {};
    if (cfg.tool === 'pdf-split' && cfg.defaults && cfg.defaults.defaultRange) {
      rangeInput.value = cfg.defaults.defaultRange;
    }

    async function handleFiles(files) {
      const file = files.find((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'));
      if (!file) {
        LV.setStatus(statusEl, 'error', 'Please select a valid PDF file.');
        return;
      }
      LV.clearStatus(statusEl);
      resultsList.innerHTML = '';

      try {
        const bytes = await LV.readFileAsArrayBuffer(file);
        const pdfDoc = await window.PDFLib.PDFDocument.load(bytes, { ignoreEncryption: true });
        sourceDocBytes = bytes;
        sourceName = file.name.replace(/\.pdf$/i, '');
        totalPages = pdfDoc.getPageCount();

        nameStat.textContent = file.name;
        pagesStat.textContent = String(totalPages);
        sizeStat.textContent = LV.formatBytes(file.size);
        if (!rangeInput.value.trim()) {
          rangeInput.value = totalPages >= 2 ? `1-${Math.min(2, totalPages)}` : '1';
        }
        extractBtn.disabled = false;
        burstBtn.disabled = false;
        LV.setStatus(statusEl, 'ok', `Loaded "${file.name}" (${totalPages} pages). Ready to extract, rotate, or watermark.`);
      } catch (err) {
        LV.setStatus(statusEl, 'error', 'Could not read PDF: ' + err.message);
      }
    }

    extractBtn.addEventListener('click', async () => {
      if (!sourceDocBytes) return;
      LV.clearStatus(statusEl);
      extractBtn.disabled = true;

      try {
        const indices = parsePageRanges(rangeInput.value, totalPages);
        const rotDeg = rotateSelect ? (parseInt(rotateSelect.value, 10) || 0) : 0;
        const wmText = watermarkInput ? watermarkInput.value.trim() : '';

        const src = await window.PDFLib.PDFDocument.load(sourceDocBytes, { ignoreEncryption: true });
        const out = await window.PDFLib.PDFDocument.create();
        const copied = await out.copyPages(src, indices);
        const wmFont = wmText ? await out.embedFont(window.PDFLib.StandardFonts.HelveticaBold) : null;

        copied.forEach((p) => {
          if (rotDeg !== 0 && window.PDFLib.degrees) {
            const cur = p.getRotation().angle || 0;
            p.setRotation(window.PDFLib.degrees((cur + rotDeg) % 360));
          }
          if (wmText && wmFont && window.PDFLib.rgb && window.PDFLib.degrees) {
            const { width, height } = p.getSize();
            p.drawText(wmText.slice(0, 48), {
              x: Math.max(36, width * 0.14),
              y: height * 0.42,
              size: 26,
              font: wmFont,
              color: window.PDFLib.rgb(0.6, 0.1, 0.1),
              opacity: 0.24,
              rotate: window.PDFLib.degrees(32)
            });
          }
          out.addPage(p);
        });
        const outBytes = await out.save();
        const blob = new Blob([outBytes], { type: 'application/pdf' });

        resultsList.innerHTML = '';
        addSplitDownloadRow(resultsList, `${sourceName}-processed.pdf`, indices.length, blob);
        LV.downloadBlob(blob, `${sourceName}-processed.pdf`);
        LV.setStatus(statusEl, 'ok', `Processed ${indices.length} page${indices.length > 1 ? 's' : ''}${rotDeg ? ` • Rotated ${rotDeg}°` : ''}${wmText ? ' • Watermarked' : ''} (${LV.formatBytes(blob.size)}).`);
      } catch (err) {
        LV.setStatus(statusEl, 'error', err.message);
      } finally {
        extractBtn.disabled = false;
      }
    });

    burstBtn.addEventListener('click', async () => {
      if (!sourceDocBytes) return;
      LV.clearStatus(statusEl);
      burstBtn.disabled = true;
      resultsList.innerHTML = '';

      try {
        const src = await window.PDFLib.PDFDocument.load(sourceDocBytes, { ignoreEncryption: true });
        const count = src.getPageCount();
        for (let i = 0; i < count; i++) {
          const single = await window.PDFLib.PDFDocument.create();
          const [page] = await single.copyPages(src, [i]);
          single.addPage(page);
          const bytes = await single.save();
          const blob = new Blob([bytes], { type: 'application/pdf' });
          addSplitDownloadRow(resultsList, `${sourceName}-page-${i + 1}.pdf`, 1, blob);
        }
        LV.setStatus(statusEl, 'ok', `Split into ${count} individual page PDFs ready below.`);
      } catch (err) {
        LV.setStatus(statusEl, 'error', 'Split failed: ' + err.message);
      } finally {
        burstBtn.disabled = false;
      }
    });

    function addSplitDownloadRow(container, filename, pageCount, blob) {
      const li = document.createElement('li');
      li.className = 'file-item';
      li.innerHTML = `
        <div class="file-item-meta">
          <div class="file-item-name">${escapeHtml(filename)}</div>
          <div class="file-item-sub">${pageCount} page${pageCount > 1 ? 's' : ''} • ${LV.formatBytes(blob.size)}</div>
        </div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary btn-sm';
      btn.textContent = 'Download';
      btn.addEventListener('click', () => LV.downloadBlob(blob, filename));
      li.appendChild(btn);
      container.appendChild(li);
    }

    LV.bindDropzone(dropzone, fileInput, handleFiles);
  };

  /* ============================================================
     3. IMAGES TO COMPACT PDF
     ============================================================ */
  LV.initImgToPdf = function () {
    const dropzone = document.getElementById('i2p-dropzone');
    const fileInput = document.getElementById('i2p-file-input');
    if (!dropzone || !fileInput) return;

    const queueEl = document.getElementById('i2p-queue');
    const pageSizeSelect = document.getElementById('i2p-page-size');
    const marginSelect = document.getElementById('i2p-margin');
    const qualitySelect = document.getElementById('i2p-quality');
    const buildBtn = document.getElementById('i2p-build-btn');
    const downloadBtn = document.getElementById('i2p-download-btn');
    const clearBtn = document.getElementById('i2p-clear-btn');
    const countStat = document.getElementById('i2p-stat-count');
    const outStat = document.getElementById('i2p-stat-size');
    const statusEl = document.getElementById('i2p-status');

    let images = [];
    let outputBlob = null;

    const cfg = window.__PAGE_CONFIG__ || {};
    if (cfg.tool === 'img-to-pdf' && cfg.defaults) {
      if (cfg.defaults.pageSize) pageSizeSelect.value = cfg.defaults.pageSize;
      if (cfg.defaults.margin) marginSelect.value = cfg.defaults.margin;
      if (cfg.defaults.qualityPreset) qualitySelect.value = cfg.defaults.qualityPreset;
    }

    function renderList() {
      queueEl.innerHTML = '';
      images.forEach((item, idx) => {
        const li = document.createElement('li');
        li.className = 'file-item';
        li.innerHTML = `
          <div class="file-item-meta">
            <div class="file-item-name">${idx + 1}. ${escapeHtml(item.file.name)}</div>
            <div class="file-item-sub">${item.img.naturalWidth}×${item.img.naturalHeight} • ${LV.formatBytes(item.file.size)}</div>
          </div>
        `;
        const actions = document.createElement('div');
        actions.className = 'file-item-actions';

        const up = document.createElement('button');
        up.type = 'button';
        up.className = 'btn btn-secondary btn-sm';
        up.textContent = 'Up';
        up.disabled = idx === 0;
        up.addEventListener('click', () => {
          [images[idx - 1], images[idx]] = [images[idx], images[idx - 1]];
          renderList();
        });

        const rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'btn btn-secondary btn-sm';
        rm.textContent = 'Remove';
        rm.addEventListener('click', () => {
          images.splice(idx, 1);
          renderList();
        });

        actions.append(up, rm);
        li.appendChild(actions);
        queueEl.appendChild(li);
      });

      countStat.textContent = String(images.length);
      buildBtn.disabled = images.length === 0;
      clearBtn.disabled = images.length === 0;
    }

    async function encodeImageForPdf(img, maxDim, targetBytes) {
      let scale = 1;
      const longest = Math.max(img.naturalWidth, img.naturalHeight);
      if (longest > maxDim) scale = maxDim / longest;

      let w = Math.max(100, Math.round(img.naturalWidth * scale));
      let h = Math.max(100, Math.round(img.naturalHeight * scale));

      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      let quality = 0.88;
      if (targetBytes > 0) {
        let low = 0.14;
        let high = 0.92;
        for (let i = 0; i < 8; i++) {
          const mid = (low + high) / 2;
          const b = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', mid));
          if (b.size <= targetBytes) {
            quality = mid;
            low = mid;
          } else {
            high = mid;
          }
        }
      }

      const blob = await new Promise((res) => canvas.toBlob(res, 'image/jpeg', quality));
      return { bytes: await blob.arrayBuffer(), width: w, height: h };
    }

    buildBtn.addEventListener('click', async () => {
      if (!images.length) return;
      buildBtn.disabled = true;
      buildBtn.textContent = 'Building PDF...';
      LV.clearStatus(statusEl);

      try {
        const mode = qualitySelect.value;
        const margin = parseInt(marginSelect.value, 10) || 0;
        const pageSize = pageSizeSelect.value;

        let maxDim = 2200;
        let perImageBudget = 0;
        if (mode === 'compact-200') {
          maxDim = 1150;
          perImageBudget = Math.floor((190 * 1024) / images.length);
        } else if (mode === 'balanced-500') {
          maxDim = 1650;
          perImageBudget = Math.floor((480 * 1024) / images.length);
        }

        const pdfDoc = await window.PDFLib.PDFDocument.create();
        for (const item of images) {
          const encoded = await encodeImageForPdf(item.img, maxDim, perImageBudget);
          const jpg = await pdfDoc.embedJpg(encoded.bytes);

          let pageW, pageH;
          if (pageSize === 'A4') {
            pageW = 595.28;
            pageH = 841.89;
          } else if (pageSize === 'Letter') {
            pageW = 612;
            pageH = 792;
          } else {
            pageW = encoded.width + margin * 2;
            pageH = encoded.height + margin * 2;
          }

          const page = pdfDoc.addPage([pageW, pageH]);
          const availW = Math.max(40, pageW - margin * 2);
          const availH = Math.max(40, pageH - margin * 2);
          const scale = Math.min(availW / jpg.width, availH / jpg.height);
          const drawW = jpg.width * scale;
          const drawH = jpg.height * scale;

          page.drawImage(jpg, {
            x: (pageW - drawW) / 2,
            y: (pageH - drawH) / 2,
            width: drawW,
            height: drawH
          });
        }

        const outBytes = await pdfDoc.save();
        outputBlob = new Blob([outBytes], { type: 'application/pdf' });
        outStat.textContent = LV.formatBytes(outputBlob.size);
        downloadBtn.disabled = false;
        LV.setStatus(statusEl, 'ok', `Built ${images.length}-page PDF (${LV.formatBytes(outputBlob.size)}) locally in browser.`);
      } catch (err) {
        LV.setStatus(statusEl, 'error', 'PDF build error: ' + err.message);
      } finally {
        buildBtn.disabled = false;
        buildBtn.textContent = 'Build PDF Locally';
      }
    });

    downloadBtn.addEventListener('click', () => {
      if (outputBlob) LV.downloadBlob(outputBlob, 'documents-localvault.pdf');
    });

    clearBtn.addEventListener('click', () => {
      images = [];
      outputBlob = null;
      outStat.textContent = '—';
      downloadBtn.disabled = true;
      LV.clearStatus(statusEl);
      renderList();
    });

    async function handleFiles(files) {
      LV.clearStatus(statusEl);
      for (const file of files) {
        if (!file.type.startsWith('image/')) continue;
        try {
          const img = await LV.loadImageFromFile(file);
          images.push({ file, img });
        } catch (err) {
          LV.setStatus(statusEl, 'error', `Skipped "${file.name}": ${err.message}`);
        }
      }
      outputBlob = null;
      downloadBtn.disabled = true;
      renderList();
    }

    LV.bindDropzone(dropzone, fileInput, handleFiles);
    const i2pFolderInput = document.getElementById('i2p-folder-input');
    if (i2pFolderInput) {
      i2pFolderInput.addEventListener('change', () => {
        if (i2pFolderInput.files && i2pFolderInput.files.length) {
          handleFiles(Array.from(i2pFolderInput.files).filter((f) => f.type.startsWith('image/')));
          i2pFolderInput.value = '';
        }
      });
    }
    renderList();
  };

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
})(window.LocalVault);
