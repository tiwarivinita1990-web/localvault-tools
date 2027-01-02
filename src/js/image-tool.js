(function (LV) {
  const IMAGE_PRESETS = {
    'exact-20kb': { label: 'Under 20 KB', maxKb: 20, minKb: 8, width: 0, height: 0, format: 'image/jpeg', enhanceSig: false, addStamp: false },
    'exact-50kb': { label: 'Under 50 KB', maxKb: 50, minKb: 20, width: 0, height: 0, format: 'image/jpeg', enhanceSig: false, addStamp: false },
    'ssc-sig': { label: 'SSC Signature (10–20 KB)', maxKb: 20, minKb: 10, width: 320, height: 160, format: 'image/jpeg', enhanceSig: true, addStamp: false },
    'upsc-sig': { label: 'UPSC Signature (20–100 KB)', maxKb: 95, minKb: 22, width: 450, height: 350, format: 'image/jpeg', enhanceSig: true, addStamp: false },
    'pan-photo': { label: 'PAN Photo (20–50 KB)', maxKb: 48, minKb: 20, width: 276, height: 354, format: 'image/jpeg', enhanceSig: false, addStamp: false },
    'us-visa': { label: 'US Visa 600×600 (<240 KB)', maxKb: 230, minKb: 50, width: 600, height: 600, format: 'image/jpeg', enhanceSig: false, addStamp: false },
    'webp-100kb': { label: 'WebP Blog (<100 KB)', maxKb: 100, minKb: 10, width: 1200, height: 0, format: 'image/webp', enhanceSig: false, addStamp: false },
    'name-dop': { label: 'Exam Name + Date Photo', maxKb: 48, minKb: 20, width: 350, height: 450, format: 'image/jpeg', enhanceSig: false, addStamp: true }
  };

  function canvasToBlob(canvas, mime, quality) {
    return new Promise((resolve) => {
      canvas.toBlob((blob) => resolve(blob), mime, quality);
    });
  }

  function applySignatureEnhancement(ctx, width, height) {
    const imgData = ctx.getImageData(0, 0, width, height);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      // Clean grey phone shadows to pure white paper, preserve crisp ink
      let v;
      if (lum > 175) {
        v = 255;
      } else if (lum < 95) {
        v = Math.max(0, lum * 0.45);
      } else {
        v = Math.min(255, ((lum - 95) / 80) * 255);
      }
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
    }
    ctx.putImageData(imgData, 0, 0);
  }

  function renderToCanvas(img, targetW, targetH, opts) {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(targetW));
    canvas.height = Math.max(1, Math.round(targetH));
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const stampBand = opts.addStamp ? Math.max(38, Math.round(canvas.height * 0.16)) : 0;
    const drawH = Math.max(20, canvas.height - stampBand);

    // Cover crop when both target dimensions are specified and cropCover enabled; otherwise contain
    const imgAspect = img.naturalWidth / img.naturalHeight;
    const boxAspect = canvas.width / drawH;

    if (opts.cropCover && opts.explicitBox) {
      let sx = 0, sy = 0, sw = img.naturalWidth, sh = img.naturalHeight;
      if (imgAspect > boxAspect) {
        sw = img.naturalHeight * boxAspect;
        sx = (img.naturalWidth - sw) / 2;
      } else {
        sh = img.naturalWidth / boxAspect;
        sy = (img.naturalHeight - sh) / 2;
      }
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, canvas.width, drawH);
    } else {
      ctx.drawImage(img, 0, 0, canvas.width, drawH);
    }

    if (opts.enhanceSig) {
      applySignatureEnhancement(ctx, canvas.width, drawH);
    }

    if (opts.addStamp) {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, drawH, canvas.width, stampBand);
      ctx.strokeStyle = '#181A1C';
      ctx.lineWidth = Math.max(1, Math.round(canvas.height * 0.004));
      ctx.beginPath();
      ctx.moveTo(0, drawH);
      ctx.lineTo(canvas.width, drawH);
      ctx.stroke();

      const nameText = (opts.stampName || 'APPLICANT NAME').trim().toUpperCase();
      const dateText = (opts.stampDate || 'DOP: 27-12-2026').trim();
      const fontSize = Math.max(10, Math.round(stampBand * 0.34));
      ctx.fillStyle = '#111111';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${fontSize}px sans-serif`;
      ctx.fillText(nameText, canvas.width / 2, drawH + stampBand * 0.35, canvas.width - 12);
      ctx.font = `600 ${Math.max(9, Math.round(fontSize * 0.9))}px sans-serif`;
      ctx.fillText(dateText, canvas.width / 2, drawH + stampBand * 0.72, canvas.width - 12);
    }

    return canvas;
  }

  async function compressWithTarget(img, baseW, baseH, maxBytes, minBytes, format, opts) {
    let w = baseW;
    let h = baseH;
    let bestBlob = null;
    let finalW = w;
    let finalH = h;

    // For PNG (lossless), quality param is ignored by canvas; we scale down if needed
    if (format === 'image/png') {
      for (let step = 0; step < 8; step++) {
        const canvas = renderToCanvas(img, w, h, opts);
        const blob = await canvasToBlob(canvas, format);
        bestBlob = blob;
        finalW = canvas.width;
        finalH = canvas.height;
        if (blob.size <= maxBytes) break;
        w = Math.max(40, Math.round(w * 0.8));
        h = Math.max(40, Math.round(h * 0.8));
      }
      return { blob: bestBlob, width: finalW, height: finalH };
    }

    // Binary search quality first, step down dimensions if even q=0.08 exceeds maxBytes
    for (let scalePass = 0; scalePass < 6; scalePass++) {
      const canvas = renderToCanvas(img, w, h, opts);
      let low = 0.08;
      let high = 0.97;
      let candidate = null;

      for (let iter = 0; iter < 11; iter++) {
        const mid = (low + high) / 2;
        const blob = await canvasToBlob(canvas, format, mid);
        if (blob.size <= maxBytes) {
          candidate = blob;
          low = mid;
        } else {
          high = mid;
        }
      }

      if (candidate) {
        // If result is under minBytes (e.g., SSC 10-20KB and candidate is 6KB), try high quality
        if (minBytes > 0 && candidate.size < minBytes) {
          const maxQualityBlob = await canvasToBlob(canvas, format, 0.98);
          if (maxQualityBlob.size <= maxBytes) {
            return { blob: maxQualityBlob, width: canvas.width, height: canvas.height };
          }
        }
        return { blob: candidate, width: canvas.width, height: canvas.height };
      }

      // Even lowest quality exceeded maxBytes; shrink dimensions proportionally
      w = Math.max(60, Math.round(w * 0.8));
      h = Math.max(40, Math.round(h * 0.8));
      bestBlob = await canvasToBlob(canvas, format, 0.08);
      finalW = canvas.width;
      finalH = canvas.height;
    }

    return { blob: bestBlob, width: finalW, height: finalH };
  }

  LV.initImageTool = function () {
    const dropzone = document.getElementById('img-dropzone');
    const fileInput = document.getElementById('img-file-input');
    if (!dropzone || !fileInput) return;

    const widthInput = document.getElementById('img-width');
    const heightInput = document.getElementById('img-height');
    const maxKbInput = document.getElementById('img-max-kb');
    const minKbInput = document.getElementById('img-min-kb');
    const formatSelect = document.getElementById('img-format');
    const enhanceSigCheck = document.getElementById('img-enhance-sig');
    const addStampCheck = document.getElementById('img-add-stamp');
    const stampFields = document.getElementById('img-stamp-fields');
    const stampNameInput = document.getElementById('img-stamp-name');
    const stampDateInput = document.getElementById('img-stamp-date');
    const processBtn = document.getElementById('img-process-btn');
    const downloadBtn = document.getElementById('img-download-btn');
    const previewImg = document.getElementById('img-preview');
    const emptyState = document.getElementById('img-empty-state');
    const origStat = document.getElementById('img-orig-size');
    const outStat = document.getElementById('img-out-size');
    const dimsStat = document.getElementById('img-out-dims');
    const statusEl = document.getElementById('img-status');
    const chipsContainer = document.getElementById('img-preset-chips');

    let currentFile = null;
    let currentImg = null;
    let outputBlob = null;
    let outputPreviewUrl = null;

    function applyPreset(presetId) {
      const p = IMAGE_PRESETS[presetId];
      if (!p) return;
      widthInput.value = p.width;
      heightInput.value = p.height;
      maxKbInput.value = p.maxKb;
      minKbInput.value = p.minKb;
      formatSelect.value = p.format;
      enhanceSigCheck.checked = Boolean(p.enhanceSig);
      addStampCheck.checked = Boolean(p.addStamp);
      stampFields.style.display = addStampCheck.checked ? 'grid' : 'none';

      document.querySelectorAll('[data-img-preset]').forEach((chip) => {
        chip.classList.toggle('is-active', chip.getAttribute('data-img-preset') === presetId);
      });

      if (currentImg) runCompression();
    }

    // Build preset chips dynamically
    if (chipsContainer) {
      chipsContainer.innerHTML = '';
      Object.entries(IMAGE_PRESETS).forEach(([id, preset]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'preset-chip';
        btn.setAttribute('data-img-preset', id);
        btn.textContent = preset.label;
        btn.addEventListener('click', () => applyPreset(id));
        chipsContainer.appendChild(btn);
      });
    }

    addStampCheck.addEventListener('change', () => {
      stampFields.style.display = addStampCheck.checked ? 'grid' : 'none';
      if (currentImg) runCompression();
    });

    async function runCompression() {
      if (!currentImg || !currentFile) return;
      processBtn.disabled = true;
      processBtn.textContent = 'Compressing...';
      LV.clearStatus(statusEl);

      try {
        const reqW = parseInt(widthInput.value, 10) || 0;
        const reqH = parseInt(heightInput.value, 10) || 0;
        const maxKb = Math.max(2, parseFloat(maxKbInput.value) || 50);
        const minKb = Math.max(0, parseFloat(minKbInput.value) || 0);
        const format = formatSelect.value || 'image/jpeg';

        let targetW = reqW;
        let targetH = reqH;
        const explicitBox = reqW > 0 && reqH > 0;

        if (reqW > 0 && reqH <= 0) {
          targetW = reqW;
          targetH = Math.round((currentImg.naturalHeight / currentImg.naturalWidth) * reqW);
        } else if (reqH > 0 && reqW <= 0) {
          targetH = reqH;
          targetW = Math.round((currentImg.naturalWidth / currentImg.naturalHeight) * reqH);
        } else if (reqW <= 0 && reqH <= 0) {
          targetW = currentImg.naturalWidth;
          targetH = currentImg.naturalHeight;
        }

        const result = await compressWithTarget(
          currentImg,
          targetW,
          targetH,
          maxKb * 1024,
          minKb * 1024,
          format,
          {
            cropCover: true,
            explicitBox,
            enhanceSig: enhanceSigCheck.checked,
            addStamp: addStampCheck.checked,
            stampName: stampNameInput.value,
            stampDate: stampDateInput.value
          }
        );

        outputBlob = result.blob;
        if (outputPreviewUrl) URL.revokeObjectURL(outputPreviewUrl);
        outputPreviewUrl = URL.createObjectURL(outputBlob);

        previewImg.src = outputPreviewUrl;
        previewImg.style.display = 'block';
        emptyState.style.display = 'none';

        const outKb = outputBlob.size / 1024;
        origStat.textContent = LV.formatBytes(currentFile.size);
        outStat.textContent = LV.formatBytes(outputBlob.size);
        dimsStat.textContent = `${result.width} × ${result.height}`;

        downloadBtn.disabled = false;

        if (outKb <= maxKb && (minKb === 0 || outKb >= minKb)) {
          const savedPct = Math.max(0, Math.round((1 - outputBlob.size / currentFile.size) * 100));
          LV.setStatus(
            statusEl,
            'ok',
            `Ready: ${outKb.toFixed(1)} KB fits cleanly inside target (${minKb > 0 ? minKb + '–' : '≤'}${maxKb} KB)${savedPct > 0 ? ` — ${savedPct}% smaller` : ''}.`
          );
        } else if (outKb <= maxKb) {
          LV.setStatus(
            statusEl,
            'warn',
            `Output is ${outKb.toFixed(1)} KB (below minimum ${minKb} KB because the source image is small/simple). Try increasing dimensions slightly if portal requires ≥${minKb} KB.`
          );
        } else {
          LV.setStatus(
            statusEl,
            'warn',
            `Closest achievable size is ${outKb.toFixed(1)} KB. Switch format to JPEG/WebP or lower pixel dimensions for smaller KB.`
          );
        }
      } catch (err) {
        LV.setStatus(statusEl, 'error', 'Error processing image: ' + err.message);
      } finally {
        processBtn.disabled = false;
        processBtn.textContent = 'Compress & Resize';
      }
    }

    async function handleFiles(files) {
      const file = files.find((f) => f.type.startsWith('image/'));
      if (!file) {
        LV.setStatus(statusEl, 'error', 'Please select a valid JPG, PNG, or WebP image.');
        return;
      }
      currentFile = file;
      currentImg = await LV.loadImageFromFile(file);
      origStat.textContent = LV.formatBytes(file.size);
      processBtn.disabled = false;
      await runCompression();
    }

    LV.bindDropzone(dropzone, fileInput, handleFiles);
    processBtn.addEventListener('click', runCompression);

    // Add a one-click offline sample demo image button for first-time visitors
    if (!document.getElementById('img-sample-demo-btn') && dropzone.parentNode) {
      const demoWrap = document.createElement('div');
      demoWrap.style.cssText = 'margin-top:8px;display:flex;align-items:center;justify-content:center;gap:8px;';
      const demoBtn = document.createElement('button');
      demoBtn.type = 'button';
      demoBtn.id = 'img-sample-demo-btn';
      demoBtn.className = 'btn btn-secondary btn-sm';
      demoBtn.textContent = 'Try Sample Photo (Demo)';
      demoBtn.style.cssText = 'font-size:0.82rem;padding:6px 12px;cursor:pointer;';
      demoBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const c = document.createElement('canvas');
        c.width = 900;
        c.height = 1100;
        const ctx = c.getContext('2d');
        const bg = ctx.createLinearGradient(0, 0, 0, c.height);
        bg.addColorStop(0, '#eef4ff');
        bg.addColorStop(1, '#dce7f7');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, c.width, c.height);
        // Subtle texture noise so JPEG compression produces realistic KB deltas
        for (let y = 0; y < c.height; y += 6) {
          ctx.fillStyle = y % 12 === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(15,23,42,0.03)';
          ctx.fillRect(0, y, c.width, 2);
        }
        // Simple clean portrait silhouette
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.arc(450, 390, 145, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(450, 820, 260, 250, 0, Math.PI, 0, false);
        ctx.lineTo(710, 1020);
        ctx.lineTo(190, 1020);
        ctx.closePath();
        ctx.fill();
        // Shirt collar accent
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(395, 585);
        ctx.lineTo(450, 690);
        ctx.lineTo(505, 585);
        ctx.closePath();
        ctx.fill();
        // Watermark label
        ctx.fillStyle = 'rgba(15,23,42,0.65)';
        ctx.font = 'bold 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SAMPLE PHOTO (DEMO)', 450, 1068);
        c.toBlob((blob) => {
          if (!blob) return;
          const file = new File([blob], 'sample-passport-demo.jpg', { type: 'image/jpeg' });
          handleFiles([file]);
        }, 'image/jpeg', 0.94);
      });
      demoWrap.appendChild(demoBtn);
      dropzone.parentNode.insertBefore(demoWrap, dropzone.nextSibling);
    }

    [widthInput, heightInput, maxKbInput, minKbInput, formatSelect, enhanceSigCheck, stampNameInput, stampDateInput].forEach((el) => {
      if (!el) return;
      el.addEventListener('change', () => {
        if (currentImg) runCompression();
      });
    });

    downloadBtn.addEventListener('click', () => {
      if (!outputBlob || !currentFile) return;
      const ext = formatSelect.value === 'image/webp' ? 'webp' : formatSelect.value === 'image/png' ? 'png' : 'jpg';
      const base = currentFile.name.replace(/\.[^.]+$/, '');
      LV.downloadBlob(outputBlob, `${base}-localvault.${ext}`);
    });

    function applyDefaultsObject(d, chipId, dynamicLabel) {
      if (!d) return;
      widthInput.value = d.width ?? 0;
      heightInput.value = d.height ?? 0;
      maxKbInput.value = d.maxKb ?? 50;
      minKbInput.value = d.minKb ?? 0;
      formatSelect.value = d.format || 'image/jpeg';
      enhanceSigCheck.checked = Boolean(d.enhanceSig);
      addStampCheck.checked = Boolean(d.addStamp);
      stampFields.style.display = addStampCheck.checked ? 'grid' : 'none';

      if (dynamicLabel && chipsContainer && !document.querySelector(`[data-img-preset="${chipId}"]`)) {
        const dynBtn = document.createElement('button');
        dynBtn.type = 'button';
        dynBtn.className = 'preset-chip is-active';
        dynBtn.setAttribute('data-img-preset', chipId);
        dynBtn.textContent = dynamicLabel;
        dynBtn.addEventListener('click', () => applyDefaultsObject(d, chipId));
        chipsContainer.prepend(dynBtn);
      }

      document.querySelectorAll('[data-img-preset]').forEach((chip) => {
        chip.classList.toggle('is-active', chip.getAttribute('data-img-preset') === chipId);
      });

      if (currentImg) runCompression();
    }

    // Apply SEO page defaults if configured
    const cfg = window.__PAGE_CONFIG__ || {};
    if (cfg.tool === 'image-kb' && cfg.defaults) {
      const pid = cfg.defaults.presetId || 'custom-page';
      if (IMAGE_PRESETS[pid]) {
        applyPreset(pid);
      } else {
        applyDefaultsObject(cfg.defaults, pid, cfg.title || 'Page Spec');
      }
    } else {
      applyPreset('exact-20kb');
    }
  };
})(window.LocalVault);
