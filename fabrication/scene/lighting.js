/* =====================================================================
   LIGHTING
   Deliberately minimal external lighting for this pass: the central
   object's glow comes from its own internal light + emissive materials
   (built in central-object.js), not from an external key light creating
   a specular highlight on its surface -- the brief is explicit that the
   illumination must read as originating from within the object.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';

export function buildLighting(scene, tokens) {
  const ambient = new THREE.AmbientLight(tokens.ch2, 0.7);
  scene.add(ambient);

  // A very soft, dim fill so the nodes/environment aren't pure silhouette
  // -- not aimed to create a visible highlight on the central object.
  const fill = new THREE.PointLight(tokens.accent, 0.6, 24, 2);
  fill.position.set(4, 3, 8);
  scene.add(fill);

  return {
    ambient, fill,
    pulseRim() {},
    update() {},
  };
}
