/* =====================================================================
   ENVIRONMENT
   One coherent, large latitude/longitude wireframe sphere, viewed from
   outside -- which naturally produces exactly the look the brief asks
   for without any artificial per-line randomness: lines spread out and
   read faintly near the center (where the grid faces the camera
   head-on) and compress/densify naturally near the silhouette edge
   (grazing angle, more structure visible toward the edges of the
   frame). No chaotic triangulated net, no floor grid.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';

export function buildEnvironment(scene, tokens) {
  scene.fog = new THREE.FogExp2(tokens.bg.getHex(), 0.012);
  scene.background = tokens.bg;

  const group = new THREE.Group();

  const sphereGeo = new THREE.SphereGeometry(13, 22, 14);
  const wireframe = new THREE.Mesh(
    sphereGeo,
    new THREE.MeshBasicMaterial({ color: tokens.accentSide, wireframe: true, transparent: true, opacity: 0.3 })
  );
  wireframe.position.set(0, 0, -4);
  group.add(wireframe);

  // Two large, more subtle orbit rings for additional enclosing depth.
  const ringMat = new THREE.LineBasicMaterial({ color: tokens.muted, transparent: true, opacity: 0.22 });
  [
    { r: 9, tilt: [Math.PI / 2.3, 0.15, 0] },
    { r: 11, tilt: [Math.PI / 2, -0.25, 0.4] },
  ].forEach(({ r, tilt }) => {
    const curve = new THREE.EllipseCurve(0, 0, r, r * 0.4, 0, Math.PI * 2);
    const pts = curve.getPoints(128).map((p) => new THREE.Vector3(p.x, p.y, 0));
    const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), ringMat);
    ring.position.z = -3;
    ring.rotation.set(...tilt);
    group.add(ring);
  });

  scene.add(group);

  return {
    group,
    update() {
      // Static for this fidelity pass -- see camera-rig.js.
    },
  };
}
