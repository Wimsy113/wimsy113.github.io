/* =====================================================================
   CAMERA RIG -- static for this fidelity pass
   Per the brief: a controlled, fixed camera framing the whole
   composition as one cohesive unit, no transitions or perspective
   distortion to chase while the composition itself is being matched to
   the reference. Selection-driven camera movement (previously here)
   is removed for now, not forgotten -- it returns once the static
   composition is approved.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';

export function buildCameraRig(aspect) {
  const camera = new THREE.PerspectiveCamera(36, aspect, 0.1, 100);
  camera.position.set(0, 0, 10);
  camera.lookAt(0, 0, 0);

  return {
    camera,
    setSelectionOffset() {},
    setMode() {},
    update() {},
    onResize(aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    },
  };
}
