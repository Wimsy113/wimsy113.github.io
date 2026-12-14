/* =====================================================================
   MATERIALS
   A small factory of shared, token-driven materials -- the "liquid
   metal" and chassis treatments already established on the homepage,
   translated into PBR material parameters instead of CSS gradients.
   Central object, menu nodes, and connective elements all pull from
   here so a future re-skin only has to change this one file.
   ===================================================================== */
import * as THREE from '../../vendor/three/three.module.min.js';

export function liquidMetal(tokens, { color } = {}) {
  return new THREE.MeshPhysicalMaterial({
    color: color || tokens.chHi,
    metalness: 1,
    roughness: 0.28,
    clearcoat: 0.6,
    clearcoatRoughness: 0.25,
    envMapIntensity: 1.1,
    emissive: tokens.accent,
    emissiveIntensity: 0.03,
  });
}

/** The central object's outer shell: a faceted, semi-translucent "crystal"
    shell with the object's own glow visible through it -- metallic at the
    edges, glass-like through the body. */
export function crystalShell(tokens) {
  return new THREE.MeshPhysicalMaterial({
    color: tokens.chHi,
    metalness: 0.6,
    roughness: 0.15,
    transmission: 0.3,
    thickness: 1.1,
    ior: 1.35,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
    transparent: true,
    opacity: 0.92,
    emissive: tokens.accent,
    emissiveIntensity: 0.1,
    flatShading: true, // faceted/crystalline, not a smooth sphere
  });
}

export function darkChassis(tokens) {
  return new THREE.MeshStandardMaterial({
    color: tokens.ch1,
    metalness: 0.85,
    roughness: 0.5,
  });
}

export function accentGlow(tokens, intensity = 1) {
  return new THREE.MeshBasicMaterial({
    color: tokens.accent,
    transparent: true,
    opacity: 0.85 * intensity,
  });
}

export function wireLine(tokens, opacity = 0.18) {
  return new THREE.LineBasicMaterial({
    color: tokens.ink,
    transparent: true,
    opacity,
  });
}

export function connectorLine(tokens, active = false) {
  return new THREE.LineBasicMaterial({
    color: active ? tokens.accent : tokens.muted,
    transparent: true,
    opacity: active ? 0.9 : 0.35,
  });
}
