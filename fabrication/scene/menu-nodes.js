/* =====================================================================
   MENU NODES
   Five selection nodes at the exact normalized viewport coordinates
   given in the composition spec (not a formula-derived arc -- the
   specified X/Y values already encode the bulge toward the middle
   item). Each node is a small layered structure (outer ring + darker
   translucent interior + highlight), not a flat dot, connected to its
   neighbor by a straight segment and to the central object by one stub.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';

const NODE_SPEC = [
  { x: 48, y: 24 },
  { x: 50, y: 34 },
  { x: 51, y: 44 },
  { x: 50, y: 54 },
  { x: 48, y: 64 },
];
const DEPTH = 9; // slightly in front of the central object's z=10 plane

function buildNodeMesh(tokens) {
  const group = new THREE.Group();

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.14, 0.022, 10, 28),
    new THREE.MeshStandardMaterial({ color: tokens.muted, emissive: tokens.accent, emissiveIntensity: 0.15, roughness: 0.4 })
  );
  group.add(ring);

  const interior = new THREE.Mesh(
    new THREE.CircleGeometry(0.11, 24),
    new THREE.MeshPhysicalMaterial({
      color: tokens.ch1, transparent: true, opacity: 0.6,
      transmission: 0.3, roughness: 0.4, emissive: tokens.accent, emissiveIntensity: 0.08,
    })
  );
  group.add(interior);

  const highlight = new THREE.Mesh(
    new THREE.CircleGeometry(0.045, 16),
    new THREE.MeshBasicMaterial({ color: tokens.accentHi, transparent: true, opacity: 0.8 })
  );
  highlight.position.set(-0.03, 0.03, 0.01);
  group.add(highlight);

  return { group, ring, interior, highlight };
}

export function buildMenuNodes(scene, tokens, centralRoot, count, anchor) {
  const group = new THREE.Group();
  scene.add(group);

  const spec = NODE_SPEC.slice(0, count);
  const nodes = spec.map(({ x, y }) => {
    const built = buildNodeMesh(tokens);
    group.add(built.group);
    return { ...built, node: built.group, basePos: new THREE.Vector3(), specX: x, specY: y };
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
    links.forEach((line, i) => {
      line.geometry.setFromPoints([nodes[i].basePos, nodes[i + 1].basePos]);
    });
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
        n.ring.material.emissiveIntensity = active ? 1.1 : 0.15;
        n.interior.material.opacity = active ? 0.85 : 0.6;
        n.interior.material.emissiveIntensity = active ? 0.5 : 0.08;
        n.highlight.material.opacity = active ? 1 : 0.6;
        n.node.scale.setScalar(active ? 1.3 : 1);
      });
      links.forEach((line, i) => setLink(line, i === index || i === index - 1));
      setLink(hubLine, index === 0);
    },
    worldPosition(index, target) {
      return nodes[index].node.getWorldPosition(target);
    },
    onResize: layout,
    update() {
      // Static for this fidelity pass -- see camera-rig.js.
    },
  };
}
