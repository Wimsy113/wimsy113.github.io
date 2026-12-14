/* =====================================================================
   ENVIRONMENT
   The enclosing digital space: nested wireframe shells, a receding
   floor grid, and fog -- the spatial techniques the Xbox dashboard
   reference uses to feel like an enclosed environment, built from the
   homepage's own line/grid tokens rather than new colors.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';
import { wireLine } from './materials.js';

export function buildEnvironment(scene, tokens, { reducedMotion } = {}) {
  scene.fog = new THREE.FogExp2(tokens.bg.getHex(), 0.045);
  scene.background = tokens.bg;

  const group = new THREE.Group();
  const shells = [];

  // Nested, slightly offset wireframe spheres -- the "enclosing" shells.
  const radii = [7, 9.5, 12.5];
  radii.forEach((r, i) => {
    const geo = new THREE.IcosahedronGeometry(r, 1);
    const mesh = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo),
      wireLine(tokens, 0.1 - i * 0.025)
    );
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0);
    group.add(mesh);
    shells.push(mesh);
  });

  // Receding floor grid, well below the action, for depth + perspective cues.
  const grid = new THREE.GridHelper(60, 40, tokens.ink.getHex(), tokens.ink.getHex());
  grid.material.transparent = true;
  grid.material.opacity = 0.05;
  grid.position.y = -4.2;
  group.add(grid);

  // A soft, very large backdrop plane that catches the rim light faintly.
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(80, 44),
    new THREE.MeshBasicMaterial({ color: tokens.chLo, transparent: true, opacity: 0.6 })
  );
  backdrop.position.z = -20;
  group.add(backdrop);

  scene.add(group);

  return {
    group,
    update(dt, elapsed) {
      if (reducedMotion()) return;
      shells.forEach((s, i) => {
        s.rotation.y += dt * 0.015 * (i % 2 === 0 ? 1 : -1);
        s.rotation.x += dt * 0.006;
      });
    },
  };
}
