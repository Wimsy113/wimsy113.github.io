/* =====================================================================
   CENTRAL OBJECT
   A layered, translucent, organic structure with a luminous interior --
   not a solid sphere. Three kinds of geometry, nested:
     1. a bright emissive core (the light source itself, no reliance on
        external specular reflection to read as "lit from within")
     2. several smooth, high-poly, irregular "shell" blobs stretched
        vertically and offset around the core -- these are translucent
        (transmission + low opacity) so the core's light and color pass
        through and shift toward the shell's own green as it does
     3. one or two larger, darker, more transparent "orbital" shells
        further back, for depth

   This is explicitly a DEVELOPMENT PLACEHOLDER (per the original
   brief): procedural, not final sculptural art. See swapModel() for
   how a real .glb replaces it later without touching any other module.

   Sized and positioned entirely from normalized viewport percentages
   via viewport-anchor.js, per the composition spec -- not hand-tuned
   pixel values.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';

function smoothDisplace(geometry, amount, freq) {
  const pos = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const n = Math.sin(v.x * freq) + Math.sin(v.y * freq * 1.3 + 1.7) + Math.sin(v.z * freq * 0.9 + 3.1);
    v.addScaledVector(v.clone().normalize(), (n / 3) * amount);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  geometry.computeVertexNormals();
}

function shellMaterial(tokens, { color, opacity, emissiveIntensity }) {
  return new THREE.MeshPhysicalMaterial({
    color,
    metalness: 0,
    roughness: 0.55,
    transmission: 0.7,
    thickness: 1.2,
    ior: 1.2,
    transparent: true,
    opacity,
    emissive: tokens.accent,
    emissiveIntensity,
    side: THREE.DoubleSide,
    flatShading: false,
  });
}

export function buildCentralObject(scene, tokens, anchor) {
  const group = new THREE.Group();
  scene.add(group);
  // Everything that counts as "the central object's visible body" for
  // sizing purposes -- the orbitals further down are intentionally
  // excluded (they're meant to be larger/fainter background shapes, not
  // part of the body measurement).
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // --- Bright core: the apparent light source, not a lit surface -----
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.34, 32, 24),
    new THREE.MeshBasicMaterial({ color: tokens.accentHi })
  );
  bodyGroup.add(core);
  const coreLight = new THREE.PointLight(tokens.accentHi, 3.5, 4, 2);
  bodyGroup.add(coreLight);

  // --- Translucent organic shells, stretched vertically (the "wings") -
  const shellDefs = [
    { radius: 0.62, scale: [1, 1.7, 0.9], rot: [0.3, 0.2, 0.4], pos: [0.04, 0.05, 0.1], opacity: 0.55, emissive: 0.1 },
    { radius: 0.55, scale: [0.85, 1.9, 0.85], rot: [-0.4, 0.6, -0.2], pos: [-0.08, -0.1, -0.05], opacity: 0.4, emissive: 0.07 },
    { radius: 0.5, scale: [1.1, 1.4, 0.8], rot: [0.6, -0.3, 0.5], pos: [0.1, -0.12, 0.08], opacity: 0.35, emissive: 0.06 },
  ];
  const shells = [];
  shellDefs.forEach((d) => {
    const geo = new THREE.IcosahedronGeometry(d.radius, 5);
    smoothDisplace(geo, d.radius * 0.18, 2.2);
    const mesh = new THREE.Mesh(geo, shellMaterial(tokens, { color: tokens.chHi, opacity: d.opacity, emissiveIntensity: d.emissive }));
    mesh.scale.set(...d.scale);
    mesh.rotation.set(...d.rot);
    mesh.position.set(...d.pos);
    bodyGroup.add(mesh);
    shells.push(mesh);
  });

  const bodyBox = new THREE.Box3().setFromObject(bodyGroup);
  const designWidth = bodyBox.max.x - bodyBox.min.x;
  const designHeight = bodyBox.max.y - bodyBox.min.y;

  // --- Larger, darker orbital structures behind the object -----------
  const orbitalDefs = [
    { radius: 0.95, scale: [1, 1.5, 0.6], rot: [0.5, 0.4, 0], pos: [-0.05, 0, -0.5], opacity: 0.22 },
    { radius: 1.15, scale: [0.9, 1.7, 0.5], rot: [-0.3, -0.5, 0.3], pos: [0.08, -0.05, -0.75], opacity: 0.14 },
  ];
  orbitalDefs.forEach((d) => {
    const geo = new THREE.IcosahedronGeometry(d.radius, 4);
    smoothDisplace(geo, d.radius * 0.12, 1.6);
    const mesh = new THREE.Mesh(geo, shellMaterial(tokens, { color: tokens.ch1, opacity: d.opacity, emissiveIntensity: 0.02 }));
    mesh.scale.set(...d.scale);
    mesh.rotation.set(...d.rot);
    mesh.position.set(...d.pos);
    group.add(mesh);
    shells.push(mesh);
  });

  // --- Size and position from the normalized composition spec --------
  const DEPTH = 10; // distance from camera to the object's reference plane
  // Empirical correction: the body's rotated, irregular shells make its
  // axis-aligned bounding box not a pure linear function of the group's
  // scale, so a measured render came out ~15% narrower/~13.5% taller and
  // ~2pt off-center than the scale/position inputs alone predict. These
  // factors were derived from that measurement (see the brief's own
  // instruction to visually/numerically verify and correct).
  const WIDTH_CORRECTION = 1.182;
  const HEIGHT_CORRECTION = 0.881;
  function layout() {
    const target = anchor.size(24 * WIDTH_CORRECTION, 46 * HEIGHT_CORRECTION, DEPTH);
    group.scale.set(target.width / designWidth, target.height / designHeight, (target.width / designWidth + target.height / designHeight) / 2);
    group.position.copy(anchor.point(34 - 2.2, 42 + 1.4, DEPTH));
  }
  layout();

  return {
    root: group,
    bodyGroup,
    core,
    onSelectionChange() {},
    onResize: layout,
    update() {
      // Intentionally static for this fidelity pass -- see camera-rig.js.
    },
    swapModel(object3D) {
      shells.forEach((s) => group.remove(s));
      group.remove(core);
      object3D.position.set(0, 0, 0);
      group.add(object3D);
    },
  };
}
