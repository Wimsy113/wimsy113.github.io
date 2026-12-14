/* =====================================================================
   TOKENS BRIDGE
   Reads the REAL custom properties from home.css at runtime (this page
   links home.css directly) and converts them into THREE.Color /numeric
   values. This is how the 3D scene "inherits" the homepage's design
   decisions instead of duplicating them -- if home.css's palette ever
   changes, this scene follows automatically.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';

function readVar(name, fallback) {
  const v = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  return v || fallback;
}

function colorVar(name, fallback) {
  return new THREE.Color(readVar(name, fallback));
}

export function readTokens() {
  return {
    bg: colorVar('--bg', '#0B0B0B'),
    ink: colorVar('--ink', '#F2F0E9'),
    muted: colorVar('--muted', '#9a978e'),
    accent: colorVar('--accent', '#A8FF00'),
    accentHi: colorVar('--accent-hi', '#c8ff5e'),
    accentSide: colorVar('--accent-side', '#4f7a00'),
    onAccent: colorVar('--on-accent', '#0B0B0B'),
    chHi: colorVar('--ch-hi', '#3a3a38'),
    ch1: colorVar('--ch-1', '#1d1d1c'),
    ch2: colorVar('--ch-2', '#141414'),
    chLo: colorVar('--ch-lo', '#050505'),
    chEdge: colorVar('--ch-edge', '#000000'),
    line: readVar('--line', 'rgba(242,240,233,.2)'),
    glowB: readVar('--glow-b', 'rgba(168,255,0,.025)'),
    gridMinor: readVar('--grid-minor', 'rgba(242,240,233,.022)'),
    gridMajor: readVar('--grid-major', 'rgba(242,240,233,.05)'),
    fDisplay: readVar('--f-display', '"Barlow Condensed",sans-serif'),
    fMono: readVar('--f-mono', '"IBM Plex Mono",monospace'),
    fBody: readVar('--f-body', '"IBM Plex Sans",sans-serif'),
  };
}
