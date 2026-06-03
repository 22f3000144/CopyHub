/* ════════════════════════════════════════════
   notes.js  –  MyCopy Core Engine
   Original functionality preserved.
   Enhanced with undo/redo, multi-page, search, draw.
   ════════════════════════════════════════════ */

'use strict';

/* ── STATE ── */
const STATE = {
  pages: [],                // array of page data objects
  currentPageIndex: 0,
  selectedEl: null,
  dragData: null,
  resizeData: null,
  undoStack: [],
  redoStack: [],
  drawMode: false,
  isEraser: false,
  drawCtx: null,
  drawHistory: [],          // per-page draw snapshots
  sessionStart: Date.now(),
  zoom: 1,
  format: {
    bold: false,
    italic: false,
    underline: false,
    align: 'left',
  },
};

/* ── INIT ── */
document.addEventListener('DOMContentLoaded', () => {
  initDrawCanvas();
  initPages();
  initToolbar();
  initCanvasClick();
  initKeyboard();
  initFilePickers();
  startSessionTimer();
  renderPagesList();
  updateStats();
});

/* ════════════════════════════════════════════
   PAGES
   ════════════════════════════════════════════ */

function initPages() {
  const saved = loadFromStorage('mc_pages');
  if (saved && saved.length) {
    STATE.pages = saved;
    STATE.currentPageIndex = 0;
    renderCurrentPage();
  } else {
    addPage(false);
  }
}

function addPage(render = true) {
  const id = 'page_' + Date.now();
  STATE.pages.push({
    id,
    name: 'Page ' + (STATE.pages.length + 1),
    paperStyle: 'lined-paper',
    background: null,
    elements: [],
    drawData: null,
  });
  STATE.currentPageIndex = STATE.pages.length - 1;
  if (render) { renderCurrentPage(); renderPagesList(); }
  else { renderCurrentPage(); renderPagesList(); }
  showToast('New page added');
}

function switchPage(index) {
  saveCurrentPageState();
  STATE.currentPageIndex = index;
  STATE.selectedEl = null;
  renderCurrentPage();
  renderPagesList();
}

function deletePage(index) {
  if (STATE.pages.length === 1) { showToast('Cannot delete the last page'); return; }
  STATE.pages.splice(index, 1);
  if (STATE.currentPageIndex >= STATE.pages.length) STATE.currentPageIndex = STATE.pages.length - 1;
  renderCurrentPage();
  renderPagesList();
  showToast('Page deleted');
}

function saveCurrentPageState() {
  const page = STATE.pages[STATE.currentPageIndex];
  if (!page) return;
  // Save draw canvas
  const canvas = document.getElementById('drawCanvas');
  if (canvas) page.drawData = canvas.toDataURL();
  // Elements are already synced on mutation
}

function renderCurrentPage() {
  const page = getCurrentPage();
  const container = document.getElementById('bgContainer');

  // Paper style
  container.className = page.paperStyle + ' page-container';

  // Background image
  container.style.backgroundImage = page.background
    ? `url(${page.background})`
    : '';
  if (page.background) {
    container.style.backgroundSize = 'cover';
    container.style.backgroundPosition = 'center';
  }

  // Clear existing notes (keep canvas)
  const canvas = document.getElementById('drawCanvas');
  container.innerHTML = '';
  container.appendChild(canvas);

  // Re-render elements
  page.elements.forEach(elData => {
    rebuildElement(elData);
  });

  // Restore drawing
  restoreDrawCanvas(page.drawData);

  // Sync paper style thumbnails
  document.querySelectorAll('.paper-thumb').forEach(t => {
    t.classList.toggle('active', t.dataset.style === page.paperStyle);
  });

  updateStats();
}

function getCurrentPage() {
  return STATE.pages[STATE.currentPageIndex];
}

function renderPagesList() {
  const list = document.getElementById('pagesList');
  list.innerHTML = '';
  STATE.pages.forEach((page, i) => {
    const item = document.createElement('div');
    item.className = 'page-item' + (i === STATE.currentPageIndex ? ' active' : '');
    item.innerHTML = `
      <i class="fa fa-file-lines page-item-icon"></i>
      <span class="page-item-name">${escHtml(page.name)}</span>
      <button class="page-item-del" title="Delete page" onclick="event.stopPropagation(); deletePage(${i})">
        <i class="fa fa-xmark"></i>
      </button>`;
    item.addEventListener('click', () => switchPage(i));
    list.appendChild(item);
  });
}

/* ════════════════════════════════════════════
   ELEMENT CREATION  (original click behaviour)
   ════════════════════════════════════════════ */

function initCanvasClick() {
  const container = document.getElementById('bgContainer');

  container.addEventListener('click', (e) => {
    if (STATE.drawMode) return;
    if (e.target !== container) return; // clicked on element, not bg

    const rect = container.getBoundingClientRect();
    const x = (e.clientX - rect.left) / STATE.zoom;
    const y = (e.clientY - rect.top) / STATE.zoom;

    createTextElement(x, y);
  });

  container.addEventListener('mousedown', (e) => {
    if (e.target === container) deselectAll();
  });
}

function createTextElement(x, y, text = '') {
  const page = getCurrentPage();
  const fmt = STATE.format;
  const id = 'el_' + Date.now() + '_' + Math.random().toString(36).slice(2);

  const elData = {
    id, type: 'text',
    x, y, text,
    font: document.getElementById('fontSelect').value,
    size: parseInt(document.getElementById('textSize').value) || 24,
    color: document.getElementById('textColor').value,
    bold: fmt.bold,
    italic: fmt.italic,
    underline: fmt.underline,
    align: fmt.align,
  };

  page.elements.push(elData);
  const el = buildTextElement(elData);
  document.getElementById('bgContainer').appendChild(el);

  // Auto-focus
  const content = el.querySelector('.note-content');
  content.focus();

  pushUndo();
  updateStats();
  return el;
}

function buildTextElement(data) {
  const wrap = document.createElement('div');
  wrap.className = 'note-element';
  wrap.dataset.id = data.id;
  wrap.style.left = data.x + 'px';
  wrap.style.top  = data.y + 'px';

  const content = document.createElement('div');
  content.className = 'note-content';
  content.contentEditable = 'true';
  content.innerText = data.text || '';
  applyTextStyle(content, data);

  const handle = document.createElement('div');
  handle.className = 'resize-handle';

  wrap.appendChild(content);
  wrap.appendChild(handle);

  // Events
  attachElementEvents(wrap, data);
  content.addEventListener('input', () => {
    data.text = content.innerText;
    debouncedUndo();
    updateStats();
  });
  content.addEventListener('focus', () => selectEl(wrap, data));

  return wrap;
}

function rebuildElement(data) {
  if (data.type === 'text') {
    const el = buildTextElement(data);
    document.getElementById('bgContainer').appendChild(el);
  } else if (data.type === 'image') {
    const img = buildImageElement(data);
    document.getElementById('bgContainer').appendChild(img);
  } else if (data.type === 'sticky') {
    const el = buildStickyElement(data);
    document.getElementById('bgContainer').appendChild(el);
  }
}

function applyTextStyle(el, data) {
  el.style.fontFamily  = data.font || "'Dancing Script', cursive";
  el.style.fontSize    = (data.size || 24) + 'px';
  el.style.color       = data.color || '#1a1a2e';
  el.style.fontWeight  = data.bold ? 'bold' : 'normal';
  el.style.fontStyle   = data.italic ? 'italic' : 'normal';
  el.style.textDecoration = data.underline ? 'underline' : 'none';
  el.style.textAlign   = data.align || 'left';
}

/* ── IMAGE ELEMENTS ── */

function buildImageElement(data) {
  const img = document.createElement('img');
  img.className = 'overlay-image note-element';
  img.dataset.id = data.id;
  img.src = data.src;
  img.style.left = data.x + 'px';
  img.style.top  = data.y + 'px';
  img.style.width  = (data.w || 200) + 'px';
  img.style.height = (data.h || 'auto');
  img.draggable = false;

  attachElementEvents(img, data);
  return img;
}

/* ── STICKY NOTES ── */

function createStickyNote(x, y) {
  const page = getCurrentPage();
  const colors = ['', 'pink-sticky', 'blue-sticky', 'green-sticky'];
  const colorClass = colors[Math.floor(Math.random() * colors.length)];
  const id = 'sticky_' + Date.now();

  const data = { id, type: 'sticky', x, y, text: '', colorClass, font: "'Kalam', cursive", size: 16, color: '#1a1a2e', bold: false, italic: false, underline: false, align: 'left' };
  page.elements.push(data);
  const el = buildStickyElement(data);
  document.getElementById('bgContainer').appendChild(el);
  el.querySelector('.note-content').focus();
  pushUndo();
  updateStats();
}

function buildStickyElement(data) {
  const wrap = document.createElement('div');
  wrap.className = `note-element sticky-note ${data.colorClass || ''}`;
  wrap.dataset.id = data.id;
  wrap.style.left = data.x + 'px';
  wrap.style.top  = data.y + 'px';

  const content = document.createElement('div');
  content.className = 'note-content';
  content.contentEditable = 'true';
  content.innerText = data.text || '';
  applyTextStyle(content, data);

  wrap.appendChild(content);
  attachElementEvents(wrap, data);
  content.addEventListener('input', () => { data.text = content.innerText; debouncedUndo(); updateStats(); });
  content.addEventListener('focus', () => selectEl(wrap, data));
  return wrap;
}

/* ── ELEMENT EVENTS ── */

function attachElementEvents(el, data) {
  el.addEventListener('mousedown', (e) => {
    if (e.target.classList.contains('resize-handle')) return;
    if (e.target.classList.contains('note-content')) return;
    e.preventDefault();
    selectEl(el, data);
    startDrag(e, el, data);
  });

  const handle = el.querySelector('.resize-handle');
  if (handle) {
    handle.addEventListener('mousedown', (e) => {
      e.preventDefault(); e.stopPropagation();
      startResize(e, el, data);
    });
  }

  el.addEventListener('click', (e) => {
    e.stopPropagation();
    selectEl(el, data);
  });
}

/* ── DRAG ── */

function startDrag(e, el, data) {
  const startX = e.clientX;
  const startY = e.clientY;
  const origX = data.x;
  const origY = data.y;

  function onMove(ev) {
    data.x = origX + (ev.clientX - startX) / STATE.zoom;
    data.y = origY + (ev.clientY - startY) / STATE.zoom;
    el.style.left = data.x + 'px';
    el.style.top  = data.y + 'px';
  }

  function onUp() {
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', onUp);
    pushUndo();
  }

  document.addEventListener('mousemove', onMove);
  document.addEventListener('mouseup', onUp);
}

/* ── RESIZE ── */

function startResize(e, el, data) {
  const startX = e.clientX;
  const startY = e.clientY;
  const startW = el.offsetWidth;
  const startH = el.offsetHeight;

  function onMove(ev) {
    const w = Math.max(60, startW + (ev.clientX - startX) / STATE.zoom);
    const h = Math.max(28, startH + (ev.clientY - startY) / STATE.zoom);
    el.style.width = w + 'px';
    el.style.height = h + 'px';
    data.w = w; data.h = h;
  }

  function onUp() {
    document.removeEventListener('mousemove', onMove);
    document.removeEventListener('mouseup', onUp);
    pushUndo();
  }

  document.addEventListener('mousemove', onMove);
  document.addEventListener('mouseup', onUp);
}

/* ── SELECT / DESELECT ── */

function selectEl(el, data) {
  deselectAll();
  STATE.selectedEl = { el, data };
  el.classList.add('selected');
  setStatus(`Selected: ${data.type} element — Press Del to remove`);
}

function deselectAll() {
  document.querySelectorAll('.note-element.selected').forEach(e => e.classList.remove('selected'));
  STATE.selectedEl = null;
}

/* ════════════════════════════════════════════
   TOOLBAR
   ════════════════════════════════════════════ */

function initToolbar() {
  // Font / size / color → update selected element OR set for next
  document.getElementById('fontSelect').addEventListener('change', applyToSelected);
  document.getElementById('textSize').addEventListener('input', applyToSelected);
  document.getElementById('textColor').addEventListener('input', applyToSelected);

  // Format toggles
  ['boldToggle', 'italicToggle', 'underlineToggle'].forEach(id => {
    document.getElementById(id).addEventListener('click', () => {
      const key = id.replace('Toggle', '');
      STATE.format[key] = !STATE.format[key];
      document.getElementById(id).classList.toggle('active', STATE.format[key]);
      if (STATE.selectedEl) {
        STATE.selectedEl.data[key] = STATE.format[key];
        applyTextStyle(
          STATE.selectedEl.el.querySelector('.note-content') || STATE.selectedEl.el,
          STATE.selectedEl.data
        );
        pushUndo();
      }
    });
  });

  // Align
  document.querySelectorAll('.align-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.align-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      STATE.format.align = btn.dataset.align;
      if (STATE.selectedEl) {
        STATE.selectedEl.data.align = STATE.format.align;
        const c = STATE.selectedEl.el.querySelector('.note-content');
        if (c) c.style.textAlign = STATE.format.align;
        pushUndo();
      }
    });
  });

  // Paper styles
  document.getElementById('paperStyleGrid').addEventListener('click', (e) => {
    const thumb = e.target.closest('.paper-thumb');
    if (!thumb) return;
    const style = thumb.dataset.style;
    getCurrentPage().paperStyle = style;
    const container = document.getElementById('bgContainer');
    container.className = style + ' page-container';
    if (getCurrentPage().background) {
      container.style.backgroundImage = `url(${getCurrentPage().background})`;
    }
    document.querySelectorAll('.paper-thumb').forEach(t => t.classList.toggle('active', t.dataset.style === style));
    saveWork(true);
  });

  // Sidebar toggle
  document.getElementById('sidebarToggle').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('collapsed');
  });

  // Mobile sidebar
  document.getElementById('mobileSidebarBtn')?.addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('mobile-open');
  });

  // Add page
  document.getElementById('addPageBtn').addEventListener('click', () => addPage());

  // Draw mode
  document.getElementById('drawModeBtn').addEventListener('click', toggleDrawMode);

  // Sticky note
  document.getElementById('stickyBtn').addEventListener('click', () => {
    const container = document.getElementById('bgContainer');
    const rect = container.getBoundingClientRect();
    const x = (container.offsetWidth / 2) - 80;
    const y = (container.scrollTop || 0) + 80;
    createStickyNote(x, y);
  });

  // Export dropdown
  document.getElementById('exportBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    document.getElementById('exportMenu').classList.toggle('open');
  });
  document.addEventListener('click', () => {
    document.getElementById('exportMenu').classList.remove('open');
  });

  // Theme
  document.getElementById('themeToggle').addEventListener('click', toggleTheme);

  // Zen mode
  document.getElementById('zenModeBtn').addEventListener('click', () => {
    document.body.classList.toggle('zen-mode');
    const icon = document.getElementById('zenModeBtn').querySelector('i');
    icon.className = document.body.classList.contains('zen-mode') ? 'fa fa-compress' : 'fa fa-expand';
  });
}

function applyToSelected() {
  if (!STATE.selectedEl) return;
  const data = STATE.selectedEl.data;
  const content = STATE.selectedEl.el.querySelector('.note-content') || STATE.selectedEl.el;
  data.font  = document.getElementById('fontSelect').value;
  data.size  = parseInt(document.getElementById('textSize').value) || 24;
  data.color = document.getElementById('textColor').value;
  applyTextStyle(content, data);
  pushUndo();
}

/* ════════════════════════════════════════════
   KEYBOARD
   ════════════════════════════════════════════ */

function initKeyboard() {
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement.tagName.toLowerCase();
    const isEditing = tag === 'input' || tag === 'textarea' || document.activeElement.isContentEditable;

    // Global shortcuts
    if (e.ctrlKey || e.metaKey) {
      if (e.key === 'z' && !e.shiftKey) { e.preventDefault(); undo(); return; }
      if (e.key === 'y' || (e.key === 'z' && e.shiftKey)) { e.preventDefault(); redo(); return; }
      if (e.key === 's') { e.preventDefault(); saveWork(); return; }
      if (e.key === 'f') { e.preventDefault(); openSearch(); return; }
      if (e.key === 'b') { e.preventDefault(); document.getElementById('boldToggle').click(); return; }
      if (e.key === 'i') { e.preventDefault(); document.getElementById('italicToggle').click(); return; }
      if (e.key === 'u') { e.preventDefault(); document.getElementById('underlineToggle').click(); return; }
    }

    if (isEditing) return;

    if (e.key === 'Delete' || e.key === 'Backspace') { deleteSelected(); }
    if (e.key === 'd' || e.key === 'D') { toggleDrawMode(); }
    if (e.key === 'f' || e.key === 'F') { document.getElementById('zenModeBtn').click(); }
    if (e.key === 'Escape') { deselectAll(); closeSearch(); }
    if (e.key === '?') { document.getElementById('shortcutsModal').classList.remove('hidden'); }
  });
}

/* ════════════════════════════════════════════
   UNDO / REDO
   ════════════════════════════════════════════ */

function pushUndo() {
  const snapshot = JSON.stringify(STATE.pages);
  STATE.undoStack.push(snapshot);
  if (STATE.undoStack.length > 60) STATE.undoStack.shift();
  STATE.redoStack = [];
  saveWork(true); // auto-save on every change
}

let undoTimer;
function debouncedUndo() {
  clearTimeout(undoTimer);
  undoTimer = setTimeout(pushUndo, 800);
}

function undo() {
  if (!STATE.undoStack.length) { showToast('Nothing to undo'); return; }
  const redoSnapshot = JSON.stringify(STATE.pages);
  STATE.redoStack.push(redoSnapshot);
  const prev = STATE.undoStack.pop();
  STATE.pages = JSON.parse(prev);
  renderCurrentPage();
  renderPagesList();
  showToast('Undo');
}

function redo() {
  if (!STATE.redoStack.length) { showToast('Nothing to redo'); return; }
  const undoSnapshot = JSON.stringify(STATE.pages);
  STATE.undoStack.push(undoSnapshot);
  const next = STATE.redoStack.pop();
  STATE.pages = JSON.parse(next);
  renderCurrentPage();
  renderPagesList();
  showToast('Redo');
}

/* ════════════════════════════════════════════
   DELETE
   ════════════════════════════════════════════ */

function deleteSelected() {
  if (!STATE.selectedEl) return;
  const { el, data } = STATE.selectedEl;
  el.remove();
  const page = getCurrentPage();
  page.elements = page.elements.filter(e => e.id !== data.id);
  STATE.selectedEl = null;
  pushUndo();
  updateStats();
  showToast('Deleted');
}

/* ════════════════════════════════════════════
   SAVE / LOAD  (original + auto-save)
   ════════════════════════════════════════════ */

function saveWork(silent = false) {
  saveCurrentPageState();
  saveToStorage('mc_pages', STATE.pages);
  if (!silent) showToast('Saved ✓');
  setStatus('Saved ' + new Date().toLocaleTimeString());
}

function loadWork() {
  const saved = loadFromStorage('mc_pages');
  if (!saved || !saved.length) { showToast('No saved data found'); return; }
  STATE.pages = saved;
  STATE.currentPageIndex = 0;
  STATE.undoStack = [];
  STATE.redoStack = [];
  renderCurrentPage();
  renderPagesList();
  showToast('Loaded ✓');
}

function saveToStorage(key, data) {
  try { localStorage.setItem(key, JSON.stringify(data)); } catch (e) { showToast('Storage full — export a backup!'); }
}

function loadFromStorage(key) {
  try { const d = localStorage.getItem(key); return d ? JSON.parse(d) : null; } catch { return null; }
}

/* ════════════════════════════════════════════
   FILE PICKERS  (original feature)
   ════════════════════════════════════════════ */

function initFilePickers() {
  // Background
  document.getElementById('bgFile').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const url = ev.target.result;
      getCurrentPage().background = url;
      const container = document.getElementById('bgContainer');
      container.style.backgroundImage = `url(${url})`;
      container.style.backgroundSize = 'cover';
      container.style.backgroundPosition = 'center';
      saveWork(true);
    };
    reader.readAsDataURL(file);
  });

  // Overlay image
  document.getElementById('overlayFile').addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const page = getCurrentPage();
      const id = 'img_' + Date.now();
      const data = { id, type: 'image', src: ev.target.result, x: 80, y: 80, w: 220, h: 'auto' };
      page.elements.push(data);
      const img = buildImageElement(data);
      document.getElementById('bgContainer').appendChild(img);
      pushUndo();
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  });
}

/* ════════════════════════════════════════════
   DRAWING CANVAS
   ════════════════════════════════════════════ */

function initDrawCanvas() {
  const canvas = document.getElementById('drawCanvas');
  const container = document.getElementById('bgContainer');

  function resizeCanvas() {
    const w = container.offsetWidth;
    const h = container.offsetHeight;
    // Save current drawing
    const imgData = STATE.drawCtx ? STATE.drawCtx.getImageData(0, 0, canvas.width, canvas.height) : null;
    canvas.width  = w;
    canvas.height = h;
    if (imgData && STATE.drawCtx) STATE.drawCtx.putImageData(imgData, 0, 0);
  }

  STATE.drawCtx = canvas.getContext('2d');
  resizeCanvas();
  new ResizeObserver(resizeCanvas).observe(container);

  let painting = false;
  let lastX, lastY;

  canvas.addEventListener('mousedown', (e) => {
    if (!STATE.drawMode) return;
    painting = true;
    const pos = getCanvasPos(e, canvas);
    lastX = pos.x; lastY = pos.y;
    STATE.drawCtx.beginPath();
    STATE.drawCtx.moveTo(lastX, lastY);
  });

  canvas.addEventListener('mousemove', (e) => {
    if (!painting || !STATE.drawMode) return;
    const pos = getCanvasPos(e, canvas);
    const ctx = STATE.drawCtx;
    ctx.lineWidth   = parseInt(document.getElementById('drawSize').value) || 3;
    ctx.lineCap     = 'round';
    ctx.lineJoin    = 'round';

    if (STATE.isEraser) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.strokeStyle = 'rgba(0,0,0,1)';
    } else {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = document.getElementById('drawColor').value;
    }

    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
    lastX = pos.x; lastY = pos.y;
  });

  canvas.addEventListener('mouseup', () => {
    painting = false;
    ctx_saveDrawState();
  });
  canvas.addEventListener('mouseleave', () => { painting = false; });

  // Touch support
  canvas.addEventListener('touchstart', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    canvas.dispatchEvent(new MouseEvent('mousedown', { clientX: touch.clientX, clientY: touch.clientY }));
  }, { passive: false });
  canvas.addEventListener('touchmove', (e) => {
    e.preventDefault();
    const touch = e.touches[0];
    canvas.dispatchEvent(new MouseEvent('mousemove', { clientX: touch.clientX, clientY: touch.clientY }));
  }, { passive: false });
  canvas.addEventListener('touchend', () => canvas.dispatchEvent(new MouseEvent('mouseup')));

  // Draw controls
  document.getElementById('drawSize').addEventListener('input', (e) => {
    document.getElementById('drawSizeLabel').textContent = e.target.value + 'px';
  });

  document.getElementById('eraserBtn').addEventListener('click', () => {
    STATE.isEraser = !STATE.isEraser;
    document.getElementById('eraserBtn').classList.toggle('active', STATE.isEraser);
  });

  document.getElementById('clearDrawBtn').addEventListener('click', () => {
    STATE.drawCtx.clearRect(0, 0, canvas.width, canvas.height);
    ctx_saveDrawState();
    showToast('Drawing cleared');
  });

  document.getElementById('exitDrawBtn').addEventListener('click', toggleDrawMode);
}

function ctx_saveDrawState() {
  const canvas = document.getElementById('drawCanvas');
  getCurrentPage().drawData = canvas.toDataURL();
  saveWork(true);
}

function restoreDrawCanvas(dataUrl) {
  const canvas = document.getElementById('drawCanvas');
  const ctx = STATE.drawCtx;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (!dataUrl) return;
  const img = new Image();
  img.onload = () => ctx.drawImage(img, 0, 0);
  img.src = dataUrl;
}

function toggleDrawMode() {
  STATE.drawMode = !STATE.drawMode;
  document.body.classList.toggle('draw-active', STATE.drawMode);
  document.getElementById('drawModeBtn').classList.toggle('active', STATE.drawMode);
  const drawToolbar = document.getElementById('drawToolbar');
  drawToolbar.classList.toggle('hidden', !STATE.drawMode);
  setStatus(STATE.drawMode ? '✏️ Drawing mode — click and drag to draw' : 'Click anywhere on the page to start writing ✍️');
}

function getCanvasPos(e, canvas) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (canvas.width / rect.width),
    y: (e.clientY - rect.top)  * (canvas.height / rect.height),
  };
}

/* ════════════════════════════════════════════
   ZOOM
   ════════════════════════════════════════════ */

function zoomIn()    { setZoom(Math.min(STATE.zoom + 0.1, 3)); }
function zoomOut()   { setZoom(Math.max(STATE.zoom - 0.1, 0.3)); }
function zoomReset() { setZoom(1); }

function setZoom(z) {
  STATE.zoom = Math.round(z * 10) / 10;
  document.getElementById('bgContainer').style.transform = `scale(${STATE.zoom})`;
  document.getElementById('bgContainer').style.transformOrigin = 'top center';
  document.getElementById('zoomLabel').textContent = Math.round(STATE.zoom * 100) + '%';
}

/* ════════════════════════════════════════════
   EXPORT
   ════════════════════════════════════════════ */

async function exportAsPNG() {
  showToast('Generating PNG…');
  deselectAll();
  const container = document.getElementById('bgContainer');
  const canvas = await html2canvas(container, { scale: 2, useCORS: true });
  const link = document.createElement('a');
  link.download = (getCurrentPage().name || 'MyCopy') + '.png';
  link.href = canvas.toDataURL('image/png');
  link.click();
  showToast('PNG exported ✓');
}

async function exportAsPDF() {
  showToast('Generating PDF…');
  deselectAll();
  const container = document.getElementById('bgContainer');
  const canvas = await html2canvas(container, { scale: 2, useCORS: true });
  const imgData = canvas.toDataURL('image/jpeg', 0.95);
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = (canvas.height / canvas.width) * pdfW;
  pdf.addImage(imgData, 'JPEG', 0, 0, pdfW, pdfH);
  pdf.save((getCurrentPage().name || 'MyCopy') + '.pdf');
  showToast('PDF exported ✓');
}

function exportAsJSON() {
  saveCurrentPageState();
  const blob = new Blob([JSON.stringify(STATE.pages, null, 2)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = 'MyCopy_backup.json';
  link.click();
  showToast('JSON backup exported ✓');
}

/* ════════════════════════════════════════════
   THEME
   ════════════════════════════════════════════ */

function toggleTheme() {
  const isDark = document.body.dataset.theme === 'dark';
  document.body.dataset.theme = isDark ? 'light' : 'dark';
  const icon = document.getElementById('themeToggle').querySelector('i');
  icon.className = isDark ? 'fa fa-moon' : 'fa fa-sun';
  localStorage.setItem('mc_theme', document.body.dataset.theme);
  showToast((isDark ? 'Light' : 'Dark') + ' mode');
}

(function initTheme() {
  const saved = localStorage.getItem('mc_theme');
  if (saved) {
    document.body.dataset.theme = saved;
    const icon = document.getElementById('themeToggle');
    if (icon) icon.querySelector('i').className = saved === 'dark' ? 'fa fa-sun' : 'fa fa-moon';
  }
})();

/* ════════════════════════════════════════════
   SEARCH
   ════════════════════════════════════════════ */

function openSearch() {
  document.getElementById('searchOverlay').classList.remove('hidden');
  document.getElementById('searchInput').value = '';
  document.getElementById('searchInput').focus();
  document.getElementById('searchResults').innerHTML = '';
}

function closeSearch() {
  document.getElementById('searchOverlay').classList.add('hidden');
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('searchInput').addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    const results = document.getElementById('searchResults');
    results.innerHTML = '';
    if (!q) return;

    let found = 0;
    STATE.pages.forEach((page, pi) => {
      page.elements.forEach(el => {
        if (el.text && el.text.toLowerCase().includes(q)) {
          const highlighted = escHtml(el.text).replace(
            new RegExp(escRegex(q), 'gi'),
            m => `<mark>${m}</mark>`
          );
          const item = document.createElement('div');
          item.className = 'search-result-item';
          item.innerHTML = `<strong>${escHtml(page.name)}</strong> — ${highlighted}`;
          item.addEventListener('click', () => { switchPage(pi); closeSearch(); showToast('Jumped to ' + page.name); });
          results.appendChild(item);
          found++;
        }
      });
    });

    if (!found) {
      results.innerHTML = '<div class="search-result-item" style="color:var(--text-muted)">No results found</div>';
    }
  });

  document.getElementById('searchOverlay').addEventListener('click', (e) => {
    if (e.target === document.getElementById('searchOverlay')) closeSearch();
  });
});

/* ════════════════════════════════════════════
   STATS & STATUS
   ════════════════════════════════════════════ */

function updateStats() {
  const page = getCurrentPage();
  if (!page) return;
  let words = 0;
  page.elements.forEach(el => {
    if (el.text) words += el.text.trim().split(/\s+/).filter(Boolean).length;
  });
  document.getElementById('wordCount').textContent = words + (words === 1 ? ' word' : ' words');
  document.getElementById('elementCount').textContent = page.elements.length + ' elements';
}

function startSessionTimer() {
  setInterval(() => {
    const mins = Math.floor((Date.now() - STATE.sessionStart) / 60000);
    document.getElementById('sessionTime').textContent = mins + ' min';
  }, 30000);
}

function setStatus(msg) {
  document.getElementById('statusMsg').textContent = msg;
}

/* ════════════════════════════════════════════
   TOAST
   ════════════════════════════════════════════ */

let toastTimer;
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 2200);
}

/* ════════════════════════════════════════════
   UTILS
   ════════════════════════════════════════════ */

function escHtml(str) {
  const d = document.createElement('div');
  d.appendChild(document.createTextNode(str || ''));
  return d.innerHTML;
}

function escRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/* ── expose originals for onclick= usage in HTML ── */
window.saveWork      = saveWork;
window.loadWork      = loadWork;
window.deleteSelected = deleteSelected;
window.undo          = undo;
window.redo          = redo;
window.zoomIn        = zoomIn;
window.zoomOut       = zoomOut;
window.zoomReset     = zoomReset;
window.exportAsPNG   = exportAsPNG;
window.exportAsPDF   = exportAsPDF;
window.exportAsJSON  = exportAsJSON;
window.deletePage    = deletePage;
window.switchPage    = switchPage;
window.openSearch    = openSearch;
window.closeSearch   = closeSearch;
