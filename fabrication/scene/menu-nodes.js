/* =====================================================================
   MENU NODES
   A tight vertical chain of nodes positioned immediately against the
   central object's edge, linked by short angular (not smoothly curved)
   segments -- a schematic/circuit-trace line, matching the reference's
   connector style -- plus a direct stub from the object into the first
   node. The DOM menu bars (interface.js) are positioned over these
   nodes every frame by projecting their world position to screen space.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';
import { accentGlow, connectorLine } from './materials.js';

function angularPath(a, b, jogX) {
  // Two short right-angled jogs instead of a smooth bow -- a circuit-
  // trace look rather than an organic curve.
  const mid1 = new THREE.Vector3(a.x + jogX, a.y, a.z);
  const mid2 = new THREE.Vector3(a.x + jogX, b.y, b.z);
  return [a, mid1, mid2, b];
}

export function buildMenuNodes(scene, tokens, centralRoot, count) {
  const group = new THREE.Group();
  scene.add(group);

  const nodes = [];
  // Immediately adjacent to the sphere's right edge (sphere radius 2.7,
  // centered at x=-3.1 -> right edge sits at roughly x=-0.4).
  const colX = -0.1;
  const span = 2.7;
  const top = span / 2;

  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5;
    const pos = new THREE.Vector3(colX, top - t * span, 0.3);

    const node = new THREE.Mesh(new THREE.SphereGeometry(0.1, 16, 16), accentGlow(tokens, 0.4));
    node.position.copy(pos);
    group.add(node);

    nodes.push({ node, basePos: pos.clone() });
  }

  const links = [];
  for (let i = 0; i < nodes.length - 1; i++) {
    const path = angularPath(nodes[i].basePos, nodes[i + 1].basePos, 0.18);
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(path), connectorLine(tokens, false));
    group.add(line);
    links.push(line);
  }

  // Direct stub from the object's edge into the top of the chain.
  const hubStart = new THREE.Vector3(-0.4, nodes[0].basePos.y, 0.3);
  const hubLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([hubStart, nodes[0].basePos]),
    connectorLine(tokens, true)
  );
  group.add(hubLine);

  let activeIndex = -1;
  function setLink(line, active) {
    line.material.color.set(active ? tokens.accent : tokens.muted);
    line.material.opacity = active ? 0.9 : 0.35;
  }

  return {
    group,
    nodes,
    setActive(index) {
      activeIndex = index;
      nodes.forEach((n, i) => {
        const active = i === index;
        n.node.material.opacity = active ? 0.95 : 0.45;
        n.node.material.color.set(active ? tokens.accentHi : tokens.muted);
        n.node.scale.setScalar(active ? 1.7 : 1);
      });
      links.forEach((line, i) => setLink(line, i === index || i === index - 1));
      setLink(hubLine, index === 0);
    },
    worldPosition(index, target) {
      return nodes[index].node.getWorldPosition(target);
    },
    update(dt, elapsed, reducedMotion) {
      if (reducedMotion) return;
      nodes.forEach((n, i) => {
        const bob = Math.sin(elapsed * 0.8 + i) * 0.02;
        n.node.position.y = n.basePos.y + bob;
      });
    },
  };
}
