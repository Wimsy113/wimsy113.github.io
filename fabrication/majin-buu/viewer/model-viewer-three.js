/* =====================================================================
   Three.js scene for the reusable 3D viewport. Only loaded when a real
   model is configured (see model-viewer.js) -- nothing in here runs for
   a page with no model yet.

   Resolves the bare "three" specifier via an import map the host page
   must declare before this module is imported, e.g.:
     <script type="importmap">
       { "imports": { "three": "/vendor/three/three.module.min.js" } }
     </script>
   ===================================================================== */
import * as THREE from 'three';
import { OrbitControls } from '../../../vendor/three/addons/controls/OrbitControls.js';
import { GLTFLoader } from '../../../vendor/three/addons/loaders/GLTFLoader.js';

var REDUCED_MOTION = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function mount(stageEl, config) {
  var platformSize = (config.platformSizeMm || 1000) / 1000; // mm -> scene units (meters)

  var scene = new THREE.Scene();
  scene.background = new THREE.Color(0x171716);

  var camera = new THREE.PerspectiveCamera(42, 1, 0.01, 100);
  var initialPos = new THREE.Vector3(platformSize * 1.1, platformSize * 0.95, platformSize * 1.1);
  var initialTarget = new THREE.Vector3(0, platformSize * 0.3, 0);
  camera.position.copy(initialPos);

  var renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  var canvas = renderer.domElement;

  scene.add(new THREE.HemisphereLight(0xffffff, 0x1a1a1a, 1.1));
  var key = new THREE.DirectionalLight(0xffffff, 1.4);
  key.position.set(platformSize * 1.5, platformSize * 2, platformSize);
  scene.add(key);

  var grid = new THREE.GridHelper(platformSize, 10, 0xA8FF00, 0x3a3a36);
  grid.material.opacity = 0.35;
  grid.material.transparent = true;
  scene.add(grid);

  var plate = new THREE.Mesh(
    new THREE.CircleGeometry(platformSize / 2, 48).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x0f0f0e, roughness: 0.95, metalness: 0 })
  );
  plate.position.y = -0.001;
  scene.add(plate);

  var controls = new OrbitControls(camera, canvas);
  controls.target.copy(initialTarget);
  controls.enableDamping = !REDUCED_MOTION;
  controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI / 2.05;
  controls.minDistance = platformSize * 0.4;
  controls.maxDistance = platformSize * 4;
  controls.update();

  function render() { renderer.render(scene, camera); }
  controls.addEventListener('change', render);

  var raf = null;
  function loop() {
    controls.update();
    render();
    raf = requestAnimationFrame(loop);
  }
  if (!REDUCED_MOTION) {
    raf = requestAnimationFrame(loop);
  }

  function resize() {
    var w = stageEl.clientWidth || 1;
    var h = stageEl.clientHeight || 1;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    render();
  }

  var ro = new ResizeObserver(resize);
  ro.observe(stageEl);
  resize();

  var loader = new GLTFLoader();
  loader.load(
    config.modelUrl,
    function (gltf) {
      var model = gltf.scene;
      var box = new THREE.Box3().setFromObject(model);
      var size = new THREE.Vector3();
      box.getSize(size);
      var maxDim = Math.max(size.x, size.y, size.z) || 1;
      var scale = (platformSize * 0.85) / maxDim;
      model.scale.setScalar(scale);

      box.setFromObject(model);
      var center = new THREE.Vector3();
      box.getCenter(center);
      model.position.x -= center.x;
      model.position.z -= center.z;
      model.position.y -= box.min.y;

      scene.add(model);
      render();
    },
    undefined,
    function (err) { console.error('[model-viewer-three] model load failed', err); }
  );

  function resetCamera() {
    camera.position.copy(initialPos);
    controls.target.copy(initialTarget);
    controls.update();
    render();
  }

  function destroy() {
    if (raf) cancelAnimationFrame(raf);
    ro.disconnect();
    controls.dispose();
    renderer.dispose();
  }

  return { canvas: canvas, resetCamera: resetCamera, destroy: destroy };
}
