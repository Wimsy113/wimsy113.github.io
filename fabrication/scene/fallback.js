/* =====================================================================
   FALLBACK
   If WebGL isn't available, the artwork and navigation must not become
   unreachable. This renders the same data-driven nav/projects/panel
   content as a plain accessible page, styled with the same homepage
   tokens, no 3D involved.
   ===================================================================== */
import { NAV_ITEMS, PROJECTS, PANEL_CONTENT } from './config.js';

export function supportsWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch (e) {
    return false;
  }
}

export function renderFallback(root) {
  root.innerHTML = `
    <div class="fab-fallback">
      <p class="fab-scene-kicker">Fabrication</p>
      <h1>Krystyna Ewing &mdash; Fabrication &amp; Art</h1>
      <nav aria-label="Fabrication" class="fab-fallback__nav">
        ${NAV_ITEMS.map((item) => {
          if (item.kind === 'link') return `<a href="${item.href}">${item.label}</a>`;
          return `<a href="#${item.id}">${item.label}</a>`;
        }).join('')}
      </nav>
      <section id="projects" aria-labelledby="projects-h">
        <h2 id="projects-h">Projects</h2>
        <ul class="fab-fallback__list">
          ${PROJECTS.map((p) => `
            <li>
              <a href="${p.href}">
                <img src="${p.image}" alt="${p.title}, ${p.classification}" loading="lazy">
                <span><strong>${p.title}</strong><br>${p.classification}</span>
              </a>
            </li>`).join('')}
        </ul>
      </section>
      ${Object.entries(PANEL_CONTENT).map(([id, content]) => `
        <section id="${id}" aria-labelledby="${id}-h">
          <h2 id="${id}-h">${content.title}</h2>
          ${content.items ? `<ul>${content.items.map((i) => `<li>${i}</li>`).join('')}</ul>` : ''}
          ${content.paragraphs ? content.paragraphs.map((p) => `<p>${p}</p>`).join('') : ''}
          ${content.email ? `<p><a href="${content.emailHref}">${content.email}</a></p><p><a href="${content.resumeHref}" download>Download Résumé</a></p>` : ''}
        </section>
      `).join('')}
    </div>
  `;
}
