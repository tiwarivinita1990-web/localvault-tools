import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');
const presetsData = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/presets.json'), 'utf8'));
const { site, presets } = presetsData;
const BASE_URL = (process.env.SITE_URL || site.baseUrl).replace(/\/$/, '');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function copyFile(src, dest) {
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
}

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderWorkspaceHtml() {
  return `
  <div class="tool-tabs" role="tablist" aria-label="LocalVault Tool Switcher">
    <button type="button" class="tool-tab-btn is-active" data-tool-tab="image-kb" id="tab-btn-image-kb" role="tab" aria-selected="true">Exact-KB Image &amp; Exam Resizer</button>
    <button type="button" class="tool-tab-btn" data-tool-tab="pdf-merge" id="tab-btn-pdf-merge" role="tab" aria-selected="false">Merge PDF</button>
    <button type="button" class="tool-tab-btn" data-tool-tab="pdf-split" id="tab-btn-pdf-split" role="tab" aria-selected="false">Split, Rotate &amp; Watermark PDF</button>
    <button type="button" class="tool-tab-btn" data-tool-tab="img-to-pdf" id="tab-btn-img-to-pdf" role="tab" aria-selected="false">Images to Compact PDF</button>
    <button type="button" class="tool-tab-btn" data-tool-tab="doc-gen" id="tab-btn-doc-gen" role="tab" aria-selected="false">GST Invoice, HRA, QR &amp; Exam Score</button>
    <button type="button" class="tool-tab-btn" data-tool-tab="pdf-extract" id="tab-btn-pdf-extract" role="tab" aria-selected="false">Read &amp; Extract PDF Data</button>
  </div>

  <div class="workspace-shell">
    <!-- TOOL 1: EXACT-KB IMAGE COMPRESSOR & RESIZER -->
    <section class="tool-panel is-active" data-tool-panel="image-kb" id="panel-image-kb" aria-labelledby="tab-btn-image-kb">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Exact-KB Image Compressor &amp; Exam/ID Resizer</h2>
          <p class="panel-desc">Compress JPG, PNG, or WebP to exact KB targets (10–20 KB, 50 KB, 100 KB), clean scanned signatures, or add Name &amp; Date stamps.</p>
        </div>
      </div>

      <div id="img-preset-chips" class="preset-pills" aria-label="Quick image presets"></div>

      <div class="tool-grid">
        <div>
          <div id="img-dropzone" class="dropzone">
            <input id="img-file-input" type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload image file">
            <p class="dropzone-title">Drop photo or scanned signature here</p>
            <p class="dropzone-hint">Supports JPG, PNG, WebP — processed 100% locally in browser</p>
          </div>

          <div class="controls-grid">
            <div class="field">
              <label for="img-width">Target Width (px, 0 = auto)</label>
              <input id="img-width" class="input mono" type="number" min="0" max="6000" value="0">
            </div>
            <div class="field">
              <label for="img-height">Target Height (px, 0 = auto)</label>
              <input id="img-height" class="input mono" type="number" min="0" max="6000" value="0">
            </div>
            <div class="field">
              <label for="img-min-kb">Min Size (KB, optional)</label>
              <input id="img-min-kb" class="input mono" type="number" min="0" max="5000" value="8">
            </div>
            <div class="field">
              <label for="img-max-kb">Max Target Size (KB)</label>
              <input id="img-max-kb" class="input mono" type="number" min="2" max="10000" value="20">
            </div>
            <div class="field full">
              <label for="img-format">Output Format</label>
              <select id="img-format" class="select">
                <option value="image/jpeg">JPEG / JPG (Recommended for Portals &amp; Exact KB)</option>
                <option value="image/webp">WebP (Smallest for Websites &amp; SEO)</option>
                <option value="image/png">PNG (Lossless)</option>
              </select>
            </div>
            <div class="field full">
              <label class="toggle-row" for="img-enhance-sig">
                <input id="img-enhance-sig" type="checkbox">
                <span>Signature Contrast Boost (Whitens grey paper shadows)</span>
              </label>
            </div>
            <div class="field full">
              <label class="toggle-row" for="img-add-stamp">
                <input id="img-add-stamp" type="checkbox">
                <span>Add Name &amp; Date of Photo (DOP) strip</span>
              </label>
            </div>
          </div>

          <div id="img-stamp-fields" class="controls-grid" style="display:none;margin-top:10px;">
            <div class="field">
              <label for="img-stamp-name">Applicant Name</label>
              <input id="img-stamp-name" class="input" type="text" value="RAHUL SHARMA">
            </div>
            <div class="field">
              <label for="img-stamp-date">Date Text</label>
              <input id="img-stamp-date" class="input" type="text" value="DOP: 27-12-2026">
            </div>
          </div>

          <div class="btn-row">
            <button id="img-process-btn" type="button" class="btn btn-primary" disabled>Compress &amp; Resize</button>
            <button id="img-download-btn" type="button" class="btn btn-secondary" disabled>Download Processed Image</button>
          </div>
          <div id="img-status" class="status-banner" role="status"></div>
        </div>

        <div class="output-box">
          <div class="metrics-bar">
            <div class="metric-cell">
              <span class="metric-label">Original</span>
              <span id="img-orig-size" class="metric-value">—</span>
            </div>
            <div class="metric-cell">
              <span class="metric-label">Output Size</span>
              <span id="img-out-size" class="metric-value">—</span>
            </div>
            <div class="metric-cell">
              <span class="metric-label">Dimensions</span>
              <span id="img-out-dims" class="metric-value">—</span>
            </div>
          </div>
          <div class="preview-frame">
            <img id="img-preview" alt="Processed output preview" style="display:none;">
            <div id="img-empty-state" class="empty-state">Select a preset or drop an image to see the exact compressed size and live visual result.</div>
          </div>
        </div>
      </div>
    </section>

    <!-- TOOL 2: MERGE PDF -->
    <section class="tool-panel" data-tool-panel="pdf-merge" id="panel-pdf-merge" aria-labelledby="tab-btn-pdf-merge">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Merge PDF Files Offline (Zero Upload)</h2>
          <p class="panel-desc">Combine bank statements, KYC files, or certificates inside browser memory. Files are never sent over the internet.</p>
        </div>
      </div>

      <div class="tool-grid">
        <div>
          <div id="merge-dropzone" class="dropzone">
            <input id="merge-file-input" type="file" accept="application/pdf,.pdf" multiple aria-label="Upload PDF files to merge">
            <p class="dropzone-title">Drop 2 or more PDF files here</p>
            <p class="dropzone-hint">Click to add PDFs — reorder sequence below before merging</p>
          </div>

          <ul id="merge-queue" class="file-list"></ul>

          <div class="btn-row">
            <label class="btn btn-secondary" style="cursor:pointer; margin:0;">
              Add Folder of PDFs
              <input id="merge-folder-input" type="file" webkitdirectory multiple hidden aria-label="Select local folder of PDFs">
            </label>
            <button id="merge-run-btn" type="button" class="btn btn-primary" disabled>Merge PDFs Locally</button>
            <button id="merge-download-btn" type="button" class="btn btn-secondary" disabled>Download Merged PDF</button>
            <button id="merge-clear-btn" type="button" class="btn btn-secondary" disabled>Clear List</button>
          </div>
          <div id="merge-status" class="status-banner" role="status"></div>
        </div>

        <div class="output-box">
          <div class="metrics-bar">
            <div class="metric-cell">
              <span class="metric-label">Files Queued</span>
              <span id="merge-stat-files" class="metric-value">0</span>
            </div>
            <div class="metric-cell">
              <span class="metric-label">Total Pages</span>
              <span id="merge-stat-pages" class="metric-value">0</span>
            </div>
            <div class="metric-cell">
              <span class="metric-label">Size</span>
              <span id="merge-stat-size" class="metric-value">0 B</span>
            </div>
          </div>
          <div class="empty-state">
            Your PDFs are combined structurally with <strong>pdf-lib</strong> right inside this tab. No cloud queue, no file expiration, and no watermarks.
          </div>
        </div>
      </div>
    </section>

    <!-- TOOL 3: SPLIT / EXTRACT PDF -->
    <section class="tool-panel" data-tool-panel="pdf-split" id="panel-pdf-split" aria-labelledby="tab-btn-pdf-split">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Split &amp; Extract PDF Pages Locally</h2>
          <p class="panel-desc">Extract specific pages (like 1-3, 5) into a clean new PDF or burst every page into individual files.</p>
        </div>
      </div>

      <div class="tool-grid">
        <div>
          <div id="split-dropzone" class="dropzone">
            <input id="split-file-input" type="file" accept="application/pdf,.pdf" aria-label="Upload PDF file to split">
            <p class="dropzone-title">Drop a PDF document to inspect pages</p>
            <p class="dropzone-hint">Lossless page extraction — keeps crisp selectable text</p>
          </div>

          <div class="controls-grid">
            <div class="field full">
              <label for="split-range">Pages to Extract (e.g. 1-3, 5 &mdash; leave blank for all pages)</label>
              <input id="split-range" class="input mono" type="text" placeholder="1-2, 4">
            </div>
            <div class="field">
              <label for="split-rotate">Rotate Pages (Clockwise)</label>
              <select id="split-rotate" class="select">
                <option value="0" selected>0&deg; (Keep original)</option>
                <option value="90">90&deg; Right</option>
                <option value="180">180&deg; Flip</option>
                <option value="270">270&deg; Left</option>
              </select>
            </div>
            <div class="field">
              <label for="split-watermark">Diagonal Watermark Text (Optional)</label>
              <input id="split-watermark" class="input" type="text" maxlength="48" placeholder="e.g. SELF-ATTESTED / CONFIDENTIAL">
            </div>
          </div>

          <div class="btn-row">
            <button id="split-extract-btn" type="button" class="btn btn-primary" disabled>Extract Selected Pages</button>
            <button id="split-burst-btn" type="button" class="btn btn-secondary" disabled>Split All Individual Pages</button>
          </div>
          <div id="split-status" class="status-banner" role="status"></div>
        </div>

        <div class="output-box">
          <div class="metrics-bar">
            <div class="metric-cell">
              <span class="metric-label">Document</span>
              <span id="split-file-name" class="metric-value" style="font-size:13px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">—</span>
            </div>
            <div class="metric-cell">
              <span class="metric-label">Pages</span>
              <span id="split-stat-pages" class="metric-value">0</span>
            </div>
            <div class="metric-cell">
              <span class="metric-label">Size</span>
              <span id="split-stat-size" class="metric-value">—</span>
            </div>
          </div>
          <ul id="split-results-list" class="file-list"></ul>
        </div>
      </div>
    </section>

    <!-- TOOL 4: IMAGES TO COMPACT PDF -->
    <section class="tool-panel" data-tool-panel="img-to-pdf" id="panel-img-to-pdf" aria-labelledby="tab-btn-img-to-pdf">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Convert Photos &amp; Scans to Compact PDF</h2>
          <p class="panel-desc">Bundle mark sheets, ID scans, or receipts into an A4 PDF automatically compressed to fit under 200 KB or 500 KB portal limits.</p>
        </div>
      </div>

      <div class="tool-grid">
        <div>
          <div id="i2p-dropzone" class="dropzone">
            <input id="i2p-file-input" type="file" accept="image/jpeg,image/png,image/webp" multiple aria-label="Upload images to convert to PDF">
            <p class="dropzone-title">Drop JPG, PNG, or WebP document scans</p>
            <p class="dropzone-hint">Add multiple pages and arrange order before exporting</p>
          </div>

          <div class="controls-grid three-col">
            <div class="field">
              <label for="i2p-page-size">Page Format</label>
              <select id="i2p-page-size" class="select">
                <option value="A4">A4 Print</option>
                <option value="Letter">US Letter</option>
                <option value="Fit">Fit to Image</option>
              </select>
            </div>
            <div class="field">
              <label for="i2p-margin">Margin (pt)</label>
              <select id="i2p-margin" class="select">
                <option value="18">Clean (18 pt)</option>
                <option value="36">Standard (36 pt)</option>
                <option value="0">Zero Margin</option>
              </select>
            </div>
            <div class="field">
              <label for="i2p-quality">Size Target</label>
              <select id="i2p-quality" class="select">
                <option value="compact-200">Compact (~200 KB)</option>
                <option value="balanced-500">Balanced (~500 KB)</option>
                <option value="high">High Clarity</option>
              </select>
            </div>
          </div>

          <ul id="i2p-queue" class="file-list"></ul>

          <div class="btn-row">
            <label class="btn btn-secondary" style="cursor:pointer; margin:0;">
              Add Folder of Photos
              <input id="i2p-folder-input" type="file" webkitdirectory multiple hidden aria-label="Select local folder of images">
            </label>
            <button id="i2p-build-btn" type="button" class="btn btn-primary" disabled>Build PDF Locally</button>
            <button id="i2p-download-btn" type="button" class="btn btn-secondary" disabled>Download PDF</button>
            <button id="i2p-clear-btn" type="button" class="btn btn-secondary" disabled>Clear</button>
          </div>
          <div id="i2p-status" class="status-banner" role="status"></div>
        </div>

        <div class="output-box">
          <div class="metrics-bar">
            <div class="metric-cell">
              <span class="metric-label">Pages</span>
              <span id="i2p-stat-count" class="metric-value">0</span>
            </div>
            <div class="metric-cell">
              <span class="metric-label">Final PDF</span>
              <span id="i2p-stat-size" class="metric-value">—</span>
            </div>
            <div class="metric-cell">
              <span class="metric-label">Upload Sent</span>
              <span class="metric-value">0 KB</span>
            </div>
          </div>
          <div class="empty-state">
            Smart compression optimizes each scanned page to fit tight govt and job-portal PDF upload limits without server processing.
          </div>
        </div>
      </div>
    </section>

    <!-- TOOL 5: GST INVOICE, HRA RECEIPT & UPI QR -->
    <section class="tool-panel" data-tool-panel="doc-gen" id="panel-doc-gen" aria-labelledby="tab-btn-doc-gen">
      <div id="doc-gen-root">
        <div class="panel-header">
          <div>
            <h2 class="panel-title">Business &amp; Tax Document Studio</h2>
            <p class="panel-desc">Instant GST/Global Invoices (with scannable UPI QR inside PDF), HRA Rent Receipts, static UPI/Link QR PNGs, and Exam Negative-Marking Scorecards.</p>
          </div>
          <div class="preset-pills" style="margin-bottom:0;">
            <button type="button" class="preset-chip is-active" data-doc-mode="invoice" id="doc-mode-invoice">GST / Global Invoice</button>
            <button type="button" class="preset-chip" data-doc-mode="hra" id="doc-mode-hra">HRA Rent Receipt</button>
            <button type="button" class="preset-chip" data-doc-mode="qr" id="doc-mode-qr">UPI / Link QR</button>
            <button type="button" class="preset-chip" data-doc-mode="exam" id="doc-mode-exam">Exam Marks Calc</button>
          </div>
        </div>

        <!-- SUBMODE A: INVOICE -->
        <div id="doc-sub-invoice" class="tool-grid">
          <div>
            <div class="controls-grid three-col" style="margin-top:0;">
              <div class="field">
                <label for="inv-currency">Currency</label>
                <select id="inv-currency" class="select">
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </div>
              <div class="field">
                <label for="inv-tax-mode">Tax Type</label>
                <select id="inv-tax-mode" class="select">
                  <option value="cgst-sgst">CGST + SGST</option>
                  <option value="igst">IGST</option>
                  <option value="none">No Tax / Export</option>
                </select>
              </div>
              <div class="field">
                <label for="inv-tax-rate">Tax %</label>
                <input id="inv-tax-rate" class="input mono" type="number" min="0" max="50" value="18">
              </div>
            </div>

            <div class="controls-grid">
              <div class="field">
                <label for="inv-seller">Your Name / Studio</label>
                <input id="inv-seller" class="input" type="text" value="Aarav Digital Studio">
              </div>
              <div class="field">
                <label for="inv-gstin">GSTIN / Tax ID (Optional)</label>
                <input id="inv-gstin" class="input mono" type="text" placeholder="27ABCDE1234F1Z5">
              </div>
              <div class="field">
                <label for="inv-client">Bill To (Client Name)</label>
                <input id="inv-client" class="input" type="text" value="Northstar Retail Pvt Ltd">
              </div>
              <div class="field">
                <label for="inv-upi">UPI ID for PDF QR (INR mode)</label>
                <input id="inv-upi" class="input mono" type="text" placeholder="name@okicici">
              </div>
              <div class="field">
                <label for="inv-number">Invoice Number</label>
                <input id="inv-number" class="input mono" type="text" value="INV-2026-042">
              </div>
              <div class="field">
                <label for="inv-date">Invoice Date</label>
                <input id="inv-date" class="input mono" type="date" value="2026-12-27">
              </div>
            </div>

            <div style="margin-top:14px;">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <span style="font-size:12.5px;font-weight:700;color:var(--ink-secondary);">Line Items (Description • Qty • Rate)</span>
                <button id="inv-add-item" type="button" class="btn btn-secondary btn-sm">+ Add Item</button>
              </div>
              <div id="inv-items-wrap" class="line-items"></div>
            </div>

            <div class="btn-row">
              <button id="inv-download-btn" type="button" class="btn btn-primary">Download Invoice PDF</button>
            </div>
          </div>

          <div class="output-box">
            <div id="inv-paper-preview" class="paper-preview"></div>
          </div>
        </div>

        <!-- SUBMODE B: HRA RENT RECEIPT -->
        <div id="doc-sub-hra" class="tool-grid" style="display:none;">
          <div>
            <div class="controls-grid" style="margin-top:0;">
              <div class="field">
                <label for="hra-tenant">Tenant Full Name</label>
                <input id="hra-tenant" class="input" type="text" value="Priya Verma">
              </div>
              <div class="field">
                <label for="hra-rent">Monthly Rent (₹)</label>
                <input id="hra-rent" class="input mono" type="number" min="500" value="15000">
              </div>
              <div class="field">
                <label for="hra-period">Receipt Period</label>
                <input id="hra-period" class="input" type="text" value="Oct 2026 – Dec 2026">
              </div>
              <div class="field">
                <label for="hra-months">Number of Months (1–12)</label>
                <input id="hra-months" class="input mono" type="number" min="1" max="12" value="3">
              </div>
              <div class="field full">
                <label for="hra-address">Rented Property Address</label>
                <input id="hra-address" class="input" type="text" value="Flat 402, Green Park Residency, Pune 411014">
              </div>
              <div class="field">
                <label for="hra-landlord">Landlord Name</label>
                <input id="hra-landlord" class="input" type="text" value="Rajesh Kulkarni">
              </div>
              <div class="field">
                <label for="hra-pan">Landlord PAN (Required if rent &gt; ₹1L/yr)</label>
                <input id="hra-pan" class="input mono" type="text" placeholder="ABCDE1234F">
              </div>
            </div>

            <div id="hra-pan-warn" class="status-banner"></div>
            <div class="btn-row">
              <button id="hra-download-btn" type="button" class="btn btn-primary">Download HRA Receipt PDF</button>
            </div>
          </div>

          <div class="output-box">
            <div id="hra-paper-preview" class="paper-preview"></div>
          </div>
        </div>

        <!-- SUBMODE C: STANDALONE QR -->
        <div id="doc-sub-qr" class="tool-grid" style="display:none;">
          <div>
            <div class="controls-grid" style="margin-top:0;">
              <div class="field full">
                <label for="qr-type">QR Code Mode</label>
                <select id="qr-type" class="select">
                  <option value="upi">UPI Payment QR (GPay / PhonePe / Paytm)</option>
                  <option value="url">Website URL or Plain Text QR</option>
                </select>
              </div>
            </div>

            <div id="qr-upi-fields" class="controls-grid">
              <div class="field">
                <label for="qr-upi-id">UPI ID</label>
                <input id="qr-upi-id" class="input mono" type="text" value="localvault@upi">
              </div>
              <div class="field">
                <label for="qr-payee">Merchant / Payee Name</label>
                <input id="qr-payee" class="input" type="text" value="LocalVault Store">
              </div>
              <div class="field full">
                <label for="qr-amount">Fixed Amount in ₹ (Optional)</label>
                <input id="qr-amount" class="input mono" type="number" min="0" step="0.01" placeholder="Leave blank for any amount">
              </div>
            </div>

            <div id="qr-url-fields" class="controls-grid" style="display:none;">
              <div class="field full">
                <label for="qr-url-text">Website URL or Text</label>
                <input id="qr-url-text" class="input" type="text" value="https://localvault.tools">
              </div>
            </div>

            <div class="btn-row">
              <button id="qr-download-btn" type="button" class="btn btn-primary">Download High-Res PNG</button>
            </div>
          </div>

          <div class="output-box">
            <div class="preview-frame" style="flex-direction:column;gap:10px;">
              <canvas id="qr-preview-canvas" width="240" height="240"></canvas>
              <div id="qr-preview-caption" class="mono" style="font-size:12px;color:var(--ink-secondary);text-align:center;"></div>
            </div>
          </div>
        </div>

        <!-- SUBMODE D: EXAM SCORE & NEGATIVE MARKING -->
        <div id="doc-sub-exam" class="tool-grid" style="display:none;">
          <div>
            <div class="controls-grid">
              <div class="field">
                <label for="exam-preset">Competitive Exam Preset</label>
                <select id="exam-preset" class="select">
                  <option value="upsc" selected>UPSC CSE Prelims (+2 / -0.67)</option>
                  <option value="jee">NTA JEE Main (+4 / -1)</option>
                  <option value="neet">NTA NEET UG (+4 / -1)</option>
                  <option value="ssc-cgl">SSC CGL Tier-I (+2 / -0.5)</option>
                  <option value="ibps-po">IBPS / SBI PO Prelims (+1 / -0.25)</option>
                  <option value="gate">GATE 100-Mark (+1.54 / -0.51)</option>
                  <option value="custom">Custom Marking Scheme</option>
                </select>
              </div>
              <div class="field">
                <label for="exam-name">Exam / Mock Test Label</label>
                <input id="exam-name" class="input" type="text" value="UPSC CSE Prelims (GS-I)">
              </div>
              <div class="field">
                <label for="exam-total-q">Total Questions</label>
                <input id="exam-total-q" class="input mono" type="number" min="1" value="100">
              </div>
              <div class="field">
                <label for="exam-correct">Correct Answers</label>
                <input id="exam-correct" class="input mono" type="number" min="0" value="62">
              </div>
              <div class="field">
                <label for="exam-wrong">Wrong Answers</label>
                <input id="exam-wrong" class="input mono" type="number" min="0" value="16">
              </div>
              <div class="field">
                <label for="exam-pos">Marks per Correct (+)</label>
                <input id="exam-pos" class="input mono" type="number" min="0" step="0.01" value="2">
              </div>
              <div class="field">
                <label for="exam-neg">Negative per Wrong (-)</label>
                <input id="exam-neg" class="input mono" type="number" min="0" step="0.01" value="0.67">
              </div>
              <div class="field">
                <label for="exam-cutoff">Expected Cutoff Marks</label>
                <input id="exam-cutoff" class="input mono" type="number" step="0.5" value="95">
              </div>
            </div>
            <div class="btn-row">
              <button id="exam-download-btn" type="button" class="btn btn-primary">Download Exam Scorecard PDF</button>
            </div>
          </div>
          <div>
            <div class="preview-frame" style="align-items:stretch;padding:18px;">
              <div id="exam-preview" class="paper-sheet" style="width:100%;"></div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- TOOL 6: READ & EXTRACT DATA FROM LOCAL PDF -->
    <section class="tool-panel" data-tool-panel="pdf-extract" id="panel-pdf-extract" aria-labelledby="tab-btn-pdf-extract">
      <div class="panel-header">
        <div>
          <h2 class="panel-title">Read &amp; Extract Data from Local PDFs &amp; Folders (Offline)</h2>
          <p class="panel-desc">Fetch text, INR amounts, PAN/GSTIN/UPI IDs, Salary lines, or Exam marks directly from PDFs stored on your computer with zero server upload.</p>
        </div>
      </div>

      <div class="tool-grid">
        <div>
          <div id="extract-dropzone" class="dropzone">
            <input id="extract-file-input" type="file" accept="application/pdf,.pdf" multiple aria-label="Upload local PDF files to read and extract data">
            <p class="dropzone-title">Drop Salary Slip, Bank Statement, Invoice, or Marksheet PDFs</p>
            <p class="dropzone-hint">Supports single PDF, batch selection, whole folder, or password-locked PDFs</p>
          </div>

          <div class="controls-grid">
            <div class="field">
              <label for="extract-pdf-password">PDF Password (If Locked)</label>
              <input id="extract-pdf-password" class="input" type="password" placeholder="Optional password">
            </div>
            <div class="field" style="display:flex;align-items:flex-end;">
              <label class="btn btn-secondary" style="width:100%;justify-content:center;cursor:pointer;margin:0;">
                Pick Entire Folder of PDFs
                <input id="extract-folder-input" type="file" webkitdirectory multiple hidden aria-label="Select local folder of PDFs to extract">
              </label>
            </div>
          </div>

          <div class="field" style="margin-top:10px;">
            <label for="extract-text-output">Extracted Text (Page &amp; Column Aligned)</label>
            <textarea id="extract-text-output" class="input mono" rows="11" readonly placeholder="Extracted PDF text will appear here locally..."></textarea>
          </div>

          <div class="btn-row">
            <button id="extract-copy-btn" type="button" class="btn btn-primary" disabled>Copy Text</button>
            <button id="extract-txt-btn" type="button" class="btn btn-secondary" disabled>Download .txt</button>
            <button id="extract-json-btn" type="button" class="btn btn-secondary" disabled>Download JSON Data</button>
            <button id="extract-to-invoice-btn" type="button" class="btn btn-secondary" disabled>Send GSTIN / UPI to Invoice</button>
          </div>
          <div id="extract-status" class="status-banner" role="status"></div>
        </div>

        <div class="output-box">
          <div class="metrics-bar">
            <div class="metric-cell">
              <span class="metric-label">Pages</span>
              <span id="extract-stat-pages" class="metric-value">0</span>
            </div>
            <div class="metric-cell">
              <span class="metric-label">Words</span>
              <span id="extract-stat-words" class="metric-value">0</span>
            </div>
            <div class="metric-cell">
              <span class="metric-label">₹ Figures</span>
              <span id="extract-stat-amounts" class="metric-value">0</span>
            </div>
            <div class="metric-cell">
              <span class="metric-label">PAN / GSTIN</span>
              <span id="extract-stat-ids" class="metric-value">0</span>
            </div>
          </div>

          <div id="extract-entities-box" style="font-size:13.5px;line-height:1.55;">
            <div class="empty-state">
              Pick a local PDF (or folder) to automatically extract PAN, GSTIN, UPI IDs, dates, ₹ amounts, and Salary/Invoice lines inside browser RAM.
            </div>
          </div>
        </div>
      </div>
    </section>
  </div>`;
}

function renderLayout({
  basePath,
  seoTitle,
  metaDescription,
  canonicalUrl,
  activeNav,
  schemaJsonLd,
  pageConfig,
  bodyContent
}) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${esc(seoTitle)}</title>
  <meta name="description" content="${esc(metaDescription)}">
  <link rel="canonical" href="${esc(canonicalUrl)}">
  <meta property="og:title" content="${esc(seoTitle)}">
  <meta property="og:description" content="${esc(metaDescription)}">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="LocalVault Tools">
  <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
  <meta name="twitter:card" content="summary_large_image">
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='7' fill='%230D5C46'/%3E%3Ctext x='50%25' y='54%25' dominant-baseline='middle' text-anchor='middle' fill='white' font-family='monospace' font-weight='700' font-size='14'%3ELV%3C/text%3E%3C/svg%3E">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=JetBrains+Mono:wght@500;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <meta name="theme-color" content="#0D5C46">
  <link rel="manifest" href="${basePath}manifest.webmanifest">
  <link rel="stylesheet" href="${basePath}assets/main.css">
  ${schemaJsonLd ? `<script type="application/ld+json">${schemaJsonLd}</script>` : ''}
</head>
<body>
  <header class="site-header">
    <div class="container header-inner">
      <a href="${basePath}index.html" class="brand">
        <span class="brand-mark">LV</span>
        <span>${esc(site.brand)}</span>
      </a>
      <nav class="nav-links" aria-label="Primary">
        <a class="nav-link ${activeNav === 'home' ? 'is-active' : ''}" href="${basePath}index.html">All Tools</a>
        <a class="nav-link ${activeNav === 'image' ? 'is-active' : ''}" href="${basePath}tools/compress-image-to-20kb/index.html">Image KB</a>
        <a class="nav-link ${activeNav === 'pdf' ? 'is-active' : ''}" href="${basePath}tools/merge-pdf-offline/index.html">PDF Suite</a>
        <a class="nav-link ${activeNav === 'invoice' ? 'is-active' : ''}" href="${basePath}tools/gst-invoice-generator-india/index.html">GST Invoice</a>
        <a class="nav-link ${activeNav === 'roadmap' ? 'is-active' : ''}" href="${basePath}roadmap/index.html">How It Works</a>
      </nav>
      <div class="header-meta">
        <span class="privacy-note">100% Browser-Side • Zero Upload</span>
      </div>
    </div>
  </header>

  <main class="container">
    ${bodyContent}
  </main>

  <section id="customer-feedback-section" class="cpfb-section container" data-repo="localvault-tools" data-project="LocalVault Tools" data-lang="en" data-theme="light"></section>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div><strong>${esc(site.brand)}</strong> — Private document, exam-size &amp; freelance utilities processed locally in your browser.</div>
      <div class="footer-links">
        <a href="${basePath}index.html">Workspace</a>
        <a href="${basePath}roadmap/index.html">How It Works</a>
        <a href="${basePath}about/index.html">About</a>
        <a href="${basePath}privacy/index.html">Privacy Policy</a>
        <a href="${basePath}contact/index.html">Contact</a>
        <a href="${basePath}sitemap.xml">Sitemap</a>
      </div>
    </div>
  </footer>

  <script>window.__PAGE_CONFIG__ = ${JSON.stringify(pageConfig || {})}; window.__LV_BASE__ = ${JSON.stringify(basePath)};</script>
  <script src="${basePath}assets/vendor/pdf-lib.min.js"></script>
  <script src="${basePath}assets/vendor/qrcode.js"></script>
  <script src="${basePath}assets/js/core.js"></script>
  <script src="${basePath}assets/js/image-tool.js"></script>
  <script src="${basePath}assets/js/pdf-tools.js"></script>
  <script src="${basePath}assets/js/pdf-extractor.js"></script>
  <script src="${basePath}assets/js/doc-generator.js"></script>
  <script src="${basePath}assets/js/feedback-widget.js" defer></script>
  <script>
    document.addEventListener('DOMContentLoaded', function () {
      if (!window.LocalVault) return;
      window.LocalVault.initShell();
      window.LocalVault.initImageTool();
      window.LocalVault.initPdfMerge();
      window.LocalVault.initPdfSplit();
      window.LocalVault.initImgToPdf();
      window.LocalVault.initDocGenerator();
      window.LocalVault.initPdfExtractor();
    });
  </script>
</body>
</html>`;
}

function renderPresetCards(basePath, list) {
  return list
    .map(
      (p) => `
    <a class="directory-card" href="${basePath}tools/${esc(p.slug)}/index.html">
      <div>
        <div class="dir-meta">
          <span>${esc(p.category)}</span>
          <span class="dir-badge">${esc(p.badge)}</span>
        </div>
        <h3 class="dir-title">${esc(p.title)}</h3>
        <p class="dir-desc">${esc(p.subtitle)}</p>
      </div>
      <div style="font-size:12.5px;font-weight:700;color:var(--accent);">Open Tool →</div>
    </a>`
    )
    .join('\n');
}

function buildHomePage() {
  const schema = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: site.brand,
    url: BASE_URL,
    applicationCategory: 'UtilitiesApplication',
    operatingSystem: 'All',
    description: site.defaultDescription
  });

  const body = `
    <section class="page-hero">
      <h1 class="hero-title">Private document, image &amp; invoice tools — without uploading a single file.</h1>
      <p class="hero-subtitle">Resize exam signatures to exact 10–20 KB, merge or extract sensitive PDFs, compress document scans under 200 KB, and export GST/USD invoices with UPI QR codes entirely inside your browser.</p>
      <div class="trust-strip">
        <span class="trust-item"><span class="trust-dot"></span>Zero server upload or storage</span>
        <span class="trust-item"><span class="trust-dot"></span>No daily credit caps or signups</span>
        <span class="trust-item"><span class="trust-dot"></span>${presets.length} free browser tools ready to use</span>
      </div>
    </section>

    ${renderWorkspaceHtml()}

    <section class="section-block" aria-labelledby="directory-heading">
      <h2 id="directory-heading" class="section-heading">All Free Tools Directory (${presets.length} Tools)</h2>
      <p class="section-lead">Pick any tool below with pre-configured settings for exam forms, PDFs, signatures, and GST invoices — everything runs privately in your browser.</p>
      <div class="directory-grid">
        ${renderPresetCards('./', presets)}
      </div>
    </section>
  `;

  return renderLayout({
    basePath: './',
    seoTitle: `${site.brand} — Private Image KB Resizer, Offline PDF Suite & GST Invoice Generator`,
    metaDescription: site.defaultDescription,
    canonicalUrl: `${BASE_URL}/`,
    activeNav: 'home',
    schemaJsonLd: schema,
    pageConfig: { tool: 'image-kb', defaults: { presetId: 'exact-20kb' } },
    bodyContent: body
  });
}

function buildPresetPage(preset) {
  const related = presets.filter((p) => p.slug !== preset.slug).slice(0, 6);
  const faqEntities = (preset.faqs || []).map((f) => ({
    '@type': 'Question',
    name: f.q,
    acceptedAnswer: { '@type': 'Answer', text: f.a }
  }));

  const schema = JSON.stringify([
    {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: preset.title,
      url: `${BASE_URL}/tools/${preset.slug}/`,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'All',
      description: preset.metaDescription
    },
    ...(faqEntities.length
      ? [
          {
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: faqEntities
          }
        ]
      : [])
  ]);

  let activeNav = 'home';
  if (preset.tool === 'image-kb') activeNav = 'image';
  if (preset.tool === 'pdf-merge' || preset.tool === 'pdf-split' || preset.tool === 'img-to-pdf') activeNav = 'pdf';
  if (preset.tool === 'doc-gen') activeNav = 'invoice';

  const body = `
    <section class="page-hero">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="../../index.html">Home</a>
        <span>/</span>
        <span>${esc(preset.category)}</span>
        <span>/</span>
        <span>${esc(preset.title)}</span>
      </nav>
      <h1 class="hero-title">${esc(preset.title)}</h1>
      <p class="hero-subtitle">${esc(preset.subtitle)}</p>
      <div class="trust-strip">
        <span class="trust-item"><span class="trust-dot"></span>Pre-configured for ${esc(preset.badge)}</span>
        <span class="trust-item"><span class="trust-dot"></span>100% browser memory processing</span>
        <span class="trust-item"><span class="trust-dot"></span>Unlimited free exports</span>
      </div>
    </section>

    ${renderWorkspaceHtml()}

    <section class="two-col-info">
      <div class="info-card">
        <h2>Quick Specification Checklist</h2>
        <table class="spec-table">
          <tbody>
            ${(preset.specs || [])
              .map((s) => `<tr><th>${esc(s.label)}</th><td>${esc(s.value)}</td></tr>`)
              .join('')}
          </tbody>
        </table>
      </div>
      <div class="info-card">
        <h2>Frequently Asked Questions</h2>
        <div class="faq-list">
          ${(preset.faqs || [])
            .map(
              (f, idx) => `
            <details class="faq-item" ${idx === 0 ? 'open' : ''}>
              <summary>${esc(f.q)}</summary>
              <p>${esc(f.a)}</p>
            </details>`
            )
            .join('')}
        </div>
      </div>
    </section>

    <section class="section-block">
      <h2 class="section-heading">More Private Tools</h2>
      <div class="directory-grid">
        ${renderPresetCards('../../', related)}
      </div>
    </section>
  `;

  return renderLayout({
    basePath: '../../',
    seoTitle: preset.seoTitle,
    metaDescription: preset.metaDescription,
    canonicalUrl: `${BASE_URL}/tools/${preset.slug}/`,
    activeNav,
    schemaJsonLd: schema,
    pageConfig: { tool: preset.tool, title: preset.title, defaults: preset.defaults || {} },
    bodyContent: body
  });
}

function buildRoadmapPage() {
  const backlogPath = path.join(ROOT, 'data/backlog.json');
  let queue = [];
  if (fs.existsSync(backlogPath)) {
    try {
      queue = JSON.parse(fs.readFileSync(backlogPath, 'utf8')).queue || [];
    } catch (_) {
      queue = [];
    }
  }
  const upcomingRows = queue
    .slice(0, 5)
    .map((q, idx) => `<tr><th>Day +${idx + 1}</th><td>${esc(q.title)} <span class="dir-badge">${esc(q.badge)}</span></td></tr>`)
    .join('');

  const body = `
    <section class="page-hero">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="../index.html">Home</a>
        <span>/</span>
        <span>Automation &amp; Income Plan</span>
      </nav>
      <h1 class="hero-title">Automation &amp; Daily Auto-Publish Blueprint</h1>
      <p class="hero-subtitle">How LocalVault Tools automatically builds and publishes 1 high-intent utility page every day via GitHub Actions with near-zero ongoing maintenance.</p>
    </section>

    <div class="roadmap-grid">
      <article class="info-card">
        <h2>1. Daily Auto-Publish Status</h2>
        <table class="spec-table">
          <tbody>
            <tr><th>Live Tools Published</th><td>${presets.length} tools + sitemap.xml</td></tr>
            <tr><th>Queued in Backlog</th><td>${queue.length} validated tools ready</td></tr>
            <tr><th>Daily Schedule</th><td>09:30 AM IST (04:00 UTC) via GitHub Actions</td></tr>
            <tr><th>Server Cost</th><td>₹0 (Static GitHub Pages + Client-Side JS)</td></tr>
          </tbody>
        </table>
      </article>
      <article class="info-card">
        <h2>2. Automated Growth Engine</h2>
        <p>Every day <code>.github/workflows/daily-publish.yml</code> runs:</p>
        <pre class="code-block">npm run publish:daily</pre>
        <p style="margin-bottom:0;">It pops the next verified tool from <code>data/backlog.json</code>, appends it to <code>data/presets.json</code>, rebuilds all SEO HTML pages &amp; <code>sitemap.xml</code>, commits, and deploys live.</p>
      </article>
      <article class="info-card">
        <h2>3. Next Scheduled Tools</h2>
        <table class="spec-table">
          <tbody>
            ${upcomingRows || '<tr><th>Queue</th><td>All queued items published — refill backlog.json!</td></tr>'}
          </tbody>
        </table>
      </article>
      <article class="info-card">
        <h2>4. Layered Monetization Roadmap</h2>
        <table class="spec-table">
          <tbody>
            <tr><th>Month 1–3</th><td>Daily drip-publishing grows indexable tool pages from ${presets.length} → ${presets.length + queue.length}+</td></tr>
            <tr><th>Month 3–6</th><td>Enable Google AdSense + high-intent Fintech / Hosting / SaaS affiliates</td></tr>
            <tr><th>Scale Stage</th><td>Pro ZIP Batch Export &amp; custom invoice templates via Razorpay / LemonSqueezy</td></tr>
          </tbody>
        </table>
      </article>
    </div>
  `;

  return renderLayout({
    basePath: '../',
    seoTitle: `Automation & Daily Publishing Blueprint — ${site.brand}`,
    metaDescription: 'How LocalVault Tools automates daily tool publishing via GitHub Actions and builds low-maintenance revenue streams.',
    canonicalUrl: `${BASE_URL}/roadmap/`,
    activeNav: 'roadmap',
    schemaJsonLd: '',
    pageConfig: {},
    bodyContent: body
  });
}

function buildInfoPage({ slug, title, description, bodyHtml }) {
  return renderLayout({
    basePath: '../',
    seoTitle: `${title} — ${site.brand}`,
    metaDescription: description,
    canonicalUrl: `${BASE_URL}/${slug}/`,
    activeNav: '',
    schemaJsonLd: '',
    pageConfig: {},
    bodyContent: `
      <section class="page-hero">
        <nav class="breadcrumb" aria-label="Breadcrumb">
          <a href="../index.html">Home</a>
          <span>/</span>
          <span>${esc(title)}</span>
        </nav>
        <h1 class="hero-title">${esc(title)}</h1>
        <p class="hero-subtitle">${esc(description)}</p>
      </section>
      <div class="info-card" style="margin-top:8px;">
        ${bodyHtml}
      </div>
    `
  });
}

function buildSitemap() {
  const today = new Date().toISOString().slice(0, 10);
  const urls = [
    { loc: `${BASE_URL}/`, priority: '1.0' },
    { loc: `${BASE_URL}/roadmap/`, priority: '0.6' },
    { loc: `${BASE_URL}/about/`, priority: '0.5' },
    { loc: `${BASE_URL}/privacy/`, priority: '0.5' },
    { loc: `${BASE_URL}/contact/`, priority: '0.5' },
    ...presets.map((p) => ({ loc: `${BASE_URL}/tools/${p.slug}/`, priority: '0.9' }))
  ];

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls
  .map(
    (u) => `  <url>
    <loc>${esc(u.loc)}</loc>
    <lastmod>${today}</lastmod>
    <priority>${u.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>
`;
}

function buildSite() {
  fs.rmSync(DIST, { recursive: true, force: true });
  ensureDir(DIST);

  // Copy CSS, JS & Vendored Offline Libraries
  copyFile(path.join(ROOT, 'src/styles/main.css'), path.join(DIST, 'assets/main.css'));
  copyFile(path.join(ROOT, 'src/icon.svg'), path.join(DIST, 'assets/icon.svg'));
  copyFile(path.join(ROOT, 'src/manifest.webmanifest'), path.join(DIST, 'manifest.webmanifest'));
  for (const jsFile of ['core.js', 'image-tool.js', 'pdf-tools.js', 'pdf-extractor.js', 'doc-generator.js', 'feedback-widget.js']) {
    copyFile(path.join(ROOT, 'src/js', jsFile), path.join(DIST, 'assets/js', jsFile));
  }
  if (fs.existsSync(path.join(ROOT, 'src/vendor'))) {
    fs.cpSync(path.join(ROOT, 'src/vendor'), path.join(DIST, 'assets/vendor'), { recursive: true });
  }
  copyFile(
    path.join(ROOT, 'node_modules/pdf-lib/dist/pdf-lib.min.js'),
    path.join(DIST, 'assets/vendor/pdf-lib.min.js')
  );
  copyFile(
    path.join(ROOT, 'node_modules/qrcode-generator/dist/qrcode.js'),
    path.join(DIST, 'assets/vendor/qrcode.js')
  );

  // Render Root Index
  fs.writeFileSync(path.join(DIST, 'index.html'), buildHomePage());

  // Render Roadmap Page
  ensureDir(path.join(DIST, 'roadmap'));
  fs.writeFileSync(path.join(DIST, 'roadmap/index.html'), buildRoadmapPage());

  // Render AdSense Trust Pages (About, Privacy Policy, Contact)
  const infoPages = [
    {
      slug: 'about',
      title: 'About LocalVault Tools',
      description: 'Privacy-first browser utilities built so sensitive documents and images never leave your device.',
      bodyHtml: `
        <h2>Why LocalVault Tools Exists</h2>
        <p>Most online image resizers and PDF tools require uploading Aadhaar cards, bank statements, signatures, and tax invoices to unknown remote servers—or lock basic exports behind daily credit caps.</p>
        <p>${esc(site.brand)} performs every calculation, canvas compression, PDF merge/split, and invoice/receipt rendering strictly inside local JavaScript memory on your own device.</p>
        <h2>Core Principles</h2>
        <ul>
          <li><strong>Zero File Uploads:</strong> Files stay inside your browser session and are discarded the moment you close the tab.</li>
          <li><strong>Exact Specifications:</strong> Built around verified exam, visa, banking, and business document limits.</li>
          <li><strong>Always Accessible:</strong> Free, fast static tools with zero login friction.</li>
        </ul>
      `
    },
    {
      slug: 'privacy',
      title: 'Privacy Policy',
      description: 'How LocalVault Tools handles your files, analytics, and advertising cookies.',
      bodyHtml: `
        <h2>1. Local File Processing (Zero Upload)</h2>
        <p>All image resizing, signature enhancement, PDF merging/splitting, QR generation, and invoice/receipt creation happen locally inside your web browser. We never upload, store, inspect, or transmit your documents or photos to any server.</p>
        <h2>2. Analytics &amp; Advertising</h2>
        <p>To keep these tools free, ${esc(site.brand)} may use standard privacy-respecting web analytics and third-party advertising networks (such as Google AdSense) after traffic approval. Third-party vendors may use cookies to serve relevant ads based on prior visits. You may opt out of personalized advertising via Google Ad Settings.</p>
        <h2>3. External Links</h2>
        <p>Pages may contain links to official government portals or recommended software partners. We are not responsible for external privacy policies.</p>
      `
    },
    {
      slug: 'contact',
      title: 'Contact & Feedback',
      description: 'Request a new exam/visa preset, report a bug, or reach out for partnerships.',
      bodyHtml: `
        <h2>Suggest a New Tool or Preset</h2>
        <p>Need a specific exam photo size, file format converter, or document generator added to our automated daily pipeline? Open an issue or discussion in our public GitHub repository so it can be queued and shipped automatically.</p>
        <p><strong>Disclaimer:</strong> Always verify final exam, passport, GST, or Income Tax submission requirements against official government notifications before uploading forms.</p>
      `
    }
  ];

  for (const page of infoPages) {
    ensureDir(path.join(DIST, page.slug));
    fs.writeFileSync(path.join(DIST, page.slug, 'index.html'), buildInfoPage(page));
  }

  // Render All Programmatic Tool Pages
  for (const preset of presets) {
    const dir = path.join(DIST, 'tools', preset.slug);
    ensureDir(dir);
    fs.writeFileSync(path.join(dir, 'index.html'), buildPresetPage(preset));
  }

  // Render Sitemap & Robots
  fs.writeFileSync(path.join(DIST, 'sitemap.xml'), buildSitemap());
  fs.writeFileSync(
    path.join(DIST, 'robots.txt'),
    `User-agent: *\nAllow: /\n\nSitemap: ${BASE_URL}/sitemap.xml\n`
  );

  console.log(`Built ${presets.length + 5} HTML pages + sitemap.xml into ${DIST}`);
}

buildSite();

