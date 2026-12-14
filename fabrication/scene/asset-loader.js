/* =====================================================================
   ASSET LOADER
   Wraps GLTFLoader so real .glb/.gltf assets can be dropped in later
   without touching scene logic. Nothing is loaded today -- MODEL_PATHS
   is empty, so the central object stays procedural.

   TO REPLACE THE PLACEHOLDER CENTRAL OBJECT:
     1. Export your model as .glb and place it at
        fabrication/assets/models/central-object.glb
     2. Set MODEL_PATHS.centralObject below to that path.
     3. main.js already calls loadModel() and swaps it in via
        centralObject.swapModel() when present -- no other change needed.
   ===================================================================== */
export const MODEL_PATHS = {
  centralObject: null, // e.g. 'assets/models/central-object.glb'
};

// GLTFLoader (and its BufferGeometryUtils dependency) is only ever fetched
// if a real model path is configured above -- with no custom assets yet,
// this keeps the default page load free of an unused ~4700-line module.
export function loadModel(path) {
  if (!path) return Promise.resolve(null);
  return import('../../vendor/three/addons/loaders/GLTFLoader.js').then(
    ({ GLTFLoader }) =>
      new Promise((resolve) => {
        new GLTFLoader().load(
          path,
          (gltf) => resolve(gltf.scene),
          undefined,
          (err) => {
            console.warn('[fabrication scene] model failed to load, keeping placeholder:', path, err);
            resolve(null);
          }
        );
      })
  );
}
