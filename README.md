# MyCopy ✍️ — Digital Handwritten Notebook

> A classic notebook experience, now with modern professional features.

![MyCopy Banner](https://via.placeholder.com/900x200/4f46e5/ffffff?text=MyCopy+%E2%80%94+Digital+Notebook)

---

## 🌟 Overview

**MyCopy** is a browser-based handwritten notes app — no backend, no database, no login. Click anywhere on a beautiful paper-style page and start writing in expressive handwritten fonts. Works entirely offline.

---

## 🚀 What's New (v2.0)

| Feature | Status |
|---|---|
| Multi-page notebook (add, rename, delete pages) | ✅ New |
| Undo / Redo (Ctrl+Z / Ctrl+Y) | ✅ New |
| Export as PNG, PDF, or JSON backup | ✅ New |
| Dark mode toggle | ✅ New |
| Freehand drawing canvas | ✅ New |
| Eraser tool | ✅ New |
| Sticky notes (4 colors) | ✅ New |
| Search across all notes (Ctrl+F) | ✅ New |
| Zoom in / out / reset | ✅ New |
| Zen / focus mode (F) | ✅ New |
| Bold, Italic, Underline, Text Align | ✅ New |
| Right-click context menu | ✅ New |
| Duplicate elements | ✅ New |
| Drag-and-drop image upload | ✅ New |
| Keyboard shortcuts panel (?) | ✅ New |
| Auto-save on every change | ✅ New |
| Responsive sidebar with page navigator | ✅ New |
| Session word count & element stats | ✅ New |
| 3 new handwritten fonts (Caveat, Kalam) | ✅ New |
| 4 new paper styles (Watercolor, Kraft, Music, Isometric) | ✅ New |
| Collapsible sidebar | ✅ New |

---

## 💡 Original Features (Preserved)

- ✅ Click to create text, double-click to edit
- ✅ Multiple handwritten fonts (Dancing Script, Indie Flower, Patrick Hand, Gloria Hallelujah, Shadows Into Light)
- ✅ Font size, color, underline controls
- ✅ Paper styles: Lined, Grid, Plain, Yellow, Notebook, Dotted, Blueprint, Dark, Parchment, Engineering, Vintage, Composition
- ✅ Custom background image upload
- ✅ Overlay image insert (draggable, resizable)
- ✅ Save to localStorage / Load
- ✅ Delete selected element
- ✅ Drag to reposition text and images
- ✅ Responsive for mobile

---

## 🗂 File Structure

```
MyCopy/
├── index.html      — App shell: sidebar, toolbar, canvas area
├── style.css       — Modern UI: sidebar, toolbar, layout, dark mode
├── paper.css       — All paper background styles (original + new)
├── notes.js        — Core engine: create, drag, resize, undo, pages, draw, export
├── modern.js       — Enhancements: context menu, drag-drop, zen mode, auto-save
├── README.md
└── LICENSE
```

---

## ⌨️ Keyboard Shortcuts

| Key | Action |
|---|---|
| Click on page | Create text note |
| Double-click note | Edit note |
| Ctrl+Z | Undo |
| Ctrl+Y | Redo |
| Ctrl+S | Save |
| Ctrl+F | Search notes |
| Ctrl+B / I / U | Bold / Italic / Underline |
| Delete / Backspace | Delete selected |
| D | Toggle draw mode |
| F | Toggle zen (focus) mode |
| Escape | Deselect / close panels |
| ? | Keyboard shortcuts panel |

---

## 🛠 Technologies

- **HTML5** — Structure
- **CSS3** — Custom properties, animations, responsive layout
- **Vanilla JavaScript** — Zero dependencies for core logic
- **Bootstrap 5** — Responsive grid utility
- **Google Fonts** — 7 handwritten fonts
- **Font Awesome 6** — Icons
- **html2canvas + jsPDF** — Client-side export (CDN)

---

## 🎯 How to Use

1. Open `index.html` in any modern browser
2. Click anywhere on the paper to start writing
3. Use the sidebar to add pages or switch paper style
4. Use the toolbar for font, size, color, format, drawing
5. Right-click anywhere for a context menu
6. Press `Ctrl+S` to save, or use **Export** for PNG/PDF

---

## 🌱 Future Enhancements

- [ ] Multi-page PDF export (all pages)
- [ ] Collaborative editing (WebRTC / WebSocket)
- [ ] Cloud sync (optional, no account required)
- [ ] Voice-to-text notes
- [ ] Handwriting recognition

---

## 📄 License

MIT — open for personal and educational use. Modify freely.
