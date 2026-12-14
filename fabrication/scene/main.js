/* =====================================================================
   MAIN
   Bootstraps the fabrication overview: feature-detects WebGL, wires the
   environment/central-object/menu-nodes/camera/lighting modules to the
   shared nav-state, and runs the render loop. This is the only module
   that imports "everything" -- every other module stays independent and
   testable in isolation.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';
// TEMPORARY: this fidelity pass reproduces the reference's own colors
// (ref-palette.js), not the homepage's. Swap this one import for
// tokens.js to re-skin once the composition itself is approved.
import { readTokens } from './ref-palette.js';
import { buildEnvironment } from './environment.js';
import { buildCentralObject } from './central-object.js';
import { buildMenuNodes } from './menu-nodes.js';
import { buildLighting } from './lighting.js';
import { buildCameraRig } from './camera-rig.js';
import { createViewportAnchor } from './viewport-anchor.js';
import { createClock } from './animation.js';
import { createNavState } from './nav-state.js';
import { buildInterface } from './interface.js';
import { loadModel, MODEL_PATHS } from './asset-loader.js';
import { supportsWebGL, renderFallback } from './fallback.js';
import { buildPostFX } from './postfx.js';
import { NAV_ITEMS } from './config.js';

const root = document.getElementById('fabScene');

if (!supportsWebGL()) {
  renderFallback(root);
} else {
  init();
}

function init() {
  const tokens = readTokens();
  const canvasHost = root.querySelector('#fabCanvasHost');

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  canvasHost.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const clock = createClock();
  const cameraRig = buildCameraRig(canvasHost.clientWidth / canvasHost.clientHeight);
  const anchor = createViewportAnchor(cameraRig.camera);
  const lighting = buildLighting(scene, tokens);
  const environment = buildEnvironment(scene, tokens);
  const centralObject = buildCentralObject(scene, tokens, anchor);
  const menuNodes = buildMenuNodes(scene, tokens, centralObject.root, NAV_ITEMS.length, anchor);
  const postfx = buildPostFX(renderer, scene, cameraRig.camera, canvasHost.clientWidth, canvasHost.clientHeight);

  loadModel(MODEL_PATHS.centralObject).then((obj) => {
    if (obj) centralObject.swapModel(obj);
  });

  const navState = createNavState();
  const ui = buildInterface(root, navState);

  navState.subscribe((state) => {
    menuNodes.setActive(state.mode === 'menu' ? state.menuIndex : -1);
    cameraRig.setSelectionOffset(state.menuIndex, NAV_ITEMS.length);
    cameraRig.setMode(state.mode === 'menu' ? 'menu' : state.mode);
    centralObject.onSelectionChange();
    lighting.pulseRim(1);
    postfx.pulse(0.15);
  });

  function resize() {
    const w = canvasHost.clientWidth;
    const h = canvasHost.clientHeight;
    renderer.setSize(w, h);
    postfx.setSize(w, h);
    cameraRig.onResize(w / h);
    // Recompute percentage-anchored positions/sizes for the new aspect --
    // this is what keeps the composition's proportions correct as the
    // viewport changes, per the spec.
    centralObject.onResize();
    menuNodes.onResize();
  }
  resize();
  window.addEventListener('resize', resize);

  document.addEventListener('keydown', (e) => {
    if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;
    navState.handleKeydown(e);
  });

  clock.start((dt, elapsed, reducedMotion) => {
    environment.update(dt, elapsed);
    centralObject.update(dt, elapsed, reducedMotion);
    menuNodes.update(dt, elapsed, reducedMotion);
    lighting.update(dt);
    cameraRig.update(dt, reducedMotion);
    postfx.update(dt);
    if (navState.get().mode === 'menu') {
      ui.positionButtons(cameraRig.camera, canvasHost.clientWidth, canvasHost.clientHeight, menuNodes);
    }
    postfx.render();
  });

  // Debug-only hook for measuring the rendered composition against the
  // spec's normalized percentages; harmless to leave in, reads nothing
  // back from the page.
  function worldToPct(v) {
    const p = v.clone().project(cameraRig.camera);
    return { x: (p.x * 0.5 + 0.5) * 100, y: (1 - (p.y * 0.5 + 0.5)) * 100 };
  }
  window.__fabDebug = {
    measure() {
      const box = new THREE.Box3().setFromObject(centralObject.bodyGroup);
      const corners = [
        new THREE.Vector3(box.min.x, box.min.y, box.min.z),
        new THREE.Vector3(box.max.x, box.max.y, box.max.z),
        new THREE.Vector3(box.min.x, box.max.y, box.min.z),
        new THREE.Vector3(box.max.x, box.min.y, box.max.z),
      ].map(worldToPct);
      const xs = corners.map((c) => c.x), ys = corners.map((c) => c.y);
      const objectBox = { xMin: Math.min(...xs), xMax: Math.max(...xs), yMin: Math.min(...ys), yMax: Math.max(...ys) };
      const nodes = menuNodes.nodes.map((n, i) => {
        const pos = new THREE.Vector3();
        n.node.getWorldPosition(pos);
        return { i, ...worldToPct(pos) };
      });
      return {
        object: {
          ...objectBox,
          widthPct: objectBox.xMax - objectBox.xMin,
          heightPct: objectBox.yMax - objectBox.yMin,
          centerXPct: (objectBox.xMin + objectBox.xMax) / 2,
          centerYPct: (objectBox.yMin + objectBox.yMax) / 2,
        },
        nodes,
      };
    },
  };

  window.addEventListener('pagehide', () => {
    clock.stop();
    postfx.dispose();
    renderer.dispose();
  });
}
