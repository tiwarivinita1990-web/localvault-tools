window.LocalVault = window.LocalVault || {};

(function (LV) {
  LV.formatBytes = function (bytes) {
    if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  };

  LV.downloadBlob = function (blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  LV.readFileAsArrayBuffer = function (file) {
    return file.arrayBuffer();
  };

  LV.loadImageFromFile = function (file) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = (err) => {
        URL.revokeObjectURL(url);
        reject(err || new Error('Unable to decode image'));
      };
      img.src = url;
    });
  };

  LV.setStatus = function (el, type, message) {
    if (!el) return;
    el.className = 'status-banner is-visible ' + (type === 'ok' ? 'is-ok' : type === 'warn' ? 'is-warn' : 'is-error');
    el.textContent = message;
  };

  LV.clearStatus = function (el) {
    if (!el) return;
    el.className = 'status-banner';
    el.textContent = '';
  };

  LV.bindDropzone = function (zone, input, onFiles) {
    if (!zone || !input) return;

    zone.addEventListener('dragover', (e) => {
      e.preventDefault();
      zone.classList.add('is-dragover');
    });

    zone.addEventListener('dragleave', () => {
      zone.classList.remove('is-dragover');
    });

    zone.addEventListener('drop', (e) => {
      e.preventDefault();
      zone.classList.remove('is-dragover');
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length) {
        onFiles(Array.from(e.dataTransfer.files));
      }
    });

    input.addEventListener('change', () => {
      if (input.files && input.files.length) {
        onFiles(Array.from(input.files));
        input.value = '';
      }
    });
  };

  LV.activateToolTab = function (toolId) {
    const buttons = document.querySelectorAll('[data-tool-tab]');
    const panels = document.querySelectorAll('[data-tool-panel]');
    buttons.forEach((btn) => {
      const active = btn.getAttribute('data-tool-tab') === toolId;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    panels.forEach((panel) => {
      const active = panel.getAttribute('data-tool-panel') === toolId;
      panel.classList.toggle('is-active', active);
    });
  };

  LV.initShell = function () {
    document.querySelectorAll('[data-tool-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        LV.activateToolTab(btn.getAttribute('data-tool-tab'));
      });
    });

    const cfg = window.__PAGE_CONFIG__ || {};
    if (cfg.tool) {
      LV.activateToolTab(cfg.tool);
    }
  };
})(window.LocalVault);
