/* =====================================================================
   NAVIGATION STATE
   A small state machine for: which top-level item is highlighted, which
   mode the interface is in (menu / projects / panel), and which project
   is highlighted within the Projects panel. Owns keyboard handling and
   browser history (via location.hash) so Back/Forward and direct deep
   links both work, and restores the visitor's prior selection when they
   return from a project page.

   This module knows nothing about Three.js or the DOM beyond the hash --
   interface.js renders whatever state this emits.
   ===================================================================== */
import { NAV_ITEMS, PROJECTS } from './config.js';

const STORAGE_KEY = 'ke-fab-scene-state-v1';

export function createNavState() {
  const listeners = new Set();
  const state = {
    mode: 'menu', // 'menu' | 'projects' | 'panel'
    menuIndex: 0,
    projectIndex: 0,
  };

  function emit() {
    listeners.forEach((fn) => fn({ ...state }));
  }

  function persist() {
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
  }

  function restorePersisted() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      if (raw) Object.assign(state, JSON.parse(raw));
    } catch (e) {}
  }

  function syncHashFromState() {
    const item = NAV_ITEMS[state.menuIndex];
    const next = state.mode === 'menu' ? '' : '#' + item.id;
    if (location.hash !== next) history.pushState(null, '', next || location.pathname + location.search);
  }

  function applyHash(hash) {
    const id = hash.replace(/^#/, '');
    if (!id) { state.mode = 'menu'; return; }
    const idx = NAV_ITEMS.findIndex((n) => n.id === id);
    if (idx === -1) { state.mode = 'menu'; return; }
    state.menuIndex = idx;
    state.mode = NAV_ITEMS[idx].kind === 'projects' ? 'projects' : NAV_ITEMS[idx].kind === 'panel' ? 'panel' : 'menu';
  }

  // --- Initial state: deep link (hash) wins, else restore prior session ---
  if (location.hash) {
    applyHash(location.hash);
  } else {
    restorePersisted();
  }

  window.addEventListener('popstate', () => {
    applyHash(location.hash);
    emit();
  });

  function moveSelection(dir) {
    if (state.mode === 'projects') {
      const n = PROJECTS.length;
      if (n === 0) return;
      state.projectIndex = (state.projectIndex + dir + n) % n;
    } else {
      const n = NAV_ITEMS.length;
      state.menuIndex = (state.menuIndex + dir + n) % n;
    }
    persist();
    emit();
  }

  function activate() {
    const item = NAV_ITEMS[state.menuIndex];
    if (!item) return;
    if (state.mode === 'projects') {
      const project = PROJECTS[state.projectIndex];
      if (project) { persist(); location.href = project.href; }
      return;
    }
    if (item.kind === 'link') { persist(); location.href = item.href; return; }
    state.mode = item.kind === 'projects' ? 'projects' : 'panel';
    persist();
    syncHashFromState();
    emit();
  }

  function back() {
    if (state.mode === 'menu') return;
    state.mode = 'menu';
    persist();
    syncHashFromState();
    emit();
  }

  function highlight(index) {
    if (state.mode === 'projects') {
      if (index < 0 || index >= PROJECTS.length) return;
      state.projectIndex = index;
    } else {
      if (index < 0 || index >= NAV_ITEMS.length) return;
      state.menuIndex = index;
    }
    persist();
    emit();
  }

  function activateIndex(index) {
    highlight(index);
    activate();
  }

  return {
    get: () => ({ ...state }),
    subscribe(fn) { listeners.add(fn); fn({ ...state }); return () => listeners.delete(fn); },
    moveSelection,
    activate,
    back,
    highlight,
    activateIndex,
    handleKeydown(e) {
      switch (e.key) {
        case 'ArrowDown':
        case 'ArrowRight':
          e.preventDefault(); moveSelection(1); break;
        case 'ArrowUp':
        case 'ArrowLeft':
          e.preventDefault(); moveSelection(-1); break;
        case 'Enter':
        case ' ':
          e.preventDefault(); activate(); break;
        case 'Escape':
          e.preventDefault(); back(); break;
        default:
          break;
      }
    },
  };
}
