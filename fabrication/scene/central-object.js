/* =====================================================================
   CENTRAL OBJECT
   Technical pivot: instead of relying on real-time PBR material math to
   accidentally produce the reference's painterly, soft-edged, layered
   translucent look, each shell is a texture painted deterministically
   with Canvas 2D (organic silhouette, feathered edges, exact gradient
   stops) and applied to a camera-facing sprite. This gives pixel-level
   control over shape and color -- the thing raw material parameters
   couldn't reliably hit after repeated tuning -- while staying a real,
   interactive, lit 3D object (it still rotates/responds and lives in
   the same scene/camera/lighting as everything else).

   This is explicitly a DEVELOPMENT PLACEHOLDER. See swapModel() for
   how a real .glb replaces all of this later without touching any
   other module.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';

function roundRectBlobPath(ctx, cx, cy, r, seed) {
  // An irregular, soft organic silhouette -- not a perfect circle --
  // built from a ring of points perturbed by a fixed seed so it's
  // consistent across resizes but still looks hand-drawn.
  const points = 10;
  ctx.beginPath();
  for (let i = 0; i <= points; i++) {
    const a = (i / points) * Math.PI * 2;
    const n = Math.sin(a * 2.3 + seed) * 0.12 + Math.sin(a * 3.7 + seed * 1.7) * 0.08;
    const rr = r * (1 + n);
    const x = cx + Math.cos(a) * rr;
    const y = cy + Math.sin(a) * rr * 1.15; // slightly taller than wide, like the reference's wings
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** Paints one translucent organic "shell" layer: a soft-edged irregular
    blob with a gradient from a lighter highlight toward darker, more
    saturated edges -- the look of backlit, layered glass/resin. */
function paintShell(size, { seed, hiColor, loColor, loHex, blur, alpha }) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2, cy = size / 2, r = size * 0.36;

  // Hard-edged silhouette first (defined boundary, like the reference's
  // actual shell edge), then a much lighter blur just to soften that
  // edge slightly -- not to dissolve the whole shape into fog.
  roundRectBlobPath(ctx, cx, cy, r, seed);
  ctx.save();
  ctx.clip();
  ctx.filter = `blur(${blur}px)`;
  const grad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.3, r * 0.1, cx, cy, r * 1.05);
  grad.addColorStop(0, hiColor);
  grad.addColorStop(0.5, loColor);
  grad.addColorStop(0.85, loColor);
  grad.addColorStop(1, hexToRgba(loHex, 0));
  ctx.fillStyle = grad;
  ctx.globalAlpha = alpha;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** The small, very bright, additively-blended core -- the apparent
    light source, painted as a tight hot-white-to-yellow radial glow. */
function paintCore(size) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const cx = size / 2, cy = size / 2;
  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,250,200,0.9)');
  grad.addColorStop(0.55, 'rgba(230,255,140,0.45)');
  grad.addColorStop(1, 'rgba(230,255,140,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Canvas 2D painting needs plain sRGB hex strings, not THREE.Color's
// (possibly color-managed/linear) r/g/b floats -- so this maps the
// token names straight to the same hex values ref-palette.js defines,
// sidestepping any color-space conversion ambiguity.
const CSS_HEX = {
  accentHi: '#f3ffb0', accent: '#9ed132', accentSide: '#3c6a1a',
  chHi: '#2c4a1c', ch1: '#152a0d', chLo: '#081404',
};
function hexToRgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}
function colorToCss(tokenName, alpha) {
  return hexToRgba(CSS_HEX[tokenName], alpha);
}

export function buildCentralObject(scene, tokens, anchor) {
  const group = new THREE.Group();
  scene.add(group);
  const bodyGroup = new THREE.Group();
  group.add(bodyGroup);

  // --- Darker, larger orbital shells further back ---------------------
  const orbitalDefs = [
    { seed: 1.1, scale: 2.0, pos: [-0.1, -0.05, -0.6], alpha: 0.5 },
    { seed: 4.4, scale: 2.3, pos: [0.12, 0.05, -0.9], alpha: 0.35 },
  ];
  const orbitals = orbitalDefs.map((d) => {
    const tex = paintShell(512, {
      seed: d.seed, blur: 6, alpha: d.alpha,
      hiColor: colorToCss('ch1', 0.9),
      loColor: colorToCss('chLo', 0.7),
      loHex: CSS_HEX.chLo,
    });
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sprite.scale.set(d.scale, d.scale * 1.15, 1);
    sprite.position.set(...d.pos);
    group.add(sprite);
    return sprite;
  });

  // --- The layered translucent shells themselves (the visible "body") -
  const shellDefs = [
    { seed: 0.4, scale: 1.25, pos: [0.05, 0.08, 0.15], alpha: 0.85, hi: 'accentHi', lo: 'accent' },
    { seed: 2.6, scale: 1.1, pos: [-0.12, -0.1, 0.3], alpha: 0.7, hi: 'accent', lo: 'accentSide' },
    { seed: 5.2, scale: 0.95, pos: [0.1, -0.18, 0.45], alpha: 0.65, hi: 'accent', lo: 'chHi' },
  ];
  const shells = shellDefs.map((d) => {
    const tex = paintShell(512, {
      seed: d.seed, blur: 4, alpha: d.alpha,
      hiColor: colorToCss(d.hi, 0.95),
      loColor: colorToCss(d.lo, 0.8),
      loHex: CSS_HEX[d.lo],
    });
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    sprite.scale.set(d.scale, d.scale * 1.2, 1);
    sprite.position.set(...d.pos);
    bodyGroup.add(sprite);
    return sprite;
  });

  // --- Bright core, additively blended on top -------------------------
  const coreTex = paintCore(512);
  const core = new THREE.Sprite(new THREE.SpriteMaterial({
    map: coreTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  core.scale.set(0.55, 0.55, 1);
  core.position.set(0.02, 0.04, 0.5);
  bodyGroup.add(core);

  const coreLight = new THREE.PointLight(tokens.accentHi, 2.5, 5, 2);
  coreLight.position.copy(core.position);
  bodyGroup.add(coreLight);

  // --- Size and position from the normalized composition spec --------
  const bodyBox = new THREE.Box3().setFromObject(bodyGroup);
  const designWidth = bodyBox.max.x - bodyBox.min.x;
  const designHeight = bodyBox.max.y - bodyBox.min.y;
  const DEPTH = 10;
  // Empirical correction for the same reason as before: the measured
  // render doesn't come out as a pure linear function of input scale.
  const WIDTH_CORRECTION = 1.08;
  const HEIGHT_CORRECTION = 0.95;
  function layout() {
    const target = anchor.size(24 * WIDTH_CORRECTION, 46 * HEIGHT_CORRECTION, DEPTH);
    group.scale.set(target.width / designWidth, target.height / designHeight, (target.width / designWidth + target.height / designHeight) / 2);
    group.position.copy(anchor.point(34, 42, DEPTH));
  }
  layout();

  let selectionPulse = 0;

  return {
    root: group,
    bodyGroup,
    core,
    onSelectionChange() { selectionPulse = 1; },
    onResize: layout,
    update(dt, elapsed, reducedMotion) {
      if (!reducedMotion) {
        [...shells, ...orbitals].forEach((s, i) => {
          s.material.rotation += dt * (0.03 + i * 0.01) * (i % 2 === 0 ? 1 : -1);
        });
        const breathe = 1 + Math.sin(elapsed * 0.6) * 0.015 + selectionPulse * 0.03;
        core.scale.set(0.55 * breathe, 0.55 * breathe, 1);
      }
      selectionPulse *= reducedMotion ? 0 : 0.9;
    },
    swapModel(object3D) {
      [...shells, ...orbitals].forEach((s) => group.remove(s));
      bodyGroup.remove(core);
      object3D.position.set(0, 0, 0);
      group.add(object3D);
    },
  };
}
