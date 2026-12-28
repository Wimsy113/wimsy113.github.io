/* Krystyna Ewing — symbiote organism theme transition.
   A physically rendered, 3D Three.js creature (tapered tube tendrils with
   branching + organic membranes, growing from their tips, over a noise-
   displaced obsidian body) sweeps out from the clicked theme toggle. A
   coverage mask derived from the organism's own rendered silhouette (via
   the View Transitions API) reveals the destination theme exactly where
   the creature has crawled — the mask follows the organism, it does not
   drive it. On completion the organism physically retracts back into the
   toggle, after the theme swap is already fully committed and visible.

   Public API (ES module, assigns onto window so plain <script> files like
   home.js can use it without becoming modules themselves):
     window.SymbioteOrganism.createTransition(opts) -> {
       play(x, y, applyThemeFn) -> Promise,   // x/y: CSS px origin (toggle center)
       destroy()
     }
   opts.onFrame(tipsCss, p) is called every rendered frame, tipsCss an
   array of {x,y} CSS-px tendril-tip positions and p a 0..1 reveal
   progress, mirroring the hook the old 2D transition offered home.js for
   page-level "grip" interactivity.

   Falls back to an instant, animation-free theme swap under
   prefers-reduced-motion, when WebGL is unavailable, or on any runtime
   error — the organism is a flourish, never a blocker. */
import * as THREE from './vendor/three/three.module.min.js';
import { mergeVertices } from './vendor/three/addons/utils/BufferGeometryUtils.js';

function prefersReducedMotion() {
  try { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  catch (e) { return false; }
}

/* ---------------------------------------------------------------------
   Tiny deterministic 3D simplex noise (Ashima Arts, public domain) for
   both JS-side control-point wobble and the GLSL surface displacement.
   --------------------------------------------------------------------- */
function makeNoise3D() {
  var p = new Uint8Array(256);
  for (var i = 0; i < 256; i++) p[i] = i;
  var seed = 1337;
  function rnd() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }
  for (var i = 255; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var t = p[i]; p[i] = p[j]; p[j] = t; }
  var perm = new Uint8Array(512);
  for (var i = 0; i < 512; i++) perm[i] = p[i & 255];
  var grad3 = [[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]];
  function dot(g, x, y, z) { return g[0]*x + g[1]*y + g[2]*z; }
  var F3 = 1/3, G3 = 1/6;
  return function noise3D(xin, yin, zin) {
    var n0, n1, n2, n3;
    var s = (xin + yin + zin) * F3;
    var i = Math.floor(xin + s), j = Math.floor(yin + s), k = Math.floor(zin + s);
    var t = (i + j + k) * G3;
    var X0 = i - t, Y0 = j - t, Z0 = k - t;
    var x0 = xin - X0, y0 = yin - Y0, z0 = zin - Z0;
    var i1, j1, k1, i2, j2, k2;
    if (x0 >= y0) {
      if (y0 >= z0) { i1=1;j1=0;k1=0; i2=1;j2=1;k2=0; }
      else if (x0 >= z0) { i1=1;j1=0;k1=0; i2=1;j2=0;k2=1; }
      else { i1=0;j1=0;k1=1; i2=1;j2=0;k2=1; }
    } else {
      if (y0 < z0) { i1=0;j1=0;k1=1; i2=0;j2=1;k2=1; }
      else if (x0 < z0) { i1=0;j1=1;k1=0; i2=0;j2=1;k2=1; }
      else { i1=0;j1=1;k1=0; i2=1;j2=1;k2=0; }
    }
    var x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
    var x2 = x0 - i2 + 2*G3, y2 = y0 - j2 + 2*G3, z2 = z0 - k2 + 2*G3;
    var x3 = x0 - 1 + 3*G3, y3 = y0 - 1 + 3*G3, z3 = z0 - 1 + 3*G3;
    var ii = i & 255, jj = j & 255, kk = k & 255;
    var gi0 = perm[ii + perm[jj + perm[kk]]] % 12;
    var gi1 = perm[ii+i1 + perm[jj+j1 + perm[kk+k1]]] % 12;
    var gi2 = perm[ii+i2 + perm[jj+j2 + perm[kk+k2]]] % 12;
    var gi3 = perm[ii+1 + perm[jj+1 + perm[kk+1]]] % 12;
    var t0 = 0.6 - x0*x0 - y0*y0 - z0*z0;
    n0 = t0 < 0 ? 0 : (t0*=t0, t0*t0*dot(grad3[gi0], x0, y0, z0));
    var t1 = 0.6 - x1*x1 - y1*y1 - z1*z1;
    n1 = t1 < 0 ? 0 : (t1*=t1, t1*t1*dot(grad3[gi1], x1, y1, z1));
    var t2 = 0.6 - x2*x2 - y2*y2 - z2*z2;
    n2 = t2 < 0 ? 0 : (t2*=t2, t2*t2*dot(grad3[gi2], x2, y2, z2));
    var t3 = 0.6 - x3*x3 - y3*y3 - z3*z3;
    n3 = t3 < 0 ? 0 : (t3*=t3, t3*t3*dot(grad3[gi3], x3, y3, z3));
    return 32 * (n0 + n1 + n2 + n3);
  };
}
var noise3D = makeNoise3D();

var NOISE_GLSL = [
  'vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}',
  'vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}',
  'vec4 permute(vec4 x){return mod289(((x*34.0)+1.0)*x);}',
  'vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}',
  'float snoise(vec3 v){',
  '  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);',
  '  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);',
  '  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);',
  '  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;',
  '  i=mod289(i);',
  '  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));',
  '  float n_=0.142857142857; vec3 ns=n_*D.wyz-D.xzx;',
  '  vec4 j=p-49.0*floor(p*ns.z*ns.z);',
  '  vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);',
  '  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);',
  '  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);',
  '  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));',
  '  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;',
  '  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);',
  '  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));',
  '  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;',
  '  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;',
  '  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));',
  '}'
].join('\n');

function makeObsidianMaterial() {
  var mat = new THREE.MeshPhysicalMaterial({
    color: 0x07070a,
    roughness: 0.32,
    metalness: 0.0,
    clearcoat: 1.0,
    clearcoatRoughness: 0.14,
    sheen: 1.0,
    sheenColor: new THREE.Color(0x1a2230),
    sheenRoughness: 0.35,
    envMapIntensity: 0.6
  });
  var uniforms = { uTime: { value: 0 } };
  mat.onBeforeCompile = function (shader) {
    shader.uniforms.uTime = uniforms.uTime;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\n' + NOISE_GLSL)
      .replace('#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\n' +
        '{\n' +
        '  vec3 p = vWorldPosition * 0.02;\n' +
        '  float n1 = snoise(vec3(p.xy, uTime * 0.35));\n' +
        '  float n2 = snoise(vec3(p.yz * 1.7 + 11.0, uTime * 0.5));\n' +
        '  vec3 bump = vec3(n1, n2, n1 * n2) * 0.22;\n' +
        '  normal = normalize(normal + bump);\n' +
        '}\n')
      .replace('#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\n' +
        'roughnessFactor = clamp(roughnessFactor + snoise(vWorldPosition * 0.015 + uTime * 0.2) * 0.22, 0.05, 0.9);\n');
    // Compute world position directly rather than relying on the
    // worldpos_vertex chunk's `worldPosition` var, which three.js only
    // declares when USE_ENVMAP/SHADOWMAP/etc are active — none of which
    // this material necessarily enables.
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPosition;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWorldPosition = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorldPosition;');
  };
  mat.customProgramCacheKey = function () { return 'obsidian-v1'; };
  mat.userData.uniforms = uniforms;
  return mat;
}

var TUBULAR = 26, RADIAL = 6;
var _tmpA = new THREE.Vector3(), _tmpB = new THREE.Vector3(), _tmpUp = new THREE.Vector3(0, 1, 0);

function Tendril(organism, material, opts) {
  this.organism = organism;
  this.material = material;
  this.opts = opts;
  this._dead = false;
  this._buildGeometry();
  this._initPath(opts.origin);
}

Tendril.prototype._buildGeometry = function () {
  var vertCount = (TUBULAR + 1) * (RADIAL + 1);
  var positions = new Float32Array(vertCount * 3);
  var normals = new Float32Array(vertCount * 3);
  var indices = [];
  for (var i = 0; i < TUBULAR; i++) {
    for (var j = 0; j < RADIAL; j++) {
      var a = i * (RADIAL + 1) + j;
      var b = (i + 1) * (RADIAL + 1) + j;
      var c = (i + 1) * (RADIAL + 1) + j + 1;
      var d = i * (RADIAL + 1) + j + 1;
      indices.push(a, b, d, b, c, d);
    }
  }
  var geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.attributes.position.setUsage(THREE.DynamicDrawUsage);
  geo.attributes.normal.setUsage(THREE.DynamicDrawUsage);
  this.geometry = geo;
  this.mesh = new THREE.Mesh(geo, this.material);
  this.mesh.frustumCulled = false;
  this.organism.add(this.mesh);
};

Tendril.prototype._initPath = function (origin) {
  var o = this.opts;
  var segCount = 5;
  var pts = [origin.clone()];
  var cur = origin.clone();
  var dir = new THREE.Vector3(Math.cos(o.angle), o.elevation, Math.sin(o.angle));
  var stepLen = o.length / segCount;
  var seed = Math.random() * 100;
  for (var i = 1; i <= segCount; i++) {
    var wobble = new THREE.Vector3(
      noise3D(seed, i * 0.8, 0) - 0.5,
      noise3D(seed, i * 0.8, 50) - 0.5,
      noise3D(seed, i * 0.8, 100) - 0.5
    ).multiplyScalar(0.7);
    dir.add(wobble).normalize();
    cur = cur.clone().addScaledVector(dir, stepLen);
    pts.push(cur);
  }
  this.curve = new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.25);
  this.baseRadius = o.baseRadius;
  this.tipMin = o.baseRadius * 0.08;
  this.seed = seed;
  this.stagger = o.stagger || 0;
  this.growMs = o.growMs;
  this.holdMs = o.holdMs;
  this.retractMs = o.retractMs;
  this.phase = 'pending';
  this.spawnedChild = false;
  this._liftY = 0;
};

Tendril.prototype.currentGrowthT = function () {
  if (this.phase === 'grow') return Math.min(1, this._localAge / this.growMs);
  if (this.phase === 'hold') return 1;
  if (this.phase === 'retract') return Math.max(0, 1 - (this._localAge - this.growMs - this.holdMs) / this.retractMs);
  return 0;
};

// elapsedMs: time since the whole transition started (shared clock).
Tendril.prototype.update = function (elapsedMs, tSec) {
  var localAge = elapsedMs - this.stagger;
  if (localAge < 0) { this.phase = 'pending'; return; }
  this._localAge = localAge;
  var total = this.growMs + this.holdMs + this.retractMs;
  if (this.phase === 'pending') this.phase = 'grow';
  if (this.phase === 'grow' && localAge >= this.growMs) this.phase = 'hold';
  else if (this.phase === 'hold' && localAge >= this.growMs + this.holdMs) this.phase = 'retract';
  else if (this.phase === 'retract' && localAge >= total) { this._dead = true; return; }

  var raw = (noise3D(this.seed + 900, tSec * 0.3, 0) + 1) / 2;
  this._liftY = Math.pow(raw, 2.4) * this.baseRadius * 3;

  var g = this.currentGrowthT();
  if (!this.spawnedChild && g > 0.4 && this.opts.allowBranch && Math.random() < 0.035) {
    this.spawnedChild = true;
    this.opts.onBranch(this, g);
  }
  this._updateGeometry(g, tSec);
};

Tendril.prototype.pointAtFullT = function (u) {
  return this.curve.getPointAt(Math.max(0, Math.min(1, u)));
};

Tendril.prototype.centerlineAt = function (uLocal, g, t) {
  var uFull = uLocal * g;
  var base = this.curve.getPointAt(uFull);
  var amp = 0.04 * this.baseRadius * 10 * Math.sin(uFull * Math.PI);
  var wob = new THREE.Vector3(
    noise3D(this.seed + uFull * 3, t * 0.6, 0),
    noise3D(this.seed + uFull * 3, t * 0.6, 20),
    noise3D(this.seed + uFull * 3, t * 0.6, 40)
  ).multiplyScalar(amp);
  var p = base.clone().add(wob);
  p.y += (this._liftY || 0) * Math.pow(uLocal, 1.4);
  return p;
};

Tendril.prototype._updateGeometry = function (g, t) {
  var pos = this.geometry.attributes.position.array;
  var nrm = this.geometry.attributes.normal.array;
  var prevNormal = null;

  for (var i = 0; i <= TUBULAR; i++) {
    var uLocal = i / TUBULAR;
    var uFull = uLocal * g;

    var p = this.centerlineAt(uLocal, g, t);
    var uLocalNext = Math.min(1, uLocal + 0.015);
    var pNext = this.centerlineAt(uLocalNext, g, t);
    var tangent = pNext.clone().sub(p);
    if (tangent.lengthSq() < 1e-6) tangent.set(0, 0, 1); else tangent.normalize();

    var ref = prevNormal || (Math.abs(tangent.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : _tmpUp);
    var binormal = _tmpA.crossVectors(tangent, ref).normalize();
    var normalVec = _tmpB.crossVectors(binormal, tangent).normalize();
    prevNormal = normalVec.clone();

    var radius = this.baseRadius * Math.pow(1 - uLocal, 0.55) + this.tipMin;
    radius *= 0.88 + 0.12 * Math.sin(t * 2.2 + uFull * 6 + this.seed);

    for (var j = 0; j <= RADIAL; j++) {
      var ang = (j / RADIAL) * Math.PI * 2;
      var nx = Math.cos(ang) * binormal.x + Math.sin(ang) * normalVec.x;
      var ny = Math.cos(ang) * binormal.y + Math.sin(ang) * normalVec.y;
      var nz = Math.cos(ang) * binormal.z + Math.sin(ang) * normalVec.z;
      var idx = (i * (RADIAL + 1) + j) * 3;
      pos[idx] = p.x + nx * radius;
      pos[idx+1] = p.y + ny * radius;
      pos[idx+2] = p.z + nz * radius;
      nrm[idx] = nx; nrm[idx+1] = ny; nrm[idx+2] = nz;
    }
  }
  this.geometry.attributes.position.needsUpdate = true;
  this.geometry.attributes.normal.needsUpdate = true;
  this.geometry.computeBoundingSphere();
  this._tip = this.centerlineAt(1, g, t);
};

Tendril.prototype.dispose = function () {
  this.organism.remove(this.mesh);
  this.geometry.dispose();
};

/* Organic membrane connecting a branch back to the fixed point on its
   parent where it forked off — lives only as long as that branch does. */
function Membrane(organism, apexPoint, childTendril) {
  this.organism = organism;
  this.apex = apexPoint;
  this.child = childTendril;
  this.N = 8;
  var vertCount = this.N + 2;
  var positions = new Float32Array(vertCount * 3);
  var normals = new Float32Array(vertCount * 3);
  var indices = [];
  for (var i = 1; i <= this.N; i++) indices.push(0, i, i + 1);
  var geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.attributes.position.setUsage(THREE.DynamicDrawUsage);
  this.geometry = geo;
  this.material = new THREE.MeshPhysicalMaterial({
    color: 0x07070a, roughness: 0.45, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.3,
    transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false
  });
  this.mesh = new THREE.Mesh(this.geometry, this.material);
  this.mesh.frustumCulled = false;
  organism.add(this.mesh);
  this.dead = false;
}

var _memP1 = new THREE.Vector3(), _memP2 = new THREE.Vector3(), _memN = new THREE.Vector3();

Membrane.prototype.update = function (t) {
  if (this.dead) return;
  var child = this.child;
  var g = child.currentGrowthT();
  var pos = this.geometry.attributes.position.array;
  var nrm = this.geometry.attributes.normal.array;
  pos[0] = this.apex.x; pos[1] = this.apex.y; pos[2] = this.apex.z;
  for (var i = 0; i <= this.N; i++) {
    var p = child.centerlineAt(i / this.N, g, t);
    var idx = (i + 1) * 3;
    pos[idx] = p.x; pos[idx + 1] = p.y; pos[idx + 2] = p.z;
  }
  _memP1.set(pos[3], pos[4], pos[5]).sub(this.apex);
  _memP2.set(pos[(this.N + 1) * 3], pos[(this.N + 1) * 3 + 1], pos[(this.N + 1) * 3 + 2]).sub(this.apex);
  _memN.crossVectors(_memP1, _memP2).normalize();
  if (!isFinite(_memN.x)) _memN.set(0, 1, 0);
  for (var i = 0; i < pos.length / 3; i++) { nrm[i*3] = _memN.x; nrm[i*3+1] = _memN.y; nrm[i*3+2] = _memN.z; }
  this.geometry.attributes.position.needsUpdate = true;
  this.geometry.attributes.normal.needsUpdate = true;
  this.geometry.computeBoundingSphere();

  var fadeIn = Math.min(1, g * 4);
  var fadeOut = child.phase === 'retract' ? Math.min(1, Math.max(0, g * 2.2)) : 1;
  this.material.opacity = 0.5 * fadeIn * fadeOut;

  if (child._dead) this.kill();
};

Membrane.prototype.kill = function () {
  if (this.dead) return;
  this.dead = true;
  this.organism.remove(this.mesh);
  this.geometry.dispose();
  this.material.dispose();
};

/* =========================================================================
   OrganismTransition — fullscreen one-shot
   ========================================================================= */

function OrganismTransition(opts) {
  opts = opts || {};
  this.onFrame = opts.onFrame || null;
  this._busy = false;
  this._ok = false;

  try {
    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('aria-hidden', 'true');
    this.canvas.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:9999;pointer-events:none;display:none;';
    document.body.appendChild(this.canvas);

    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this._dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this._dpr);

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(0, 0, 0, 0, 1, 4000);
    this.camera.position.z = 1000;

    this.scene.add(new THREE.HemisphereLight(0x8c8c9a, 0x15151a, 0.8));
    this.key = new THREE.PointLight(0xaab8ff, 0, 0, 2);
    this.scene.add(this.key);
    this.rim = new THREE.PointLight(0xffe6c8, 0, 0, 2);
    this.scene.add(this.rim);
    this.catch1 = new THREE.PointLight(0xffffff, 0, 0, 2);
    this.scene.add(this.catch1);
    this.catch2 = new THREE.PointLight(0x88aaff, 0, 0, 2);
    this.scene.add(this.catch2);

    this.material = makeObsidianMaterial();

    this.organism = new THREE.Group();
    this.scene.add(this.organism);

    var bgeo = mergeVertices(new THREE.IcosahedronGeometry(1, 4));
    bgeo.computeVertexNormals();
    this._bodyBasePos = bgeo.attributes.position.array.slice();
    this.bodyMesh = new THREE.Mesh(bgeo, this.material);
    this.organism.add(this.bodyMesh);

    this.tendrils = [];
    this.membranes = [];

    this._resize();
    var self = this;
    this._onResize = function () { self._resize(); };
    window.addEventListener('resize', this._onResize);

    this._ok = !!this.renderer.getContext();
  } catch (e) {
    this._ok = false;
  }
}

OrganismTransition.prototype._resize = function () {
  var w = window.innerWidth, h = window.innerHeight;
  this._vw = w; this._vh = h;
  this.camera.left = -w / 2; this.camera.right = w / 2;
  this.camera.top = h / 2; this.camera.bottom = -h / 2;
  this.camera.updateProjectionMatrix();
  this.renderer.setSize(w, h);
};

OrganismTransition.prototype._cssToWorld = function (x, y) {
  return { x: x - this._vw / 2, y: this._vh / 2 - y };
};

OrganismTransition.prototype._worldToCss = function (wx, wy) {
  return { x: wx + this._vw / 2, y: this._vh / 2 - wy };
};

OrganismTransition.prototype._buildOrganism = function (x, y) {
  var i;
  for (i = 0; i < this.tendrils.length; i++) this.tendrils[i].dispose();
  for (i = 0; i < this.membranes.length; i++) this.membranes[i].kill();
  this.tendrils.length = 0;
  this.membranes.length = 0;

  // Reset the reveal mask back to fully-opaque (fully hiding the
  // soon-to-be-swapped new theme) at the start of every play(), since the
  // previous run left it fully transparent.
  this._ensureMaskCanvas();
  this._maskCtx.globalCompositeOperation = 'source-over';
  this._maskCtx.fillStyle = '#fff';
  this._maskCtx.fillRect(0, 0, this._maskCanvas.width, this._maskCanvas.height);

  var origin = this._cssToWorld(x, y);
  this.organism.position.set(origin.x, origin.y, 0);

  var diag = Math.sqrt(this._vw * this._vw + this._vh * this._vh);
  var bodyRadius = diag * 0.034;
  this.bodyMesh.scale.setScalar(bodyRadius);
  this.bodyRadius = bodyRadius;

  var n = Math.max(10, Math.min(18, Math.round(diag / 110)));
  var self = this;
  var maxFinish = 0;

  function spawnPrimary(i) {
    var angle = (Math.PI * 2 * i) / n + (Math.random() - 0.5) * 0.5;
    var length = diag * (0.55 + Math.random() * 0.65);
    var growMs = 650 + Math.random() * 450;
    var holdMs = 120 + Math.random() * 120;
    var retractMs = 480 + Math.random() * 280;
    var stagger = Math.random() * 220;
    var t = new Tendril(self.organism, self.material, {
      origin: new THREE.Vector3(0, 0, 0),
      angle: angle,
      elevation: (Math.random() - 0.5) * 0.5,
      length: length,
      baseRadius: diag * (0.012 + Math.random() * 0.012),
      growMs: growMs, holdMs: holdMs, retractMs: retractMs, stagger: stagger,
      allowBranch: true,
      onBranch: function (parent, g) { self._spawnBranch(parent, g); }
    });
    self.tendrils.push(t);
    maxFinish = Math.max(maxFinish, stagger + growMs + holdMs + retractMs);
  }
  for (i = 0; i < n; i++) spawnPrimary(i);

  this._revealDoneMs = 0;
  for (i = 0; i < this.tendrils.length; i++) {
    var tt = this.tendrils[i];
    this._revealDoneMs = Math.max(this._revealDoneMs, tt.stagger + tt.growMs + tt.holdMs * 0.4);
  }
  this._revealDoneMs += 90;
  this._totalMs = maxFinish + 260; // small buffer past the last branch's retract
};

OrganismTransition.prototype._spawnBranch = function (parent, gAtSpawn) {
  if (this.tendrils.length > 26) return;
  var spawnU = Math.random() * 0.55 + 0.2;
  var originPt = parent.pointAtFullT(spawnU);
  var angle = Math.atan2(originPt.z, originPt.x) + (Math.random() - 0.5) * 1.2;
  var child = new Tendril(this.organism, this.material, {
    origin: originPt.clone(),
    angle: angle,
    elevation: (Math.random() - 0.5) * 0.6,
    length: parent.opts.length * (0.3 + Math.random() * 0.25),
    baseRadius: parent.baseRadius * 0.5,
    growMs: 420 + Math.random() * 320,
    holdMs: 100 + Math.random() * 120,
    retractMs: 320 + Math.random() * 240,
    stagger: parent.stagger + parent.growMs * gAtSpawn,
    allowBranch: false,
    onBranch: function () {}
  });
  child.isBranch = true;
  this.tendrils.push(child);
  this.membranes.push(new Membrane(this.organism, originPt.clone(), child));
};

OrganismTransition.prototype._updateOrganism = function (elapsedMs) {
  var tSec = elapsedMs / 1000;
  this.material.userData.uniforms.uTime.value = tSec;

  var arr = this.bodyMesh.geometry.attributes.position.array;
  var base = this._bodyBasePos;
  var bodyT = tSec * 1.4;
  for (var k = 0; k < arr.length; k += 3) {
    var bx = base[k], by = base[k+1], bz = base[k+2];
    var n = noise3D(bx * 1.6 + bodyT * 0.25, by * 1.6 + bodyT * 0.2, bz * 1.6);
    var disp = 1 + n * 0.14;
    arr[k] = bx * disp; arr[k+1] = by * disp; arr[k+2] = bz * disp;
  }
  this.bodyMesh.geometry.attributes.position.needsUpdate = true;
  this.bodyMesh.geometry.computeVertexNormals();

  for (var i = this.tendrils.length - 1; i >= 0; i--) {
    var t = this.tendrils[i];
    t.update(elapsedMs, tSec);
    if (t._dead) { t.dispose(); this.tendrils.splice(i, 1); }
  }
  for (var m = this.membranes.length - 1; m >= 0; m--) {
    this.membranes[m].update(tSec);
    if (this.membranes[m].dead) this.membranes.splice(m, 1);
  }

  var diag = Math.sqrt(this._vw * this._vw + this._vh * this._vh);
  this.key.position.set(this.organism.position.x + diag * 0.18, this.organism.position.y + diag * 0.12, diag * 0.25);
  this.key.intensity = 2.4; this.key.distance = diag * 0.9;
  this.rim.position.set(this.organism.position.x - diag * 0.2, this.organism.position.y + diag * 0.08, diag * 0.18);
  this.rim.intensity = 1.6; this.rim.distance = diag * 0.9;
  this.catch1.position.set(
    this.organism.position.x + Math.sin(tSec * 1.1) * diag * 0.12,
    this.organism.position.y + diag * 0.06 + Math.sin(tSec * 0.7) * diag * 0.05,
    diag * 0.15
  );
  this.catch1.intensity = 1.2; this.catch1.distance = diag * 0.5;
  this.catch2.position.set(
    this.organism.position.x + Math.cos(tSec * 0.9) * diag * 0.1,
    this.organism.position.y - diag * 0.04,
    diag * 0.15
  );
  this.catch2.intensity = 1.0; this.catch2.distance = diag * 0.5;
};

OrganismTransition.prototype._collectTips = function () {
  var out = [];
  for (var i = 0; i < this.tendrils.length; i++) {
    var t = this.tendrils[i];
    if (!t._tip || t.phase === 'retract') continue;
    var world = t._tip.clone().add(this.organism.position);
    out.push(this._worldToCss(world.x, world.y));
  }
  return out;
};

// The mask is a one-way ratchet: once a region has been eaten through by
// the organism it stays revealed, even after that part of the organism
// has since moved on (grown elsewhere, or started retracting) — matching
// "crawls across, converting as it goes" rather than a flickering patch
// that re-covers itself the instant the silhouette passing over it moves.
OrganismTransition.prototype._ensureMaskCanvas = function () {
  if (this._maskCanvas) return;
  this._maskCanvas = document.createElement('canvas');
  this._maskCanvas.width = 220;
  this._maskCanvas.height = Math.max(1, Math.round(220 * this._vh / this._vw));
  this._maskCtx = this._maskCanvas.getContext('2d');
  this._maskCtx.fillStyle = '#fff';
  this._maskCtx.fillRect(0, 0, this._maskCanvas.width, this._maskCanvas.height);
};

OrganismTransition.prototype._injectVtStyle = function (totalMs) {
  var style = document.getElementById('symbiote-vt-style');
  if (!style) {
    style = document.createElement('style');
    style.id = 'symbiote-vt-style';
    document.head.appendChild(style);
  }
  this._vtStyle = style;
  style.textContent =
    '::view-transition-group(root){animation-duration:' + (totalMs / 1000).toFixed(2) + 's;}' +
    '::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal;}' +
    '::view-transition-new(root){z-index:1;}' +
    '::view-transition-old(root){z-index:2;}';
};

OrganismTransition.prototype._updateMask = function (open) {
  this._ensureMaskCanvas();
  var ctx = this._maskCtx, mc = this._maskCanvas;
  if (open) {
    // Punch today's organism silhouette into the accumulated mask —
    // additive only, never re-filled, so already-opened holes persist.
    ctx.globalCompositeOperation = 'destination-out';
    ctx.drawImage(this.canvas, 0, 0, mc.width, mc.height);
    ctx.globalCompositeOperation = 'source-over';
  } else {
    // Reveal window is over: drop whatever sliver of old theme remains.
    ctx.clearRect(0, 0, mc.width, mc.height);
  }
  var url = mc.toDataURL('image/png');
  if (this._vtStyle) {
    this._vtStyle.textContent =
      '::view-transition-group(root){animation-duration:' + (this._vtDurationS).toFixed(2) + 's;}' +
      '::view-transition-old(root),::view-transition-new(root){animation:none;mix-blend-mode:normal;}' +
      '::view-transition-new(root){z-index:1;}' +
      '::view-transition-old(root){z-index:2;mask-image:url(' + JSON.stringify(url) + ');mask-size:100% 100%;mask-repeat:no-repeat;-webkit-mask-image:url(' + JSON.stringify(url) + ');-webkit-mask-size:100% 100%;-webkit-mask-repeat:no-repeat;}';
  }
};

OrganismTransition.prototype._cleanupVt = function () {
  if (this._vtStyle && this._vtStyle.parentNode) this._vtStyle.parentNode.removeChild(this._vtStyle);
  this._vtStyle = null;
};

OrganismTransition.prototype.play = function (x, y, applyThemeFn) {
  var self = this;
  return new Promise(function (resolve) {
    if (self._busy) { try { applyThemeFn(); } catch (e) {} resolve(); return; }

    if (!self._ok || prefersReducedMotion()) {
      try { applyThemeFn(); } catch (e) {}
      resolve();
      return;
    }

    self._busy = true;
    try { self._resize(); self._buildOrganism(x, y); }
    catch (e) { self._busy = false; try { applyThemeFn(); } catch (e2) {} resolve(); return; }

    var useVT = typeof document.startViewTransition === 'function';
    var totalMs = self._totalMs;
    var revealDoneMs = self._revealDoneMs;
    self._vtDurationS = totalMs / 1000;

    function runLoop() {
      self.canvas.style.display = 'block';
      var start = null;
      var maskClosed = false;
      function frame(ts) {
        if (start === null) start = ts;
        var elapsed = ts - start;
        try {
          self._updateOrganism(elapsed);
          self.renderer.render(self.scene, self.camera);
          if (useVT) {
            if (elapsed <= revealDoneMs) {
              self._updateMask(true);
            } else if (!maskClosed) {
              self._updateMask(false);
              maskClosed = true;
            }
          }
          if (self.onFrame) {
            self.onFrame(self._collectTips(), Math.max(0, Math.min(1, elapsed / revealDoneMs)));
          }
        } catch (e) {}
        if (elapsed < totalMs) {
          self._raf = requestAnimationFrame(frame);
        } else {
          self.canvas.style.display = 'none';
          self._cleanupVt();
          if (self.onFrame) { try { self.onFrame([], 1); } catch (e) {} }
          self._busy = false;
          resolve();
        }
      }
      self._raf = requestAnimationFrame(frame);
    }

    if (useVT) {
      try { self._injectVtStyle(totalMs); } catch (e) {}
      var vt;
      try { vt = document.startViewTransition(function () { applyThemeFn(); }); }
      catch (e) { self._cleanupVt(); runLoop(); return; }
      vt.ready.then(runLoop, runLoop);
    } else {
      try { applyThemeFn(); } catch (e) {}
      runLoop();
    }
  });
};

OrganismTransition.prototype.destroy = function () {
  if (this._raf) cancelAnimationFrame(this._raf);
  window.removeEventListener('resize', this._onResize);
  this._cleanupVt();
  if (this.canvas && this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
  this.renderer.dispose();
};

window.SymbioteOrganism = {
  createTransition: function (opts) { return new OrganismTransition(opts); }
};
