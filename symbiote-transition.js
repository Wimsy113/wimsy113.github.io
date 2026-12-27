/* ==========================================================================
   SymbioteTransition — a reusable, isolated WebGL theme-transition component.

   Two independent pieces, sharing one small WebGL metaball renderer core:

   - SymbioteOrb: a tiny canvas that renders a pulsating black liquid blob.
     Meant to be mounted inside a toggle button as its visual. Idle motion,
     reacts to hover/pointer position. Has its own render loop.

   - SymbioteTransition: a fullscreen canvas overlay. `.play(x, y)` grows an
     organic, branching black liquid mass out from (x, y), calls back at the
     moment the screen is covered (so the caller can swap theme state), then
     retracts the same tendrils back into that point. Falls back to an
     instant, animation-free swap under prefers-reduced-motion or when WebGL
     is unavailable.

   No images/textures/video are used or generated — everything is procedural
   (metaball field + simplex-noise domain warp + an analytic fake-normal
   specular highlight).

   Public API:
     window.Symbiote.createOrb(canvas, opts)       -> { destroy() }
     window.Symbiote.createTransition(opts)        -> { play(x, y), destroy() }
   ========================================================================== */
(function (global) {
  'use strict';

  var MAX_BALLS = 4;   // core mass balls (guarantee full coverage late in the grow phase)
  var MAX_SEG = 32;    // tapered capsule segments (the visible whip-like tendrils)

  /* ---------- Shaders (shared by both the orb and the transition) ---------- */

  var VERT_SRC = [
    'attribute vec2 a_pos;',
    'void main() {',
    '  gl_Position = vec4(a_pos, 0.0, 1.0);',
    '}'
  ].join('\n');

  // Ashima Arts simplex noise (3D), public-domain-style, ubiquitous in WebGL shaders.
  var NOISE_SRC = [
    'vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }',
    'vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }',
    'vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }',
    'vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }',
    'float snoise(vec3 v) {',
    '  const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);',
    '  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);',
    '  vec3 i  = floor(v + dot(v, C.yyy));',
    '  vec3 x0 = v - i + dot(i, C.xxx);',
    '  vec3 g = step(x0.yzx, x0.xyz);',
    '  vec3 l = 1.0 - g;',
    '  vec3 i1 = min(g.xyz, l.zxy);',
    '  vec3 i2 = max(g.xyz, l.zxy);',
    '  vec3 x1 = x0 - i1 + C.xxx;',
    '  vec3 x2 = x0 - i2 + C.yyy;',
    '  vec3 x3 = x0 - D.yyy;',
    '  i = mod289(i);',
    '  vec4 p = permute(permute(permute(',
    '            i.z + vec4(0.0, i1.z, i2.z, 1.0))',
    '          + i.y + vec4(0.0, i1.y, i2.y, 1.0))',
    '          + i.x + vec4(0.0, i1.x, i2.x, 1.0));',
    '  float n_ = 0.142857142857;',
    '  vec3 ns = n_ * D.wyz - D.xzx;',
    '  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);',
    '  vec4 x_ = floor(j * ns.z);',
    '  vec4 y_ = floor(j - 7.0 * x_);',
    '  vec4 x = x_ * ns.x + ns.yyyy;',
    '  vec4 y = y_ * ns.x + ns.yyyy;',
    '  vec4 h = 1.0 - abs(x) - abs(y);',
    '  vec4 b0 = vec4(x.xy, y.xy);',
    '  vec4 b1 = vec4(x.zw, y.zw);',
    '  vec4 s0 = floor(b0) * 2.0 + 1.0;',
    '  vec4 s1 = floor(b1) * 2.0 + 1.0;',
    '  vec4 sh = -step(h, vec4(0.0));',
    '  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;',
    '  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;',
    '  vec3 p0 = vec3(a0.xy, h.x);',
    '  vec3 p1 = vec3(a0.zw, h.y);',
    '  vec3 p2 = vec3(a1.xy, h.z);',
    '  vec3 p3 = vec3(a1.zw, h.w);',
    '  vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));',
    '  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;',
    '  vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);',
    '  m = m * m;',
    '  return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));',
    '}'
  ].join('\n');

  function fragSrc() {
    return [
      'precision highp float;',
      '#define MAX_BALLS ' + MAX_BALLS,
      '#define MAX_SEG ' + MAX_SEG,
      'uniform int u_count;',
      'uniform vec2 u_centers[MAX_BALLS];',
      'uniform float u_radii[MAX_BALLS];',
      'uniform int u_segCount;',
      'uniform vec2 u_segA[MAX_SEG];',
      'uniform vec2 u_segB[MAX_SEG];',
      'uniform float u_segRA[MAX_SEG];',
      'uniform float u_segRB[MAX_SEG];',
      'uniform float u_time;',
      'uniform float u_edgeLo;',
      'uniform float u_edgeHi;',
      'uniform float u_warpAmp;',
      'uniform float u_warpScale;',
      NOISE_SRC,
      'void main() {',
      '  vec2 p = gl_FragCoord.xy;',
      '  float field = 0.0;',
      '  vec2 grad = vec2(0.0);',
      '  for (int i = 0; i < MAX_BALLS; i++) {',
      '    if (i >= u_count) break;',
      '    vec2 d = p - u_centers[i];',
      '    float d2 = dot(d, d) + 4.0;',
      '    float r2 = u_radii[i] * u_radii[i];',
      '    field += r2 / d2;',
      '    grad += (-2.0 * r2 / (d2 * d2)) * d;',
      '  }',
      '  for (int s = 0; s < MAX_SEG; s++) {',
      '    if (s >= u_segCount) break;',
      '    vec2 ab = u_segB[s] - u_segA[s];',
      '    float abLen2 = dot(ab, ab) + 0.0001;',
      '    float t = clamp(dot(p - u_segA[s], ab) / abLen2, 0.0, 1.0);',
      '    vec2 closest = u_segA[s] + ab * t;',
      '    float r = mix(u_segRA[s], u_segRB[s], t);',
      '    vec2 d = p - closest;',
      '    float d2 = dot(d, d) + 4.0;',
      '    float r2 = r * r;',
      '    field += r2 / d2;',
      '    grad += (-2.0 * r2 / (d2 * d2)) * d;',
      '  }',
      '  float n = snoise(vec3(p * u_warpScale, u_time * 0.65));',
      '  float warped = field + n * u_warpAmp;',
      '  if (warped < u_edgeLo - 0.08) discard;',
      '  float edge = smoothstep(u_edgeLo, u_edgeHi, warped);',
      '  if (edge < 0.012) discard;',
      '  vec3 normal = normalize(vec3(grad, 34.0));',
      '  vec3 lightDir = normalize(vec3(-0.42, 0.62, 0.66));',
      '  vec3 fillDir = normalize(vec3(0.55, -0.35, 0.5));',
      '  float diff = max(dot(normal, lightDir), 0.0);',
      '  float diffFill = max(dot(normal, fillDir), 0.0);',
      '  float spec = pow(diff, 22.0);',
      '  float spec2 = pow(diff, 5.0);',
      '  vec3 base = vec3(0.016, 0.017, 0.021);',
      '  vec3 color = base;',
      '  color += vec3(0.05, 0.055, 0.075) * diffFill * 0.6;',
      '  color += vec3(0.78, 0.84, 1.0) * spec * 1.05 + vec3(0.1, 0.11, 0.15) * spec2 * 0.6;',
      '  float rim = pow(1.0 - clamp(normal.z, 0.0, 1.0), 2.1);',
      '  color += vec3(0.32, 0.35, 0.42) * rim;',
      '  gl_FragColor = vec4(color, edge);',
      '}'
    ].join('\n');
  }

  /* ---------- Shared tiny WebGL core ---------- */

  function compile(gl, type, src) {
    var sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      var log = gl.getShaderInfoLog(sh);
      gl.deleteShader(sh);
      throw new Error('Symbiote shader compile failed: ' + log);
    }
    return sh;
  }

  function makeRenderer(canvas) {
    var gl = canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false })
      || canvas.getContext('experimental-webgl', { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false });
    if (!gl) return null;

    var program;
    try {
      var vs = compile(gl, gl.VERTEX_SHADER, VERT_SRC);
      var fs = compile(gl, gl.FRAGMENT_SHADER, fragSrc());
      program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error('Symbiote program link failed: ' + gl.getProgramInfoLog(program));
      }
    } catch (err) {
      if (global.console) console.error('[symbiote]', err);
      return null;
    }

    gl.useProgram(program);
    var quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    var aPos = gl.getAttribLocation(program, 'a_pos');
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    var u = {
      count: gl.getUniformLocation(program, 'u_count'),
      centers: gl.getUniformLocation(program, 'u_centers'),
      radii: gl.getUniformLocation(program, 'u_radii'),
      segCount: gl.getUniformLocation(program, 'u_segCount'),
      segA: gl.getUniformLocation(program, 'u_segA'),
      segB: gl.getUniformLocation(program, 'u_segB'),
      segRA: gl.getUniformLocation(program, 'u_segRA'),
      segRB: gl.getUniformLocation(program, 'u_segRB'),
      time: gl.getUniformLocation(program, 'u_time'),
      edgeLo: gl.getUniformLocation(program, 'u_edgeLo'),
      edgeHi: gl.getUniformLocation(program, 'u_edgeHi'),
      warpAmp: gl.getUniformLocation(program, 'u_warpAmp'),
      warpScale: gl.getUniformLocation(program, 'u_warpScale')
    };

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    return {
      gl: gl,
      resize: function (w, h) {
        canvas.width = Math.max(1, Math.round(w));
        canvas.height = Math.max(1, Math.round(h));
        gl.viewport(0, 0, canvas.width, canvas.height);
      },
      draw: function (balls, segments, t, opts) {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
        var n = Math.min(balls.length, MAX_BALLS);
        var centers = new Float32Array(MAX_BALLS * 2);
        var radii = new Float32Array(MAX_BALLS);
        for (var i = 0; i < n; i++) {
          centers[i * 2] = balls[i][0];
          centers[i * 2 + 1] = balls[i][1];
          radii[i] = balls[i][2];
        }
        gl.uniform1i(u.count, n);
        gl.uniform2fv(u.centers, centers);
        gl.uniform1fv(u.radii, radii);

        segments = segments || [];
        var sn = Math.min(segments.length, MAX_SEG);
        var segA = new Float32Array(MAX_SEG * 2);
        var segB = new Float32Array(MAX_SEG * 2);
        var segRA = new Float32Array(MAX_SEG);
        var segRB = new Float32Array(MAX_SEG);
        for (var s = 0; s < sn; s++) {
          segA[s * 2] = segments[s][0]; segA[s * 2 + 1] = segments[s][1];
          segB[s * 2] = segments[s][2]; segB[s * 2 + 1] = segments[s][3];
          segRA[s] = segments[s][4]; segRB[s] = segments[s][5];
        }
        gl.uniform1i(u.segCount, sn);
        gl.uniform2fv(u.segA, segA);
        gl.uniform2fv(u.segB, segB);
        gl.uniform1fv(u.segRA, segRA);
        gl.uniform1fv(u.segRB, segRB);

        gl.uniform1f(u.time, t);
        gl.uniform1f(u.edgeLo, (opts && opts.edgeLo) || 0.55);
        gl.uniform1f(u.edgeHi, (opts && opts.edgeHi) || 0.98);
        gl.uniform1f(u.warpAmp, (opts && opts.warpAmp) || 0.28);
        gl.uniform1f(u.warpScale, (opts && opts.warpScale) || 0.012);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
      clear: function () {
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT);
      },
      loseContext: function () {
        var ext = gl.getExtension('WEBGL_lose_context');
        if (ext) ext.loseContext();
      }
    };
  }

  function prefersReducedMotion() {
    try { return global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches; }
    catch (e) { return false; }
  }

  function rand(min, max) { return min + Math.random() * (max - min); }
  function easeInOutCubic(x) { return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
  function easeInOutSine(x) { return -(Math.cos(Math.PI * x) - 1) / 2; }

  /* ========================================================================
     SymbioteTransition — fullscreen one-shot
     ======================================================================== */

  function SymbioteTransition(opts) {
    opts = opts || {};
    this.growMs = opts.growMs || 1150;
    this.holdMs = opts.holdMs || 110;
    this.retractMs = opts.retractMs || 780;
    this.swapAt = opts.swapAt || 0.94; // fraction of growMs at which onSwap fires — must be
    // close to full coverage, or the still-uncovered screen area flips theme
    // color instantly the moment it fires, which reads as a flash/strobe.
    this.onSwap = opts.onSwap || function () {};
    this.onDone = opts.onDone || function () {};
    // Called every rendered frame with (scene, p) so the host page can react
    // to the substance touching real DOM elements — not required, but this is
    // how the transition stays "isolated" while still letting callers hook in
    // page-level interactivity. scene.segs/scene.balls are in the same device-
    // pixel, Y-flipped space as gl_FragCoord; convert with cssX = x/this._dpr,
    // cssY = this.cssH - y/this._dpr.
    this.onFrame = opts.onFrame || null;
    this._targetEls = [];

    this.canvas = document.createElement('canvas');
    this.canvas.setAttribute('aria-hidden', 'true');
    var s = this.canvas.style;
    s.position = 'fixed'; s.inset = '0'; s.width = '100%'; s.height = '100%';
    s.zIndex = '9999'; s.pointerEvents = 'none'; s.display = 'block';
    document.body.appendChild(this.canvas);

    this.renderer = makeRenderer(this.canvas);
    this._playing = false;
    this._raf = null;
    this._dpr = Math.min(global.devicePixelRatio || 1, 2);

    var self = this;
    this._onResize = function () { self._fitCanvas(); };
    global.addEventListener('resize', this._onResize);
    this._fitCanvas();
  }

  SymbioteTransition.prototype._fitCanvas = function () {
    if (!this.renderer) return;
    var w = global.innerWidth, h = global.innerHeight;
    this.cssW = w; this.cssH = h;
    this.renderer.resize(w * this._dpr, h * this._dpr);
  };

  // Elements the tendrils should reach for and visibly grip, instead of only
  // ever radiating at random angles. Re-evaluated fresh on every play() call
  // (via getBoundingClientRect), so callers can just hand over a live list.
  SymbioteTransition.prototype.setTargets = function (els) {
    this._targetEls = els || [];
  };

  // Converts a device-pixel, Y-flipped point from onFrame's scene data back
  // to ordinary CSS-pixel page coordinates, for hit-testing DOM elements.
  SymbioteTransition.prototype.toCss = function (x, y) {
    return [x / this._dpr, this.cssH - y / this._dpr];
  };

  SymbioteTransition.prototype._buildBalls = function (ox, oy, targets) {
    var dpr = this._dpr;
    var W = this.cssW * dpr, H = this.cssH * dpr;
    var cx = W / 2, cy = H / 2;
    var diag = Math.sqrt(W * W + H * H);
    var baseAngle = Math.atan2(cy - oy, cx - ox);
    var O = [ox, oy];

    // Core mass: a couple of big, slow-travelling balls anchored near the
    // origin whose RADIUS (not distance travelled) grows large enough to
    // guarantee full-screen coverage late in the grow phase. This is what
    // actually seals the screen; the tendrils below — thin, tapered,
    // whip-like capsule shapes, not round metaball chains — are the visible
    // reaching/branching claws that race ahead of it.
    var coreCount = 2;
    var cores = [];
    for (var k = 0; k < coreCount; k++) {
      cores.push({
        angle: baseAngle + rand(-0.5, 0.5),
        creep: diag * rand(0.02, 0.05),
        r0: dpr * rand(6, 10),
        r1: diag * rand(0.98, 1.1)
      });
    }
    function corePos(ball, p) {
      var cp = Math.max(0, Math.min(1, p));
      var lp = easeInOutCubic(cp);
      var rp = cp * cp * cp * cp; // heavily back-loaded: mass builds slowly, surges only right at the end
      var traveled = ball.creep * lp;
      var dx = Math.cos(ball.angle), dy = Math.sin(ball.angle);
      var x = ox + dx * traveled, y = oy + dy * traveled;
      var radius = ball.r0 + (ball.r1 - ball.r0) * rp;
      return [x, y, radius];
    }

    // Each primary tendril is a 2-segment tapered whip: origin -> elbow
    // (bend partway) -> tip (near-zero radius, a sharp point). Growth lerps
    // the elbow/tip points outward from the origin, so the whole shape
    // extends like a claw rather than a dot travelling and inflating.
    var primaryCount = 8;
    var primaries = [];
    targets = targets || [];
    var seekCount = Math.min(targets.length, 4);
    // A subset of tendrils aim directly at real on-screen elements (a heading,
    // a button, an image) instead of a random angle, so the substance visibly
    // reaches for and grips the page rather than just sweeping over it.
    for (var s0 = 0; s0 < seekCount; s0++) {
      var tgt = targets[s0];
      var tdx = tgt[0] - O[0], tdy = tgt[1] - O[1];
      var tdist = Math.sqrt(tdx * tdx + tdy * tdy) || 1;
      var sAngle = Math.atan2(tdy, tdx) + rand(-0.1, 0.1);
      var sBend = (Math.random() < 0.5 ? -1 : 1) * rand(0.06, 0.18); // more direct, less wandering
      var sElbowFrac = rand(0.42, 0.58);
      var sLength = tdist * rand(0.94, 1.08);
      var sBaseR = diag * rand(0.013, 0.022); // thicker/more committed than a random tendril
      var sE = [O[0] + Math.cos(sAngle) * sLength * sElbowFrac, O[1] + Math.sin(sAngle) * sLength * sElbowFrac];
      var sAngle2 = sAngle + sBend;
      var sT = [sE[0] + Math.cos(sAngle2) * sLength * (1 - sElbowFrac), sE[1] + Math.sin(sAngle2) * sLength * (1 - sElbowFrac)];
      primaries.push({
        O: O, E: sE, T: sT,
        rA: sBaseR, rM: sBaseR * rand(0.48, 0.62), rB: diag * rand(0.004, 0.007),
        speedMul: rand(0.85, 1.05),
        seeking: true
      });
    }
    for (var i = seekCount; i < primaryCount; i++) {
      var angle = baseAngle + rand(-2.7, 2.7); // wide, irregular starburst
      var bend = (Math.random() < 0.5 ? -1 : 1) * rand(0.15, 0.55);
      var elbowFrac = rand(0.35, 0.58);
      var length = diag * rand(0.3, 0.62);
      var baseR = diag * rand(0.01, 0.019);
      var E = [O[0] + Math.cos(angle) * length * elbowFrac, O[1] + Math.sin(angle) * length * elbowFrac];
      var angle2 = angle + bend;
      var T = [E[0] + Math.cos(angle2) * length * (1 - elbowFrac), E[1] + Math.sin(angle2) * length * (1 - elbowFrac)];
      primaries.push({
        O: O, E: E, T: T,
        rA: baseR, rM: baseR * rand(0.4, 0.62), rB: diag * rand(0.003, 0.006),
        speedMul: rand(0.8, 1.3),
      });
    }

    // A few thinner tendrils fork off an existing one partway along its
    // length, appearing only once the parent has grown past that point —
    // the "split" behavior, echoing the reference's branching claws.
    // Grip flourish: fan a couple of thin claw-tips off each seeking tendril
    // right near its end, so a targeted element reads as gripped, not just
    // touched by a single line.
    var gripBranchCount = Math.min(seekCount, 2) * 2;
    var branchCount = 4 + gripBranchCount;
    var branches = [];
    for (var b = 0; b < branchCount; b++) {
      var isGrip = b < gripBranchCount;
      var parent = isGrip ? primaries[b % seekCount] : primaries[Math.floor(rand(0, primaryCount))];
      var forkFrac = isGrip ? rand(0.8, 0.96) : rand(0.3, 0.88);
      var onFirstSeg = forkFrac <= 0.5;
      var segT = onFirstSeg ? forkFrac / 0.5 : (forkFrac - 0.5) / 0.5;
      var segFrom = onFirstSeg ? parent.O : parent.E;
      var segTo = onFirstSeg ? parent.E : parent.T;
      var origin = [segFrom[0] + (segTo[0] - segFrom[0]) * segT, segFrom[1] + (segTo[1] - segFrom[1]) * segT];
      var localRadius = (onFirstSeg ? mixN(parent.rA, parent.rM, segT) : mixN(parent.rM, parent.rB, segT));
      var tangentAngle = Math.atan2(segTo[1] - segFrom[1], segTo[0] - segFrom[0]);
      var bAngle = tangentAngle + (Math.random() < 0.5 ? -1 : 1) * rand(0.45, 1.25);
      var bLength = diag * rand(0.1, 0.26);
      var bElbowFrac = rand(0.4, 0.6);
      var bBend = (Math.random() < 0.5 ? -1 : 1) * rand(0.2, 0.6);
      var bE = [origin[0] + Math.cos(bAngle) * bLength * bElbowFrac, origin[1] + Math.sin(bAngle) * bLength * bElbowFrac];
      var bAngle2 = bAngle + bBend;
      var bT = [bE[0] + Math.cos(bAngle2) * bLength * (1 - bElbowFrac), bE[1] + Math.sin(bAngle2) * bLength * (1 - bElbowFrac)];
      branches.push({
        O: origin, E: bE, T: bT,
        rA: Math.min(localRadius, diag * 0.012), rM: localRadius * 0.5, rB: diag * rand(0.0025, 0.005),
        spawnDelay: forkFrac * rand(0.55, 0.8),
        speedMul: rand(0.9, 1.3),
      });
    }

    function whipSegments(shape, grow) {
      var g = Math.max(0, Math.min(1, grow));
      var e = [shape.O[0] + (shape.E[0] - shape.O[0]) * g, shape.O[1] + (shape.E[1] - shape.O[1]) * g];
      var t = [shape.O[0] + (shape.T[0] - shape.O[0]) * g, shape.O[1] + (shape.T[1] - shape.O[1]) * g];
      var rg = Math.sqrt(g); // radius fills in a little faster than reach
      var rA = shape.rA * rg, rM = shape.rM * rg, rB = shape.rB * rg;
      return [
        [shape.O[0], shape.O[1], e[0], e[1], rA, rM],
        [e[0], e[1], t[0], t[1], rM, rB]
      ];
    }

    this._ballDefs = { cores: cores, primaries: primaries, branches: branches };
    this._corePos = corePos;
    this._primarySegs = function (shape, p) {
      var grow = easeInOutCubic(Math.min(1, p * shape.speedMul));
      return whipSegments(shape, grow);
    };
    this._branchSegs = function (shape, p) {
      var lp = Math.max(0, Math.min(1, (p - shape.spawnDelay) / (1 - shape.spawnDelay)));
      if (lp <= 0) return null;
      var grow = easeInOutCubic(Math.min(1, lp * shape.speedMul));
      return whipSegments(shape, grow);
    };
  };

  function mixN(a, b, t) { return a + (b - a) * t; }
  function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }

  SymbioteTransition.prototype._ballsAt = function (p) {
    var defs = this._ballDefs;
    var balls = [];
    for (var k = 0; k < defs.cores.length; k++) balls.push(this._corePos(defs.cores[k], p));
    var segs = [];
    for (var i = 0; i < defs.primaries.length; i++) {
      var ps = this._primarySegs(defs.primaries[i], p);
      segs.push(ps[0], ps[1]);
    }
    for (var b = 0; b < defs.branches.length; b++) {
      var bs = this._branchSegs(defs.branches[b], p);
      if (bs) segs.push(bs[0], bs[1]);
    }
    return { balls: balls, segs: segs };
  };

  SymbioteTransition.prototype.play = function (x, y) {
    var self = this;
    if (this._playing) return this._inFlight || Promise.resolve();
    if (prefersReducedMotion() || !this.renderer) {
      this.onSwap();
      this.onDone();
      return Promise.resolve();
    }

    this._playing = true;
    this._fitCanvas();
    var ox = x * this._dpr, oy = (this.cssH - y) * this._dpr; // flip Y: gl_FragCoord origin is bottom-left

    var targets = [];
    for (var ti = 0; ti < this._targetEls.length; ti++) {
      var el = this._targetEls[ti];
      if (!el || !el.getBoundingClientRect) continue;
      var r = el.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) continue;
      if (r.bottom < -100 || r.top > this.cssH + 100) continue; // skip far off-screen targets
      var tcx = r.left + r.width / 2, tcy = r.top + r.height / 2;
      targets.push([tcx * this._dpr, (this.cssH - tcy) * this._dpr]);
    }
    this._buildBalls(ox, oy, targets);

    var total = this.growMs + this.holdMs + this.retractMs;
    var swapTime = this.growMs * this.swapAt;
    var swapped = false;
    var start = null;

    this._inFlight = new Promise(function (resolve) {
      function frame(ts) {
        if (start === null) start = ts;
        var elapsed = ts - start;
        var p, t = elapsed / 1000;

        if (elapsed < self.growMs) {
          p = elapsed / self.growMs;
        } else if (elapsed < self.growMs + self.holdMs) {
          p = 1;
        } else if (elapsed < total) {
          var rp = (elapsed - self.growMs - self.holdMs) / self.retractMs;
          p = 1 - easeInOutSine(rp);
        } else {
          p = 0;
        }

        if (!swapped && elapsed >= swapTime) { swapped = true; self.onSwap(); }

        var scene = self._ballsAt(Math.max(0, Math.min(1, p)));
        self.renderer.draw(scene.balls, scene.segs, t, { edgeLo: 0.72, edgeHi: 0.9, warpAmp: 0.1, warpScale: 0.018 });
        if (self.onFrame) self.onFrame(scene, Math.max(0, Math.min(1, p)));

        if (elapsed < total) {
          self._raf = global.requestAnimationFrame(frame);
        } else {
          self.renderer.clear();
          self._playing = false;
          self._raf = null;
          self.onDone();
          resolve();
        }
      }
      self._raf = global.requestAnimationFrame(frame);
    });
    return this._inFlight;
  };

  SymbioteTransition.prototype.destroy = function () {
    if (this._raf) global.cancelAnimationFrame(this._raf);
    global.removeEventListener('resize', this._onResize);
    if (this.renderer) this.renderer.loseContext();
    if (this.canvas.parentNode) this.canvas.parentNode.removeChild(this.canvas);
    this.renderer = null;
  };

  /* ========================================================================
     SymbioteOrb — small idle toggle visual
     ======================================================================== */

  function SymbioteOrb(canvas, opts) {
    opts = opts || {};
    this.canvas = canvas;
    this.renderer = makeRenderer(canvas);
    this._dpr = Math.min(global.devicePixelRatio || 1, 2);
    this._excite = 0; // 0 idle .. 1 hovered
    this._seed = rand(0, 1000);
    this._pointer = null; // {x,y} in device px relative to canvas, while hovered
    this._reduced = prefersReducedMotion();
    this._raf = null;

    var cssSize = opts.size || canvas.clientWidth || 28;
    this.cssSize = cssSize;
    if (this.renderer) this.renderer.resize(cssSize * this._dpr, cssSize * this._dpr);

    var self = this;
    this._onEnter = function () { self._hovered = true; };
    this._onLeave = function () { self._hovered = false; self._pointer = null; };
    this._onMove = function (e) {
      if (!self._hovered) return;
      var rect = canvas.getBoundingClientRect();
      self._pointer = [
        (e.clientX - rect.left) * self._dpr,
        (rect.height - (e.clientY - rect.top)) * self._dpr
      ];
    };
    var host = canvas.closest ? (canvas.closest('button') || canvas.parentNode) : canvas.parentNode;
    this._host = host;
    host.addEventListener('pointerenter', this._onEnter);
    host.addEventListener('pointerleave', this._onLeave);
    host.addEventListener('pointermove', this._onMove);

    if (!this.renderer) {
      canvas.style.display = 'none';
      return;
    }

    if (this._reduced) {
      this._drawStatic();
    } else {
      this._loop();
    }
  }

  SymbioteOrb.prototype._drawStatic = function () {
    var dpr = this._dpr, size = this.cssSize * dpr;
    var balls = [
      [size * 0.5, size * 0.5, size * 0.3]
    ];
    this.renderer.draw(balls, null, 0, { edgeLo: 0.5, edgeHi: 0.95, warpAmp: 0.08, warpScale: 0.06 });
  };

  SymbioteOrb.prototype._loop = function () {
    var self = this;
    var t0 = performance.now();
    function frame(ts) {
      var t = (ts - t0) / 1000;
      self._excite += ((self._hovered ? 1 : 0) - self._excite) * 0.08;
      var dpr = self._dpr, size = self.cssSize * dpr;
      var cx = size * 0.5, cy = size * 0.5;
      var wobble = 1 + self._excite * 0.6;
      var pulse = Math.sin(t * 1.1 + self._seed) * 0.06 + Math.sin(t * 2.3 + self._seed * 1.7) * 0.03;
      var baseR = size * (0.24 + pulse * wobble);

      var balls = [];
      var coreCount = 2;
      for (var i = 0; i < coreCount; i++) {
        var a = t * (0.4 + i * 0.13) + self._seed + i * 2.1;
        var jr = size * 0.07 * (0.6 + self._excite);
        balls.push([
          cx + Math.cos(a) * jr * (0.5 + 0.5 * Math.sin(t * 0.7 + i)),
          cy + Math.sin(a * 1.3) * jr * (0.5 + 0.5 * Math.cos(t * 0.6 + i)),
          baseR * (i === 0 ? 1 : 0.62)
        ]);
      }
      if (self._excite > 0.02 && self._pointer) {
        var fx = cx + (self._pointer[0] - cx) * 0.35 * self._excite;
        var fy = cy + (self._pointer[1] - cy) * 0.35 * self._excite;
        balls.push([fx, fy, baseR * 0.4 * self._excite]);
      }

      self.renderer.draw(balls, null, t, {
        edgeLo: 0.52, edgeHi: 0.95,
        warpAmp: 0.05 + self._excite * 0.07,
        warpScale: 0.05
      });
      self._raf = global.requestAnimationFrame(frame);
    }
    this._raf = global.requestAnimationFrame(frame);
  };

  SymbioteOrb.prototype.destroy = function () {
    if (this._raf) global.cancelAnimationFrame(this._raf);
    if (this._host) {
      this._host.removeEventListener('pointerenter', this._onEnter);
      this._host.removeEventListener('pointerleave', this._onLeave);
      this._host.removeEventListener('pointermove', this._onMove);
    }
    if (this.renderer) this.renderer.loseContext();
    this.renderer = null;
  };

  /* ---------- Public API ---------- */

  global.Symbiote = {
    createTransition: function (opts) { return new SymbioteTransition(opts); },
    createOrb: function (canvas, opts) { return new SymbioteOrb(canvas, opts); },
    prefersReducedMotion: prefersReducedMotion
  };
})(window);
