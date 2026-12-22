/* =====================================================================
   MAJIN BUU — CONTENT / PHOTOGRAPHY / MODEL CONFIG
   All real project data lives here, separate from the markup and the
   rendering scripts (majin-buu.js, viewer/model-viewer.js) that read it.

   To update the page as the build progresses:
   - Add photos: drop files into images/majin-buu/<stage>/ (next to this
     repo's images folder) and add an entry to that stage's array below
     (src, alt, caption), with src written relative to this file's
     folder, e.g. '../../images/majin-buu/production/p1s-plate-01.jpg'.
     Entries with no real photo yet are simply left out of the array --
     an empty array means that gallery renders nothing (majin-buu.js
     hides the whole gallery block instead of showing an empty box).
   - Update "Where it stands": change progress.photo's src/alt/caption.
   - Add the real model: drop a .glb into images/majin-buu/model/ and
     set viewer.modelUrl to its path (e.g.
     '../../images/majin-buu/model/majin-buu.glb'). Until that's set,
     the viewport shows a plain pending-asset message and nothing else
     changes.
   ===================================================================== */
window.MAJIN_BUU_DATA = {

  /* Independent 3D viewport component config. See viewer/model-viewer.js.
     modelUrl stays null until a real, textured model exists -- the
     component renders a minimal text pending state and nothing else
     until this is set. */
  viewer: {
    modelUrl: null,
    modelLabel: 'Majin Buu — full statue',
    platformSizeMm: 1220,
    platformLabel: '~4 ft build volume (reference only)'
  },

  /* Photography per build stage. Each entry: { src, alt, caption }.
     An empty array means that section's gallery renders nothing --
     majin-buu.js hides the gallery wrapper entirely rather than
     showing an empty box. Paths are relative to this file's folder
     (fabrication/majin-buu/). */
  photos: {
    production: [
      /* { src: 'images/majin-buu/production/p1s-plate-01.jpg', alt: '', caption: '' } */
    ],
    assembly: [],
    surfacePrep: [
      { src: '../../images/workbench/majin-buu-detail.jpg', alt: "Detail view of the Majin Buu statue's surface and finishing.", caption: 'Surface detail, finished area' }
    ],
    priming: [],
    painting: []
  },

  /* "Where it stands" -- update photo/alt/caption as the build progresses. */
  progress: {
    photo: { src: '../../images/workbench/majin-buu-full.jpg', alt: 'The Majin Buu statue, airbrushed pink and white, standing in a garage workshop.', caption: 'Most recent photo on file' }
  }
};
