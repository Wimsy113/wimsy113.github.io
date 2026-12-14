/* =====================================================================
   POST-PROCESSING
   A single bloom pass is what actually makes the central object and the
   accent-lit nodes/connectors read as "luminous" rather than flat-lit
   geometry -- this is the single biggest visual gap between the first
   pass and the actual Xbox-dashboard reference (a huge glowing orb).
   Only the WebGL canvas passes through this; the DOM menu/panels are
   layered on top in real HTML and are completely unaffected.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';
import { EffectComposer } from '../../vendor/three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from '../../vendor/three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from '../../vendor/three/addons/postprocessing/UnrealBloomPass.js';

export function buildPostFX(renderer, scene, camera, width, height) {
  // EffectComposer's default render target has no multisampling, so once
  // bloom is in the pipeline every edge in the scene goes jagged unless a
  // multisampled target is supplied explicitly -- this is what keeps
  // antialiasing working all the way through post-processing.
  const renderTarget = new THREE.WebGLRenderTarget(width, height, {
    samples: renderer.capabilities.isWebGL2 ? 4 : 0,
    type: THREE.HalfFloatType,
  });
  const composer = new EffectComposer(renderer, renderTarget);
  composer.addPass(new RenderPass(scene, camera));

  // Deliberately restrained for this fidelity pass -- the brief
  // explicitly rejects "oversized bloom effects" standing in for real
  // internal illumination (the object's own emissive materials + core
  // light do that work; this only softens edges slightly).
  const BASE_STRENGTH = 0.25;
  const bloom = new UnrealBloomPass(new THREE.Vector2(width, height), BASE_STRENGTH, 0.3, 0.7);
  composer.addPass(bloom);

  return {
    composer,
    bloom,
    setSize(w, h) {
      composer.setSize(w, h);
      bloom.setSize(w, h);
    },
    /** A brief, stronger glow on selection change, eased back down. */
    pulse(amount = 0.3) {
      bloom.strength = BASE_STRENGTH + amount;
    },
    update(dt) {
      bloom.strength = THREE.MathUtils.lerp(bloom.strength, BASE_STRENGTH, Math.min(1, dt * 3));
    },
    render() {
      composer.render();
    },
    dispose() {
      composer.dispose();
    },
  };
}
