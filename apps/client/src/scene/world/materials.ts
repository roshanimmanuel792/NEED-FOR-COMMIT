/**
 * Shared material library.
 *
 * Every material is cached by its full description, so the entire city renders
 * from a few dozen shader programs instead of one material per mesh. Nothing
 * here may be mutated by a caller — a mutation would leak across every building
 * that shares the material.
 */

import * as THREE from "three";
import {
  getFacade,
  getMarkingTexture,
  getSignTexture,
  getSurface,
  type FacadeKind,
  type MarkingKind,
  type SurfaceKind,
} from "./textures";

const cache = new Map<string, THREE.Material>();

function remember<T extends THREE.Material>(key: string, build: () => T): T {
  const existing = cache.get(key);
  if (existing) return existing as T;
  const material = build();
  // R3F disposes mesh materials on unmount; evict so remounts don't reuse dead GL state.
  material.addEventListener("dispose", () => cache.delete(key));
  cache.set(key, material);
  return material;
}

export function facadeTile(kind: FacadeKind) {
  return getFacade(kind).tile;
}

export interface FacadeOptions {
  kind: FacadeKind;
  color: string;
  /** 0 disables interior glow entirely (daylit / derelict / locked buildings). */
  lit?: number;
  emissive?: string;
}

/** Wall material with windows, floor bands and lit interiors baked in. */
export function facadeMaterial({
  kind,
  color,
  lit = 1,
  emissive = "#ffb066",
}: FacadeOptions): THREE.MeshStandardMaterial {
  const key = `facade:${kind}:${color}:${lit}:${emissive}`;
  return remember(key, () => {
    const maps = getFacade(kind);
    return new THREE.MeshStandardMaterial({
      color,
      map: maps.map,
      emissive: lit > 0 ? emissive : "#000000",
      emissiveMap: lit > 0 ? maps.emissiveMap : null,
      emissiveIntensity: lit,
      roughnessMap: maps.surfaceMap,
      metalnessMap: maps.surfaceMap,
      roughness: 1,
      metalness: 1,
    });
  });
}

export interface SurfaceOptions {
  kind: SurfaceKind;
  color: string;
  roughness?: number;
  metalness?: number;
  emissive?: string;
  emissiveIntensity?: number;
}

/** Textured non-window material: roads, concrete, cladding, roof decks. */
export function surfaceMaterial({
  kind,
  color,
  roughness = 1,
  metalness = 1,
  emissive,
  emissiveIntensity = 0,
}: SurfaceOptions): THREE.MeshStandardMaterial {
  const key = `surface:${kind}:${color}:${roughness}:${metalness}:${emissive ?? "-"}:${emissiveIntensity}`;
  return remember(key, () => {
    const maps = getSurface(kind);
    return new THREE.MeshStandardMaterial({
      color,
      map: maps.map,
      roughnessMap: maps.surfaceMap,
      metalnessMap: maps.surfaceMap,
      roughness,
      metalness,
      emissive: emissive ?? "#000000",
      emissiveIntensity,
    });
  });
}

export function surfaceTile(kind: SurfaceKind): number {
  return getSurface(kind).tile;
}

export interface SolidOptions {
  color: string;
  roughness?: number;
  metalness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  flatShading?: boolean;
  depthWrite?: boolean;
}

/** Untextured material for small props where texel detail would be wasted. */
export function solid({
  color,
  roughness = 0.85,
  metalness = 0,
  emissive,
  emissiveIntensity = 1,
  transparent = false,
  opacity = 1,
  side = THREE.FrontSide,
  flatShading = false,
  depthWrite = true,
}: SolidOptions): THREE.MeshStandardMaterial {
  const key = `solid:${color}:${roughness}:${metalness}:${emissive ?? "-"}:${emissiveIntensity}:${transparent}:${opacity}:${side}:${flatShading}:${depthWrite}`;
  return remember(
    key,
    () =>
      new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        emissive: emissive ?? "#000000",
        emissiveIntensity,
        transparent,
        opacity,
        side,
        flatShading,
        depthWrite,
      }),
  );
}

/** Curtain-wall / vehicle glazing. */
export function glass({
  color = "#9fc6e8",
  opacity = 0.62,
  emissive = "#2b4a66",
  emissiveIntensity = 0.35,
}: {
  color?: string;
  opacity?: number;
  emissive?: string;
  emissiveIntensity?: number;
} = {}): THREE.MeshStandardMaterial {
  const key = `glass:${color}:${opacity}:${emissive}:${emissiveIntensity}`;
  return remember(
    key,
    () =>
      new THREE.MeshStandardMaterial({
        color,
        roughness: 0.08,
        metalness: 0.25,
        transparent: true,
        opacity,
        emissive,
        emissiveIntensity,
        depthWrite: false,
      }),
  );
}

/**
 * Additive card used for lamp halos and signage bloom.
 *
 * The scene deliberately avoids a post-processing bloom pass: a second full
 * render target is a poor trade on integrated GPUs, and a handful of additive
 * billboards gets most of the perceived glow for almost nothing.
 */
export function glow(color: string, opacity = 0.5): THREE.MeshBasicMaterial {
  const key = `glow:${color}:${opacity}`;
  return remember(
    key,
    () =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
  );
}

/** Solid painted line / plain flat colour. */
export function marking(color: string, opacity = 1): THREE.MeshBasicMaterial {
  const key = `marking:${color}:${opacity}`;
  return remember(
    key,
    () =>
      new THREE.MeshBasicMaterial({
        color,
        transparent: opacity < 1,
        opacity,
        toneMapped: true,
      }),
  );
}

/**
 * Patterned road paint (dashes, zebras, arrows) as an alpha cutout.
 *
 * alphaTest rather than transparency: painted lines sit flat on tarmac, and a
 * cutout keeps them in the opaque pass where they depth-sort correctly against
 * every other ground decal.
 */
export function paint(
  kind: MarkingKind,
  color: string,
  wear = 0,
): THREE.MeshStandardMaterial {
  const key = `paint:${kind}:${color}:${wear}`;
  return remember(key, () => {
    const material = new THREE.MeshStandardMaterial({
      color,
      map: getMarkingTexture(kind),
      alphaTest: 0.35 + wear * 0.3,
      roughness: 0.72,
      metalness: 0,
    });
    material.polygonOffset = true;
    material.polygonOffsetFactor = -2;
    material.polygonOffsetUnits = -2;
    return material;
  });
}

/** Illuminated sign panel carrying baked text. */
export function sign({
  text,
  eyebrow = "",
  glow = "#8fb8e8",
  intensity = 0.9,
}: {
  text: string;
  eyebrow?: string;
  glow?: string;
  intensity?: number;
}): THREE.MeshStandardMaterial {
  const key = `sign:${eyebrow}|${text}|${glow}|${intensity}`;
  return remember(
    key,
    () =>
      new THREE.MeshStandardMaterial({
        map: getSignTexture(text, eyebrow),
        emissiveMap: getSignTexture(text, eyebrow),
        emissive: glow,
        emissiveIntensity: intensity,
        roughness: 0.6,
        metalness: 0,
      }),
  );
}

export function materialCacheSize(): number {
  return cache.size;
}
