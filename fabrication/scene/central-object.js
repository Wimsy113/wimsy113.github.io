/* =====================================================================
   CENTRAL OBJECT
   The compositional anchor, positioned left-of-center per the brief.
   This is explicitly a DEVELOPMENT PLACEHOLDER: a procedurally
   displaced icosahedron standing in for whatever sculptural asset is
   created later. See swapModel() below for how a real .glb replaces it
   without touching any other module.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';
import { liquidMetal } from './materials.js';

function displace(geometry, amount) {
  const pos = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = (Math.sin(v.x * 1.7) + Math.sin(v.y * 2.1) + Math.sin(v.z * 1.3)) / 3;
    v.addScaledVector(v.clone().normalize(), n * amount);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
}

export function buildCentralObject(scene, tokens) {
  const root = new THREE.Group();
  root.position.set(-3.2, 0.2, 0);
  scene.add(root);

  // --- Placeholder core geometry -----------------------------------
  const coreGeo = new THREE.IcosahedronGeometry(1.6, 4);
  displace(coreGeo, 0.22);
  const core = new THREE.Mesh(coreGeo, liquidMetal(tokens));
  root.add(core);

  // Inner illuminated "organ" -- subtle internal light source.
  const innerLight = new THREE.PointLight(tokens.accent, 2.2, 6, 2);
  root.add(innerLight);
  const innerGlow = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.55, 1),
    new THREE.MeshBasicMaterial({ color: tokens.accent, transparent: true, opacity: 0.5 })
  );
  root.add(innerGlow);

  // --- Independently moving satellite shards ------------------------
  const satellites = [];
  const satCount = 4;
  for (let i = 0; i < satCount; i++) {
    const geo = new THREE.OctahedronGeometry(0.16 + Math.random() * 0.08);
    const mesh = new THREE.Mesh(geo, liquidMetal(tokens, { color: tokens.ch1 }));
    const radius = 2.3 + Math.random() * 0.6;
    const speed = 0.12 + Math.random() * 0.1;
    const offset = (i / satCount) * Math.PI * 2;
    const tilt = Math.random() * 0.6 - 0.3;
    root.add(mesh);
    satellites.push({ mesh, radius, speed, offset, tilt });
  }

  let selectionPulse = 0;

  return {
    root,
    core,
    /** Called when the active menu selection changes. */
    onSelectionChange() {
      selectionPulse = 1;
    },
    update(dt, elapsed, reducedMotion) {
      if (!reducedMotion) {
        core.rotation.y += dt * 0.08;
        core.rotation.x += dt * 0.02;
        const breathe = 1 + Math.sin(elapsed * 0.6) * 0.015;
        core.scale.setScalar(breathe + selectionPulse * 0.04);
        satellites.forEach((s) => {
          const a = elapsed * s.speed + s.offset;
          s.mesh.position.set(
            Math.cos(a) * s.radius,
            Math.sin(a * 0.7 + s.tilt) * s.radius * 0.5,
            Math.sin(a) * s.radius
          );
          s.mesh.rotation.x += dt * 0.6;
          s.mesh.rotation.y += dt * 0.4;
        });
      }
      innerGlow.material.opacity = 0.4 + Math.sin(elapsed * 1.4) * 0.1 + selectionPulse * 0.3;
      innerLight.intensity = 2.2 + selectionPulse * 2.5;
      selectionPulse *= reducedMotion ? 0 : 0.92;
    },
    /**
     * Swap the placeholder for a real GLTF/GLB model. Call once the asset
     * is ready: swapModel(loadedSceneObject). The loaded object replaces
     * `core` as a child of `root`, so position/selection logic above is
     * unaffected.
     */
    swapModel(object3D) {
      root.remove(core);
      object3D.position.set(0, 0, 0);
      root.add(object3D);
    },
  };
}
