/* =====================================================================
   MENU NODES
   Same technical pivot as central-object.js: each node is a Canvas-2D-
   painted texture (outer ring, darker translucent interior, soft
   highlight, illuminated-when-active glow) on a camera-facing sprite,
   not raw torus/circle geometry -- deterministic control over exactly
   how "layered and dimensional" it looks, consistent with the central
   object's rendering technique.

   Positioned at the exact normalized viewport coordinates given in the
   spec via viewport-anchor.js (unchanged from the previous pass, which
   measured exact).
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';

const NODE_SPEC = [
  { x: 48, y: 24 },
  { x: 50, y: 34 },
  { x: 51, y: 44 },
  { x: 50, y: 54 },
  { x: 48, y: 64 },
];
const DEPTH = 9;

function paintNode(size, active) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2, cy = size / 2, r = size * 0.4;

  // Outer ring
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.lineWidth = size * 0.055;
  ctx.strokeStyle = active ? '#f3ffb0' : 'rgba(158,209,50,0.8)';
  ctx.shadowColor = active ? '#f3ffb0' : 'rgba(158,209,50,0.6)';
  ctx.shadowBlur = active ? size * 0.08 : size * 0.03;
  ctx.stroke();

  // Darker translucent interior
  ctx.shadowBlur = 0;
  const interiorGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.82);
  interiorGrad.addColorStop(0, active ? 'rgba(60,90,20,0.9)' : 'rgba(21,42,13,0.95)');
  interiorGrad.addColorStop(1, 'rgba(8,20,4,0.95)');
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2);
  ctx.fillStyle = interiorGrad;
  ctx.fill();

  // Soft highlight
  const hi = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, 0, cx - r * 0.25, cy - r * 0.25, r * 0.4);
  hi.addColorStop(0, active ? 'rgba(255,255,240,0.95)' : 'rgba(243,255,176,0.75)');
  hi.addColorStop(1, 'rgba(243,255,176,0)');
  ctx.beginPath();
  ctx.arc(cx - r * 0.2, cy - r * 0.2, r * 0.4, 0, Math.PI * 2);
  ctx.fillStyle = hi;
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildMenuNodes(scene, tokens, centralRoot, count, anchor) {
  const group = new THREE.Group();
  scene.add(group);

  const spec = NODE_SPEC.slice(0, count);
  const nodes = spec.map(({ x, y }) => {
    const inactiveTex = paintNode(128, false);
    const activeTex = paintNode(128, true);
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: inactiveTex, transparent: true, depthWrite: false }));
    sprite.scale.set(0.42, 0.42, 1);
    group.add(sprite);
    return { node: sprite, inactiveTex, activeTex, basePos: new THREE.Vector3(), specX: x, specY: y };
  });

  const links = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
      new THREE.LineBasicMaterial({ color: tokens.muted, transparent: true, opacity: 0.35 })
    );
    group.add(line);
    links.push(line);
  }
  const hubLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]),
    new THREE.LineBasicMaterial({ color: tokens.muted, transparent: true, opacity: 0.35 })
  );
  group.add(hubLine);

  function layout() {
    nodes.forEach((n) => {
      n.basePos.copy(anchor.point(n.specX, n.specY, DEPTH));
      n.node.position.copy(n.basePos);
    });
    links.forEach((line, i) => line.geometry.setFromPoints([nodes[i].basePos, nodes[i + 1].basePos]));
    const hubPoint = anchor.point(40, spec[0].y, DEPTH + 1);
    hubLine.geometry.setFromPoints([hubPoint, nodes[0].basePos]);
  }
  layout();

  let activeIndex = -1;
  function setLink(line, active) {
    line.material.color.set(active ? tokens.accentHi : tokens.muted);
    line.material.opacity = active ? 0.85 : 0.35;
  }

  return {
    group,
    nodes,
    setActive(index) {
      activeIndex = index;
      nodes.forEach((n, i) => {
        const active = i === index;
        n.node.material.map = active ? n.activeTex : n.inactiveTex;
        n.node.material.needsUpdate = true;
        n.node.scale.set(active ? 0.52 : 0.42, active ? 0.52 : 0.42, 1);
      });
      links.forEach((line, i) => setLink(line, i === index || i === index - 1));
      setLink(hubLine, index === 0);
    },
    worldPosition(index, target) {
      return nodes[index].node.getWorldPosition(target);
    },
    onResize: layout,
    update() {
      // Static for this fidelity pass.
    },
  };
}
