/* =====================================================================
   VIEWPORT ANCHOR
   Converts normalized viewport percentages (the coordinate system the
   composition spec is written in) into world-space positions/sizes at
   a fixed reference plane in front of the camera, and keeps that
   mapping correct across resizes.

   The camera is a simple fixed rig: positioned on +Z, looking straight
   down -Z at the origin, with no lateral offset or tilt. That means,
   at any given distance `d` from the camera, the visible half-height
   is `d * tan(fov/2)` and the visible half-width is `halfHeight *
   aspect` -- so a percentage position/size is just linear algebra, not
   an iterative fit.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';

export function createViewportAnchor(camera) {
  function planeExtentsAt(distance) {
    const halfHeight = distance * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const halfWidth = halfHeight * camera.aspect;
    return { halfWidth, halfHeight };
  }

  return {
    /** World position for a normalized (0-100) viewport point at a given
        distance in front of the camera (world Z = camera.position.z - distance). */
    point(xPct, yPct, distance) {
      const { halfWidth, halfHeight } = planeExtentsAt(distance);
      const x = (xPct / 100 - 0.5) * 2 * halfWidth;
      const y = (0.5 - yPct / 100) * 2 * halfHeight;
      const z = camera.position.z - distance;
      return new THREE.Vector3(x, y, z);
    },
    /** World (width, height) that correspond to given viewport percentages
        at a given distance -- for sizing an object's bounding box. */
    size(wPct, hPct, distance) {
      const { halfWidth, halfHeight } = planeExtentsAt(distance);
      return { width: (wPct / 100) * 2 * halfWidth, height: (hPct / 100) * 2 * halfHeight };
    },
  };
}

/** Projects a world position through the camera to normalized (0-100,
    0-100) viewport percentages -- used only for measurement/verification,
    never for layout itself (layout always flows the other direction). */
export function worldToPercent(camera, worldPos) {
  const v = worldPos.clone().project(camera);
  return { xPct: (v.x * 0.5 + 0.5) * 100, yPct: (1 - (v.y * 0.5 + 0.5)) * 100 };
}
