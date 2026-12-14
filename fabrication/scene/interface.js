/* =====================================================================
   INTERFACE (DOM)
   Every actually-interactive control is a real HTML element -- buttons
   and links, not canvas-drawn hit areas -- so keyboard, screen reader,
   and touch support come for free. This module positions the five menu
   buttons over their corresponding 3D nodes (projected to screen space
   each frame) and renders the Projects / info panels as plain
   accessible markup layered on top of the canvas.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';
import { NAV_ITEMS, PROJECTS, PANEL_CONTENT } from './config.js';

const projected = new THREE.Vector3();

export function buildInterface(root, navState) {
  const announcer = root.querySelector('#fabAnnouncer');

  // --- Menu buttons, one per nav item, positioned over their 3D node ---
  const menuLayer = root.querySelector('#fabMenuLayer');
  const buttons = NAV_ITEMS.map((item, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'fab-scene-node';
    b.textContent = item.label;
    b.setAttribute('aria-label', item.label);
    b.addEventListener('mouseenter', () => navState.highlight(i));
    b.addEventListener('focus', () => navState.highlight(i));
    b.addEventListener('click', () => navState.activateIndex(i));
    menuLayer.appendChild(b);
    return b;
  });

  // --- Projects panel (character-select) ---
  const projectsPanel = root.querySelector('#fabProjectsPanel');
  function renderProjects(state) {
    const project = PROJECTS[state.projectIndex];
    if (!project) {
      projectsPanel.innerHTML = '<p class="fab-scene-empty">No projects published yet.</p>';
      return;
    }
    projectsPanel.innerHTML = `
      <button type="button" class="fab-scene-back" data-back>&larr; Back</button>
      <div class="fab-scene-project">
        <div class="fab-scene-project__media">
          <img src="${project.image}" alt="${project.title}, ${project.classification}">
        </div>
        <div class="fab-scene-project__body">
          <p class="etch">${project.classification}</p>
          <h2>${project.title}</h2>
          <p class="fab-scene-dek">${project.description}</p>
          <dl class="fab-scene-specs">
            ${project.specs.map((s) => `<div><dt>${s.label}</dt><dd>${s.value}</dd></div>`).join('')}
          </dl>
          <a class="btn btn--primary" href="${project.href}">View the full process <span aria-hidden="true">&rarr;</span></a>
        </div>
      </div>
      ${PROJECTS.length > 1 ? `
      <div class="fab-scene-project-rail" role="listbox" aria-label="Projects">
        ${PROJECTS.map((p, i) => `<button type="button" role="option" aria-selected="${i === state.projectIndex}" data-project="${i}" class="fab-scene-project-chip${i === state.projectIndex ? ' is-active' : ''}">${p.title}</button>`).join('')}
      </div>` : ''}
    `;
    projectsPanel.querySelector('[data-back]').addEventListener('click', () => navState.back());
    projectsPanel.querySelectorAll('[data-project]').forEach((btn) => {
      btn.addEventListener('click', () => navState.highlight(Number(btn.dataset.project)));
    });
  }

  // --- Info panels (materials / about / contact) ---
  const infoPanel = root.querySelector('#fabInfoPanel');
  function renderInfoPanel(id) {
    const content = PANEL_CONTENT[id];
    if (!content) { infoPanel.innerHTML = ''; return; }
    let body = '';
    if (content.items) {
      body = `<div class="fab-scene-caps">${content.items.map((i) => `<div>${i}</div>`).join('')}</div>`;
    } else if (content.paragraphs) {
      body = content.paragraphs.map((p) => `<p>${p}</p>`).join('');
    } else if (content.email) {
      body = `
        <p><a class="btn btn--primary" href="${content.emailHref}">${content.email}</a></p>
        <p><a class="btn" href="${content.resumeHref}" download>Download Résumé <span aria-hidden="true">&darr;</span></a></p>
      `;
    }
    infoPanel.innerHTML = `
      <button type="button" class="fab-scene-back" data-back>&larr; Back</button>
      <p class="etch">${content.kicker}</p>
      <h2>${content.title}</h2>
      <div class="fab-scene-panel-body">${body}</div>
    `;
    infoPanel.querySelector('[data-back]').addEventListener('click', () => navState.back());
  }

  let lastMode = null;
  function render(state) {
    buttons.forEach((b, i) => {
      const active = state.mode === 'menu' && i === state.menuIndex;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-current', active ? 'true' : 'false');
    });
    menuLayer.hidden = state.mode !== 'menu';
    projectsPanel.hidden = state.mode !== 'projects';
    infoPanel.hidden = state.mode !== 'panel';
    if (state.mode === 'projects') renderProjects(state);
    if (state.mode === 'panel') renderInfoPanel(NAV_ITEMS[state.menuIndex].id);

    // Keep visible focus in sync with the logical selection -- this
    // interface treats "highlighted" and "focused" as the same concept.
    // Only steal focus on an actual mode transition, not on every
    // highlight change within an already-open panel.
    if (state.mode === 'menu') {
      const activeBtn = buttons[state.menuIndex];
      if (activeBtn && document.activeElement !== activeBtn) activeBtn.focus({ preventScroll: true });
    } else if (lastMode !== state.mode) {
      const backBtn = (state.mode === 'projects' ? projectsPanel : infoPanel).querySelector('[data-back]');
      if (backBtn) backBtn.focus({ preventScroll: true });
    }
    lastMode = state.mode;

    const label = state.mode === 'menu'
      ? NAV_ITEMS[state.menuIndex].label
      : state.mode === 'projects'
        ? (PROJECTS[state.projectIndex] || {}).title || 'Projects'
        : (PANEL_CONTENT[NAV_ITEMS[state.menuIndex].id] || {}).title;
    if (announcer && label) announcer.textContent = label;
  }

  navState.subscribe(render);

  return {
    buttons,
    /** Re-positions the DOM buttons over their projected 3D node locations. */
    positionButtons(camera, width, height, menuNodes) {
      buttons.forEach((b, i) => {
        menuNodes.worldPosition(i, projected);
        projected.project(camera);
        const x = (projected.x * 0.5 + 0.5) * width;
        const y = (-projected.y * 0.5 + 0.5) * height;
        // Anchored by its LEFT edge at the node (plus a small gap), not
        // centered on it -- the bar extends away from the chain the way
        // the reference's menu bars extend from their connector beads.
        b.style.transform = `translate(${(x + 10).toFixed(1)}px, ${y.toFixed(1)}px) translate(0, -50%)`;
      });
    },
  };
}
