/* =====================================================================
   3D MODEL VIEWPORT — independent, reusable component.

   Usage: window.createModelViewer(containerEl, {
     modelUrl: string|null,   // path to a .glb/.gltf, or null for "not yet"
     modelLabel: string,      // shown in the toolbar
     platformSizeMm: number,  // build-plate reference size
     platformLabel: string
   })

   - No modelUrl -> renders a minimal text pending state only. Three.js
     is never fetched in this case.
   - A modelUrl -> shows a loading message, then dynamically imports
     model-viewer-three.js (the only file that touches Three.js) to
     build the scene. A missing/broken model never breaks the rest of
     the page -- failures fall back to a plain text notice here.
   - No WebGL -> same plain text fallback; the rest of the page's real
     content (specs, copy, photos) is unaffected either way.

   This file has no dependency on the Majin Buu page specifically and
   can be reused by any other fabrication project page that wants the
   same viewport: just call createModelViewer with a different config.
   ===================================================================== */
(function () {
  'use strict';

  function supportsWebGL() {
    try {
      var c = document.createElement('canvas');
      return !!(window.WebGLRenderingContext &&
        (c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl')));
    } catch (e) {
      return false;
    }
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  window.createModelViewer = function createModelViewer(container, config) {
    config = config || {};
    container.innerHTML = '';
    container.classList.add('mv-viewport');

    var stage = el('div', 'mv-stage');
    var toolbar = el('div', 'mv-toolbar');
    var label = el('p', 'mv-toolbar__label', config.platformLabel || '');
    var resetBtn = el('button', 'mv-reset', 'Reset view');
    resetBtn.type = 'button';
    resetBtn.disabled = true;
    toolbar.appendChild(label);
    toolbar.appendChild(resetBtn);
    container.appendChild(stage);
    container.appendChild(toolbar);

    var controller = { destroy: function () {} };

    function showPending(titleText, subText) {
      stage.innerHTML = '';
      var wrap = el('div', 'mv-pending');
      wrap.appendChild(el('p', 'mv-pending__label', titleText));
      if (subText) wrap.appendChild(el('p', 'mv-pending__sub', subText));
      stage.appendChild(wrap);
    }

    if (!config.modelUrl) {
      showPending(
        'Model pending',
        (config.modelLabel || 'This model') + ' has not been added yet. This viewport will display it once it is available.'
      );
      return controller;
    }

    if (!supportsWebGL()) {
      showPending('3D preview unavailable', 'Your browser does not support WebGL. All written project information below is unaffected.');
      return controller;
    }

    showPending('Loading model…', '');

    import('./model-viewer-three.js')
      .then(function (mod) { return mod.mount(stage, config); })
      .then(function (api) {
        stage.innerHTML = '';
        stage.appendChild(api.canvas);
        resetBtn.disabled = false;
        resetBtn.addEventListener('click', api.resetCamera);
        controller.destroy = api.destroy;
      })
      .catch(function (err) {
        showPending('3D preview unavailable', 'The model could not be loaded. All written project information below is unaffected.');
        if (window.console) console.error('[model-viewer]', err);
      });

    return controller;
  };
})();
