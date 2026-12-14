/* =====================================================================
   MAIN
   Bootstraps the fabrication overview: feature-detects WebGL, wires the
   environment/central-object/menu-nodes/camera/lighting modules to the
   shared nav-state, and runs the render loop. This is the only module
   that imports "everything" -- every other module stays independent and
   testable in isolation.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';
import { readTokens } from './tokens.js';
import { buildEnvironment } from './environment.js';
import { buildCentralObject } from './central-object.js';
import { buildMenuNodes } from './menu-nodes.js';
import { buildLighting } from './lighting.js';
import { buildCameraRig } from './camera-rig.js';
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
  const lighting = buildLighting(scene, tokens);
  const environment = buildEnvironment(scene, tokens, { reducedMotion: clock.isReducedMotion });
  const centralObject = buildCentralObject(scene, tokens);
  const menuNodes = buildMenuNodes(scene, tokens, centralObject.root, NAV_ITEMS.length);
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
    postfx.pulse(0.6);
  });

  function resize() {
    const w = canvasHost.clientWidth;
    const h = canvasHost.clientHeight;
    renderer.setSize(w, h);
    postfx.setSize(w, h);
    cameraRig.onResize(w / h);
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

  window.addEventListener('pagehide', () => {
    clock.stop();
    postfx.dispose();
    renderer.dispose();
  });
}
