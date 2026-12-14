/* =====================================================================
   CAMERA RIG
   A scripted camera -- never free-orbited by the visitor. It interpolates
   toward small target offsets in response to navigation state (menu
   selection, entering the Projects panel), which is what gives selection
   changes a sense of spatial depth without any dramatic movement.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';

export function buildCameraRig(aspect) {
  const camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 100);
  const base = new THREE.Vector3(0, 0.4, 9.5);
  camera.position.copy(base);
  camera.lookAt(-1.2, 0, 0);

  let targetOffset = new THREE.Vector3(0, 0, 0);
  let targetLook = new THREE.Vector3(-1.2, 0, 0);
  const currentOffset = new THREE.Vector3();
  const currentLook = new THREE.Vector3(-1.2, 0, 0);

  return {
    camera,
    /** Called on menu highlight change: a tiny lateral/vertical shift. */
    setSelectionOffset(index, total) {
      const t = total > 1 ? index / (total - 1) : 0.5;
      targetOffset = new THREE.Vector3(0.35, (t - 0.5) * -0.5, 0);
    },
    /** Called when entering/leaving the Projects panel: a gentle dolly-in. */
    setMode(mode) {
      if (mode === 'projects') {
        targetOffset = new THREE.Vector3(1.1, 0, -1.6);
        targetLook = new THREE.Vector3(-0.2, 0, 0);
      } else {
        targetOffset = new THREE.Vector3(0, 0, 0);
        targetLook = new THREE.Vector3(-1.2, 0, 0);
      }
    },
    update(dt, reducedMotion) {
      const speed = reducedMotion ? 1 : Math.min(1, dt * 2.2);
      currentOffset.lerp(targetOffset, speed);
      currentLook.lerp(targetLook, speed);
      camera.position.set(base.x + currentOffset.x, base.y + currentOffset.y, base.z + currentOffset.z);
      camera.lookAt(currentLook);
    },
    onResize(aspect) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    },
  };
}
