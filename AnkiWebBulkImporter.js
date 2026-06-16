// ==UserScript==
// @name         AnkiWeb Bulk Card Importer
// @namespace    http://tampermonkey.net/
// @version      1.0
// @description  Bulk import flashcards into AnkiWeb from copied text (e.g. Knowt exports)
// @match        https://ankiuser.net/add
// @grant        GM_addStyle
// ==/UserScript==

(function () {
  'use strict';

  GM_addStyle(`
    #bulk-import-toggle {
      position: fixed;
      bottom: 20px;
      right: 20px;
      z-index: 99999;
      background: #2196F3;
      color: #fff;
      border: none;
      border-radius: 50%;
      width: 56px;
      height: 56px;
      font-size: 24px;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      transition: background 0.2s;
    }
    #bulk-import-toggle:hover { background: #1976D2; }

    #bulk-import-panel {
      display: none;
      position: fixed;
      top: 0; left: 0; right: 0; bottom: 0;
      z-index: 100000;
      background: rgba(0,0,0,0.5);
      justify-content: center;
      align-items: center;
    }
    #bulk-import-panel.open { display: flex; }

    #bulk-import-inner {
      background: #fff;
      border-radius: 12px;
      padding: 28px 32px;
      width: 720px;
      max-width: 95vw;
      max-height: 90vh;
      overflow-y: auto;
      box-shadow: 0 8px 32px rgba(0,0,0,0.25);
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    }

    #bulk-import-inner h2 {
      margin: 0 0 6px 0;
      font-size: 20px;
      color: #1a1a1a;
    }
    #bulk-import-inner .bi-subtitle {
      margin: 0 0 18px 0;
      font-size: 13px;
      color: #777;
    }

    .bi-row {
      display: flex;
      gap: 16px;
      margin-bottom: 14px;
    }
    .bi-field { flex: 1; }
    .bi-field label {
      display: block;
      font-size: 13px;
      font-weight: 600;
      color: #444;
      margin-bottom: 4px;
    }
    .bi-field input, .bi-field select {
      width: 100%;
      padding: 7px 10px;
      border: 1px solid #ccc;
      border-radius: 6px;
      font-size: 14px;
      box-sizing: border-box;
    }
    .bi-field input:focus, .bi-field select:focus {
      outline: none;
      border-color: #2196F3;
      box-shadow: 0 0 0 2px rgba(33,150,243,0.15);
    }
    .bi-field .bi-hint {
      font-size: 11px;
      color: #999;
      margin-top: 3px;
    }

    #bi-bulk-text {
      width: 100%;
      min-height: 220px;
      padding: 12px;
      border: 1px solid #ccc;
      border-radius: 6px;
      font-family: 'Consolas', 'Monaco', monospace;
      font-size: 13px;
      resize: vertical;
      box-sizing: border-box;
      line-height: 1.5;
    }
    #bi-bulk-text:focus {
      outline: none;
      border-color: #2196F3;
      box-shadow: 0 0 0 2px rgba(33,150,243,0.15);
    }

    .bi-actions {
      display: flex;
      gap: 10px;
      align-items: center;
      margin-top: 16px;
    }
    .bi-btn {
      padding: 9px 20px;
      border: none;
      border-radius: 6px;
      font-size: 14px;
      font-weight: 600;
      cursor: pointer;
      transition: background 0.15s;
    }
    .bi-btn-primary { background: #2196F3; color: #fff; }
    .bi-btn-primary:hover { background: #1976D2; }
    .bi-btn-primary:disabled { background: #90CAF9; cursor: not-allowed; }
    .bi-btn-secondary { background: #e0e0e0; color: #333; }
    .bi-btn-secondary:hover { background: #ccc; }
    .bi-btn-danger { background: #ef5350; color: #fff; }
    .bi-btn-danger:hover { background: #d32f2f; }

    #bi-status {
      margin-left: auto;
      font-size: 13px;
      color: #555;
      font-weight: 500;
    }

    #bi-preview {
      margin-top: 14px;
      max-height: 180px;
      overflow-y: auto;
      border: 1px solid #e0e0e0;
      border-radius: 6px;
      display: none;
    }
    #bi-preview table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    #bi-preview th {
      background: #f5f5f5;
      padding: 6px 10px;
      text-align: left;
      font-weight: 600;
      color: #555;
      position: sticky;
      top: 0;
    }
    #bi-preview td {
      padding: 6px 10px;
      border-top: 1px solid #eee;
      color: #333;
      max-width: 300px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    #bi-preview tr:nth-child(even) td { background: #fafafa; }
    #bi-preview tr.bi-error td { background: #fff3f3; color: #c62828; }

    #bi-progress-bar {
      display: none;
      margin-top: 12px;
      height: 6px;
      background: #e0e0e0;
      border-radius: 3px;
      overflow: hidden;
    }
    #bi-progress-fill {
      height: 100%;
      background: #2196F3;
      width: 0%;
      transition: width 0.3s;
      border-radius: 3px;
    }

    .bi-escape-legend {
      font-size: 11px;
      color: #999;
      margin-top: 4px;
    }
    .bi-escape-legend code {
      background: #f0f0f0;
      padding: 1px 4px;
      border-radius: 3px;
      font-size: 11px;
    }
  `);

  // --- Build UI ---
  const toggle = document.createElement('button');
  toggle.id = 'bulk-import-toggle';
  toggle.title = 'Bulk Import Cards';
  toggle.textContent = '⚡';
  document.body.appendChild(toggle);

  const panel = document.createElement('div');
  panel.id = 'bulk-import-panel';
  panel.innerHTML = `
    <div id="bulk-import-inner">
      <h2>⚡ Bulk Card Importer</h2>
      <p class="bi-subtitle">Paste your exported flashcards below. Supports thousands of cards.</p>

      <div class="bi-row">
        <div class="bi-field">
          <label>Term ↔ Definition Delimiter</label>
          <input type="text" id="bi-delim-td" value="\\t" />
          <div class="bi-hint bi-escape-legend">
            Escapes: <code>\\t</code> = tab, <code>\\n</code> = newline
          </div>
        </div>
        <div class="bi-field">
          <label>Card Separator</label>
          <input type="text" id="bi-delim-card" value="\\n\\n" />
          <div class="bi-hint bi-escape-legend">
            Use <code>\\n\\n</code> (blank line) if cards contain newlines. Or try <code>---</code> etc.
          </div>
        </div>
      </div>

      <div class="bi-row">
        <div class="bi-field">
          <label>Tags (optional, space-separated)</label>
          <input type="text" id="bi-tags" placeholder="e.g. knowt cpp chapter1" />
        </div>
        <div class="bi-field">
          <label>Delay between cards (ms)</label>
          <input type="number" id="bi-delay" value="1500" min="500" max="10000" step="100" />
          <div class="bi-hint">Lower = faster but may hit rate limits. 1500ms recommended.</div>
        </div>
      </div>

      <div class="bi-row">
        <div class="bi-field">
          <label>Front = </label>
          <select id="bi-front-is">
            <option value="term">Term (first part)</option>
            <option value="definition">Definition (second part)</option>
          </select>
        </div>
      </div>

      <label style="font-size:13px;font-weight:600;color:#444;margin-bottom:4px;display:block;">
        Paste cards here
      </label>
      <textarea id="bi-bulk-text" placeholder="term1[delimiter]definition1[separator]term2[delimiter]definition2..."></textarea>

      <div id="bi-preview"></div>
      <div id="bi-progress-bar"><div id="bi-progress-fill"></div></div>

      <div class="bi-actions">
        <button class="bi-btn bi-btn-secondary" id="bi-preview-btn">Preview</button>
        <button class="bi-btn bi-btn-primary" id="bi-import-btn">Import All</button>
        <button class="bi-btn bi-btn-danger" id="bi-stop-btn" style="display:none;">Stop</button>
        <button class="bi-btn bi-btn-secondary" id="bi-close-btn">Close</button>
        <span id="bi-status"></span>
      </div>
    </div>
  `;
  document.body.appendChild(panel);

  // --- Helpers ---
  function resolveEscapes(str) {
    return str.replace(/\\t/g, '\t').replace(/\\n/g, '\n').replace(/\\r/g, '\r');
  }

  function parseCards() {
    const raw = document.getElementById('bi-bulk-text').value;
    if (!raw.trim()) return [];

    const tdDelim = resolveEscapes(document.getElementById('bi-delim-td').value);
    const cardDelim = resolveEscapes(document.getElementById('bi-delim-card').value);
    const frontIs = document.getElementById('bi-front-is').value;

    const cardChunks = raw.split(cardDelim);
    const cards = [];

    for (let i = 0; i < cardChunks.length; i++) {
      const chunk = cardChunks[i].trim();
      if (!chunk) continue;

      const idx = chunk.indexOf(tdDelim);
      if (idx === -1) {
        cards.push({ front: chunk, back: '', error: 'No delimiter found', line: i + 1 });
        continue;
      }

      const first = chunk.substring(0, idx).trim();
      const second = chunk.substring(idx + tdDelim.length).trim();

      if (frontIs === 'term') {
        cards.push({ front: first, back: second, line: i + 1 });
      } else {
        cards.push({ front: second, back: first, line: i + 1 });
      }
    }
    return cards;
  }

  function showPreview() {
    const cards = parseCards();
    const previewEl = document.getElementById('bi-preview');
    if (cards.length === 0) {
      previewEl.style.display = 'none';
      setStatus('No cards parsed.');
      return;
    }

    const maxShow = Math.min(cards.length, 50);
    let html = `<table><tr><th>#</th><th>Front</th><th>Back</th><th></th></tr>`;
    for (let i = 0; i < maxShow; i++) {
      const c = cards[i];
      const cls = c.error ? ' class="bi-error"' : '';
      const errMsg = c.error ? `⚠ ${c.error}` : '✓';
      html += `<tr${cls}><td>${c.line}</td><td>${esc(c.front)}</td><td>${esc(c.back)}</td><td>${errMsg}</td></tr>`;
    }
    if (cards.length > maxShow) {
      html += `<tr><td colspan="4" style="text-align:center;color:#999;">… and ${cards.length - maxShow} more cards</td></tr>`;
    }
    html += `</table>`;
    previewEl.innerHTML = html;
    previewEl.style.display = 'block';
    setStatus(`${cards.length} cards parsed. ${cards.filter(c => c.error).length} with issues.`);
  }

  function esc(str) {
    const d = document.createElement('div');
    d.textContent = str.substring(0, 120);
    return d.innerHTML + (str.length > 120 ? '…' : '');
  }

  function setStatus(msg) {
    document.getElementById('bi-status').textContent = msg;
  }

  function setProgress(pct) {
    document.getElementById('bi-progress-fill').style.width = pct + '%';
  }

  // Convert plain text to HTML, preserving newlines, tabs, and multiple spaces
  function textToHtml(text) {
    // 1. Escape HTML entities
    const escaped = text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
    // 2. Convert tabs to non-breaking spaces (4-wide)
    const tabbed = escaped.replace(/\t/g, '&nbsp;&nbsp;&nbsp;&nbsp;');
    // 3. Preserve runs of multiple spaces (keep first space normal for wrapping)
    const spaced = tabbed.replace(/ {2,}/g, (m) => ' ' + '&nbsp;'.repeat(m.length - 1));
    // 4. Convert newlines to <br>
    const lined = spaced.replace(/\n/g, '<br>');
    return lined;
  }

  // --- Card submission via AnkiWeb's own form ---
  let stopRequested = false;

  async function submitCard(front, back, tags) {
    // Fill in the Front field
    const frontField = document.querySelectorAll('.form-control.field');
    const backField = frontField[1];
    const frontEl = frontField[0];

    if (!frontEl || !backField) throw new Error('Could not find Front/Back fields on page');

    frontEl.innerHTML = textToHtml(front);
    frontEl.dispatchEvent(new Event('input', { bubbles: true }));
    frontEl.dispatchEvent(new Event('change', { bubbles: true }));

    backField.innerHTML = textToHtml(back);
    backField.dispatchEvent(new Event('input', { bubbles: true }));
    backField.dispatchEvent(new Event('change', { bubbles: true }));

    // Fill tags
    const tagsInput = document.querySelector('input.form-control[type="text"]');
    if (tagsInput && tags) {
      const nativeSetter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype, 'value'
      ).set;
      nativeSetter.call(tagsInput, tags);
      tagsInput.dispatchEvent(new Event('input', { bubbles: true }));
      tagsInput.dispatchEvent(new Event('change', { bubbles: true }));
    }

    // Small pause to let framework pick up changes
    await sleep(200);

    // Click the Add button
    const addBtn = document.querySelector('button.btn.btn-primary');
    if (!addBtn) throw new Error('Could not find Add button');
    addBtn.click();

    // Wait for the form to process
    await sleep(400);
  }

  function sleep(ms) {
    return new Promise(r => setTimeout(r, ms));
  }

  async function runImport() {
    const cards = parseCards().filter(c => !c.error);
    if (cards.length === 0) {
      setStatus('No valid cards to import.');
      return;
    }

    const delay = parseInt(document.getElementById('bi-delay').value) || 1500;
    const tags = document.getElementById('bi-tags').value.trim();
    const importBtn = document.getElementById('bi-import-btn');
    const stopBtn = document.getElementById('bi-stop-btn');
    const progressBar = document.getElementById('bi-progress-bar');

    importBtn.disabled = true;
    stopBtn.style.display = 'inline-block';
    progressBar.style.display = 'block';
    stopRequested = false;

    let success = 0;
    let failed = 0;

    for (let i = 0; i < cards.length; i++) {
      if (stopRequested) {
        setStatus(`Stopped. ${success} added, ${failed} failed, ${cards.length - i} remaining.`);
        break;
      }

      setStatus(`Adding card ${i + 1} / ${cards.length}...`);
      setProgress(((i + 1) / cards.length) * 100);

      try {
        await submitCard(cards[i].front, cards[i].back, tags);
        success++;
      } catch (e) {
        console.error(`Card ${i + 1} failed:`, e);
        failed++;
      }

      if (i < cards.length - 1) {
        await sleep(delay);
      }
    }

    if (!stopRequested) {
      setStatus(`Done! ${success} added, ${failed} failed.`);
    }

    importBtn.disabled = false;
    stopBtn.style.display = 'none';
  }

  // --- Event Listeners ---
  toggle.addEventListener('click', () => panel.classList.add('open'));

  document.getElementById('bi-close-btn').addEventListener('click', () => {
    panel.classList.remove('open');
  });

  panel.addEventListener('click', (e) => {
    if (e.target === panel) panel.classList.remove('open');
  });

  document.getElementById('bi-preview-btn').addEventListener('click', showPreview);
  document.getElementById('bi-import-btn').addEventListener('click', runImport);
  document.getElementById('bi-stop-btn').addEventListener('click', () => {
    stopRequested = true;
    setStatus('Stopping after current card...');
  });

})();