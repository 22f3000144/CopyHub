/* ════════════════════════════════════════════
   modern.js  –  CopyHub Additional Enhancements
   Loaded AFTER notes.js
   ════════════════════════════════════════════ */
// CopyHub
'use strict';
// modern
/* ── AUTO-SAVE INDICATOR ── */
(function () {
  let saveIndicator;
  const orig = window.saveWork;
  window.saveWork = function (silent) {
    orig(silent);
    if (!silent) pulseStatus();
  };
  function pulseStatus() {
    const bar = document.getElementById('statusBar');
    if (!bar) return;
    bar.style.background = 'rgba(16,185,129,0.12)';
    setTimeout(() => { bar.style.background = ''; }, 800);
  }
})();

/* ── KEYBOARD SHORTCUT HINT ON FIRST LOAD ── */
(function () {
  const shown = localStorage.getItem('mc_hint_shown');
  if (!shown) {
    setTimeout(() => {
      if (window.showToast) showToast('Press ? to see keyboard shortcuts');
      localStorage.setItem('mc_hint_shown', '1');
    }, 1500);
  }
})();

/* ── SMOOTH PAGE TITLE EDIT on double-click ── */
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('pagesList').addEventListener('dblclick', (e) => {
    const item = e.target.closest('.page-item');
    if (!item) return;
    const nameEl = item.querySelector('.page-item-name');
    const idx = [...item.parentElement.children].indexOf(item);
    const page = STATE.pages[idx];
    if (!page) return;
    nameEl.contentEditable = 'true';
    nameEl.focus();
    const range = document.createRange();
    range.selectNodeContents(nameEl);
    window.getSelection().removeAllRanges();
    window.getSelection().addRange(range);

    function commit() {
      nameEl.contentEditable = 'false';
      page.name = nameEl.textContent.trim() || page.name;
      nameEl.textContent = page.name;
      saveWork(true);
    }
    nameEl.addEventListener('blur', commit, { once: true });
    nameEl.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') { ev.preventDefault(); commit(); }
      if (ev.key === 'Escape') { nameEl.contentEditable = 'false'; }
    });
  });
});

/* ── DRAG & DROP FILES ONTO PAGE ── */
document.addEventListener('DOMContentLoaded', () => {
  const container = document.getElementById('bgContainer');

  container.addEventListener('dragover', (e) => {
    e.preventDefault();
    container.style.outline = '3px dashed var(--accent)';
    container.style.outlineOffset = '-6px';
  });

  container.addEventListener('dragleave', () => {
    container.style.outline = '';
    container.style.outlineOffset = '';
  });

  container.addEventListener('drop', (e) => {
    e.preventDefault();
    container.style.outline = '';
    container.style.outlineOffset = '';
    const files = e.dataTransfer.files;
    [...files].forEach(file => {
      if (!file.type.startsWith('image/')) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const rect = container.getBoundingClientRect();
        const x = e.clientX - rect.left - 100;
        const y = e.clientY - rect.top - 60;
        const page = STATE.pages[STATE.currentPageIndex];
        const id = 'img_' + Date.now();
        const data = { id, type: 'image', src: ev.target.result, x, y, w: 220, h: 'auto' };
        page.elements.push(data);
        const img = buildImageElement(data);
        container.appendChild(img);
        pushUndo();
        showToast('Image dropped ✓');
      };
      reader.readAsDataURL(file);
    });
  });
});

/* ── CONTEXT MENU ── */
(function () {
  const menu = document.createElement('div');
  menu.id = 'contextMenu';
  menu.style.cssText = `
    position: fixed; z-index: 9999; background: var(--surface);
    border: 1px solid var(--border); border-radius: var(--radius);
    box-shadow: var(--shadow-lg); min-width: 160px; overflow: hidden;
    display: none; font-family: var(--font-ui); font-size: 13px;
  `;

  function menuItem(icon, label, action) {
    const btn = document.createElement('button');
    btn.style.cssText = 'display:flex;align-items:center;gap:8px;width:100%;padding:9px 14px;border:none;background:none;cursor:pointer;color:var(--text);font-family:var(--font-ui);font-size:13px;';
    btn.innerHTML = `<i class="fa ${icon}" style="color:var(--text-muted);width:14px;"></i> ${label}`;
    btn.addEventListener('click', () => { menu.style.display = 'none'; action(); });
    btn.addEventListener('mouseenter', () => { btn.style.background = 'var(--surface2)'; });
    btn.addEventListener('mouseleave', () => { btn.style.background = 'none'; });
    return btn;
  }

  document.addEventListener('DOMContentLoaded', () => {
    document.body.appendChild(menu);

    document.getElementById('bgContainer').addEventListener('contextmenu', (e) => {
      e.preventDefault();
      menu.innerHTML = '';

      const rect = document.getElementById('bgContainer').getBoundingClientRect();
      const x = (e.clientX - rect.left) / STATE.zoom;
      const y = (e.clientY - rect.top)  / STATE.zoom;

      if (STATE.selectedEl) {
        menu.appendChild(menuItem('fa-copy', 'Duplicate', () => duplicateSelected()));
        menu.appendChild(menuItem('fa-trash', 'Delete', () => deleteSelected()));
        const sep = document.createElement('div');
        sep.style.cssText = 'border-top:1px solid var(--border);margin:4px 0;';
        menu.appendChild(sep);
      }

      menu.appendChild(menuItem('fa-font', 'Add Text Here', () => createTextElement(x, y)));
      menu.appendChild(menuItem('fa-note-sticky', 'Add Sticky Note', () => createStickyNote(x, y)));
      menu.appendChild(menuItem('fa-rotate-left', 'Undo', () => undo()));

      menu.style.display = 'block';
      let left = e.clientX, top = e.clientY;
      if (left + 180 > window.innerWidth) left -= 180;
      if (top + menu.offsetHeight > window.innerHeight) top -= menu.offsetHeight;
      menu.style.left = left + 'px';
      menu.style.top  = top  + 'px';
    });

    document.addEventListener('click', () => { menu.style.display = 'none'; });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') menu.style.display = 'none'; });
  });
})();

/* ── DUPLICATE ── */
function duplicateSelected() {
  if (!STATE.selectedEl) return;
  const { data } = STATE.selectedEl;
  const page = STATE.pages[STATE.currentPageIndex];
  const copy = JSON.parse(JSON.stringify(data));
  copy.id = 'el_' + Date.now();
  copy.x += 20;
  copy.y += 20;
  page.elements.push(copy);
  rebuildElement(copy);
  pushUndo();
  showToast('Duplicated');
}
window.duplicateSelected = duplicateSelected;

/* ── PRINT ── */
window.printPage = function () {
  window.print();
};

/* ── PAGE INDICATOR  (shown in zen mode) ── */
document.addEventListener('DOMContentLoaded', () => {
  const indicator = document.createElement('div');
  indicator.id = 'zenPageIndicator';
  indicator.style.cssText = `
    position: fixed; top: 12px; left: 50%; transform: translateX(-50%);
    background: rgba(0,0,0,0.5); color: #fff; border-radius: 20px;
    padding: 4px 14px; font-size: 12px; z-index: 400; display: none;
    font-family: var(--font-ui); backdrop-filter: blur(4px);
  `;
  document.body.appendChild(indicator);

  document.getElementById('zenModeBtn').addEventListener('click', () => {
    const zen = document.body.classList.contains('zen-mode');
    indicator.style.display = zen ? 'block' : 'none';
    if (zen) updateZenIndicator();
  });

  function updateZenIndicator() {
    const page = STATE.pages[STATE.currentPageIndex];
    if (page) indicator.textContent = `✍️ ${page.name} — Press F to exit`;
  }
});
