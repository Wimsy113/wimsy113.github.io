/* =====================================================================
   REFERENCE PALETTE -- TEMPORARY
   This fidelity pass reproduces the Xbox dashboard reference's own
   color relationships (deep green-black environment, translucent green
   shells, yellow-green internal light) on purpose -- the brief is
   explicit that adapting these to the homepage's actual palette is a
   SEPARATE, later step.

   Every module below reads colors from here, not from tokens.js (the
   homepage-derived module used elsewhere on the site). Swapping this
   file out for tokens.js later is the entire re-skin: nothing in
   central-object.js, menu-nodes.js, environment.js, or interface.js
   needs to change.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';

export function readTokens() {
  return {
    bg: new THREE.Color('#040a04'),
    ink: new THREE.Color('#d9f2c4'),
    muted: new THREE.Color('#5a7a42'),
    accent: new THREE.Color('#9ed132'),
    accentHi: new THREE.Color('#f3ffb0'),
    accentSide: new THREE.Color('#3c6a1a'),
    onAccent: new THREE.Color('#0a1406'),
    chHi: new THREE.Color('#2c4a1c'),
    ch1: new THREE.Color('#152a0d'),
    ch2: new THREE.Color('#0c1c08'),
    chLo: new THREE.Color('#081404'),
    line: 'rgba(120,180,80,.5)',
    fDisplay: '"Barlow Condensed",sans-serif',
    fMono: '"IBM Plex Mono",monospace',
    fBody: '"IBM Plex Sans",sans-serif',
  };
}
