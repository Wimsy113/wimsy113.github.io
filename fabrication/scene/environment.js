/* =====================================================================
   ENVIRONMENT
   The enclosing digital space: the reference uses an orderly, curved
   latitude/longitude wireframe sphere (plus large orbit rings), not a
   chaotic triangulated net -- this reproduces that structure directly
   using the homepage's own line/accent tokens.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';

export function buildEnvironment(scene, tokens, { reducedMotion } = {}) {
  scene.fog = new THREE.FogExp2(tokens.bg.getHex(), 0.025);
  scene.background = tokens.bg;

  const group = new THREE.Group();
  const shells = [];

  // A large, clean lat/long wireframe sphere -- UV sphere wireframing
  // naturally produces an orderly curved grid (meridians + parallels),
  // not scattered triangles.
  const sphereGeo = new THREE.SphereGeometry(16, 28, 16);
  const sphereWire = new THREE.Mesh(
    sphereGeo,
    new THREE.MeshBasicMaterial({ color: tokens.ink, wireframe: true, transparent: true, opacity: 0.1 })
  );
  group.add(sphereWire);
  shells.push(sphereWire);

  // A second, inner shell at a different rotation for depth/parallax.
  const sphereGeo2 = new THREE.SphereGeometry(10.5, 20, 12);
  const sphereWire2 = new THREE.Mesh(
    sphereGeo2,
    new THREE.MeshBasicMaterial({ color: tokens.accent, wireframe: true, transparent: true, opacity: 0.07 })
  );
  group.add(sphereWire2);
  shells.push(sphereWire2);

  // Large tilted orbit rings, echoing the ring around the central object
  // but at environment scale -- the reference's wide sweeping arcs.
  const ringMat = new THREE.LineBasicMaterial({ color: tokens.ink, transparent: true, opacity: 0.16 });
  const rings = [];
  [
    { r: 13, tilt: [Math.PI / 2.4, 0.2, 0.1] },
    { r: 17, tilt: [Math.PI / 2.1, -0.3, 0.6] },
  ].forEach(({ r, tilt }) => {
    const curve = new THREE.EllipseCurve(0, 0, r, r * 0.42, 0, Math.PI * 2);
    const pts = curve.getPoints(128).map((p) => new THREE.Vector3(p.x, p.y, 0));
    const ring = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), ringMat);
    ring.rotation.set(...tilt);
    group.add(ring);
    rings.push(ring);
  });

  scene.add(group);

  return {
    group,
    update(dt, elapsed) {
      if (reducedMotion()) return;
      shells[0].rotation.y += dt * 0.01;
      shells[1].rotation.y -= dt * 0.016;
      shells[1].rotation.x += dt * 0.004;
      rings.forEach((r, i) => { r.rotation.z += dt * 0.006 * (i % 2 === 0 ? 1 : -1); });
    },
  };
}
