/* =====================================================================
   MENU NODES
   The 3D half of the spatial selection menu: a node for each nav item,
   arranged in a shallow arc to the right of the central object, each
   joined to the object by a curved connector line. The DOM menu buttons
   (built in interface.js) are positioned over these nodes every frame
   by projecting their world position to screen space -- so the "real"
   navigation controls are accessible HTML, physically anchored to the
   3D structure rather than floating independently beside it.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';
import { accentGlow, connectorLine } from './materials.js';

export function buildMenuNodes(scene, tokens, centralRoot, count) {
  const group = new THREE.Group();
  scene.add(group);

  const nodes = [];
  const arcRadius = 4.6;
  const arcSpan = Math.PI * 0.46; // shallow arc, not a full semicircle
  const startAngle = -arcSpan / 2;

  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    const angle = startAngle + t * arcSpan;
    const pos = new THREE.Vector3(
      1.6 + Math.cos(angle) * arcRadius * 0.55,
      (0.5 - t) * 2.6,
      Math.sin(angle) * arcRadius * 0.4 - 1.2
    );

    const node = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 16), accentGlow(tokens, 0.4));
    node.position.copy(pos);
    group.add(node);

    // Curved connector from the central object to this node.
    const start = new THREE.Vector3(0.4, pos.y * 0.3, 0);
    const mid = start.clone().lerp(pos, 0.5).add(new THREE.Vector3(0.3, 0, 0.4));
    const curve = new THREE.QuadraticBezierCurve3(start, mid, pos);
    const line = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(curve.getPoints(24)),
      connectorLine(tokens, false)
    );
    group.add(line);

    nodes.push({ node, line, basePos: pos.clone() });
  }

  let activeIndex = -1;

  return {
    group,
    nodes,
    setActive(index) {
      activeIndex = index;
      nodes.forEach((n, i) => {
        const active = i === index;
        n.node.material.opacity = active ? 0.95 : 0.4;
        n.node.scale.setScalar(active ? 1.6 : 1);
        n.line.material.color.set(active ? tokens.accent : tokens.muted);
        n.line.material.opacity = active ? 0.9 : 0.3;
      });
    },
    /** World position of a node, for screen-space projection in interface.js */
    worldPosition(index, target) {
      return nodes[index].node.getWorldPosition(target);
    },
    update(dt, elapsed, reducedMotion) {
      if (reducedMotion) return;
      nodes.forEach((n, i) => {
        const bob = Math.sin(elapsed * 0.8 + i) * 0.04;
        n.node.position.y = n.basePos.y + bob;
      });
    },
  };
}
