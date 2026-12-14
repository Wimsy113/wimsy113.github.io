/* =====================================================================
   CENTRAL OBJECT
   A direct composition match for the reference: one large, smooth,
   luminous sphere (not an organic blob) positioned left-of-center, with
   several overlapping translucent shard fragments layered across its
   surface, and a single tilted orbit ring -- the reference's "cracked
   shell around a glowing core" structure.

   This is explicitly a DEVELOPMENT PLACEHOLDER (per the brief): the
   sphere and shards are procedural, not a final sculptural asset, and
   the core deliberately has no logo/icon in it (the reference's "X" is
   Microsoft's Xbox brand mark -- reproducing that specific glyph isn't
   appropriate here, so the core is left as plain glowing light, ready
   for a real motif once real artwork exists). See swapModel() for how
   a real .glb replaces all of this without touching any other module.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';
import { crystalShell } from './materials.js';

/** A small radial-gradient canvas texture: bright hot core fading to the
    accent color at the rim, used as the sphere's emissive map so the
    glow falloff is exact and art-directable, not dependent on point-light
    distance falloff. */
function buildGlowTexture(tokens) {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size * 0.4, cy = size * 0.38; // hotspot offset up-left, matching the reference
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.68);
  grad.addColorStop(0, '#ffffff');
  grad.addColorStop(0.06, '#f3ffcf');
  grad.addColorStop(0.22, tokens.accentHi.getStyle());
  grad.addColorStop(0.55, tokens.accent.getStyle());
  grad.addColorStop(1, tokens.accentSide.getStyle());
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function shardGeometry(radius) {
  // An irregular, roughly triangular/quad fragment -- a flat plane with
  // randomized corners, not a clean primitive, echoing the reference's
  // cracked-shell pieces.
  const points = [];
  const corners = 4 + Math.floor(Math.random() * 2);
  for (let i = 0; i < corners; i++) {
    const a = (i / corners) * Math.PI * 2 + Math.random() * 0.4;
    const r = radius * (0.7 + Math.random() * 0.3);
    points.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  const shape = new THREE.Shape(points);
  return new THREE.ShapeGeometry(shape);
}

export function buildCentralObject(scene, tokens) {
  const root = new THREE.Group();
  root.position.set(-3.1, 0.1, 0);
  scene.add(root);

  // --- The sphere itself: smooth silhouette, matching the reference's
  // clean round composition rather than an organic/faceted blob. ---
  const radius = 2.7;
  const glowTex = buildGlowTexture(tokens);
  const sphereMat = crystalShell(tokens);
  sphereMat.flatShading = false;
  sphereMat.emissiveMap = glowTex;
  sphereMat.emissive = new THREE.Color('#ffffff');
  sphereMat.emissiveIntensity = 0.55;
  const core = new THREE.Mesh(new THREE.SphereGeometry(radius, 64, 48), sphereMat);
  root.add(core);

  // A bright interior light so the hotspot also casts real illumination
  // onto the shards and nodes nearby, not just a flat texture.
  const innerLight = new THREE.PointLight(tokens.accentHi, 6, 11, 2);
  innerLight.position.set(radius * 0.35, radius * 0.3, radius * 0.5);
  root.add(innerLight);

  // --- Layered translucent shard fragments across the shell ---------
  const shardMat = new THREE.MeshPhysicalMaterial({
    color: tokens.chHi,
    metalness: 0.5,
    roughness: 0.2,
    transmission: 0.55,
    thickness: 0.4,
    transparent: true,
    opacity: 0.5,
    side: THREE.DoubleSide,
    emissive: tokens.accent,
    emissiveIntensity: 0.08,
  });
  const shards = [];
  const shardCount = 5;
  for (let i = 0; i < shardCount; i++) {
    const mesh = new THREE.Mesh(shardGeometry(radius * (0.55 + Math.random() * 0.35)), shardMat.clone());
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(THREE.MathUtils.randFloatSpread(1.4));
    const d = radius * 0.92;
    mesh.position.setFromSphericalCoords(d, phi, theta);
    mesh.lookAt(0, 0, 0);
    mesh.rotateY(Math.PI / 2);
    mesh.rotateZ(Math.random() * Math.PI);
    root.add(mesh);
    shards.push(mesh);
  }

  // --- A single tilted orbit ring, like the reference's ring/ellipse -
  const ringCurve = new THREE.EllipseCurve(0, 0, radius * 1.35, radius * 0.5, 0, Math.PI * 2);
  const ringPoints = ringCurve.getPoints(96).map((p) => new THREE.Vector3(p.x, p.y, 0));
  const ring = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(ringPoints),
    new THREE.LineBasicMaterial({ color: tokens.accentHi, transparent: true, opacity: 0.4 })
  );
  ring.rotation.set(Math.PI / 2.6, 0.3, 0.5);
  root.add(ring);

  let selectionPulse = 0;

  return {
    root,
    core,
    onSelectionChange() {
      selectionPulse = 1;
    },
    update(dt, elapsed, reducedMotion) {
      if (!reducedMotion) {
        core.rotation.y += dt * 0.05;
        ring.rotation.z += dt * 0.04;
        shards.forEach((s, i) => {
          s.rotation.z += dt * (0.05 + i * 0.01) * (i % 2 === 0 ? 1 : -1);
        });
        const breathe = 1 + Math.sin(elapsed * 0.6) * 0.012;
        core.scale.setScalar(breathe + selectionPulse * 0.03);
      }
      sphereMat.emissiveIntensity = 0.55 + Math.sin(elapsed * 1.1) * 0.04 + selectionPulse * 0.25;
      innerLight.intensity = 3 + selectionPulse * 2;
      selectionPulse *= reducedMotion ? 0 : 0.92;
    },
    swapModel(object3D) {
      root.remove(core);
      object3D.position.set(0, 0, 0);
      root.add(object3D);
    },
  };
}
