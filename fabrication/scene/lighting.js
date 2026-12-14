/* =====================================================================
   LIGHTING
   A restrained three-point-ish rig using the homepage's own accent
   color as the rim light, so reflections on the central object read as
   "this site's lime," not a generic studio HDRI.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';

export function buildLighting(scene, tokens) {
  const ambient = new THREE.AmbientLight(tokens.ch2, 0.9);
  scene.add(ambient);

  const key = new THREE.PointLight(tokens.ink, 9, 20, 2);
  key.position.set(-2.8, 3, 4);
  scene.add(key);

  const rim = new THREE.PointLight(tokens.accent, 2.2, 14, 2);
  rim.position.set(-4.4, -1.2, -2);
  scene.add(rim);

  const fill = new THREE.PointLight(tokens.chHi, 1.6, 20, 2);
  fill.position.set(2, -2, 4);
  scene.add(fill);

  return {
    ambient, key, rim, fill,
    /** Subtle, selection-driven response: the rim brightens briefly. */
    pulseRim(strength = 1) {
      rim.userData.pulse = strength;
    },
    update(dt) {
      if (rim.userData.pulse) {
        rim.intensity = THREE.MathUtils.lerp(rim.intensity, 4 + rim.userData.pulse * 3, Math.min(1, dt * 4));
        rim.userData.pulse *= 0.9;
        if (rim.userData.pulse < 0.01) rim.userData.pulse = 0;
      } else {
        rim.intensity = THREE.MathUtils.lerp(rim.intensity, 4, Math.min(1, dt * 2));
      }
    },
  };
}
