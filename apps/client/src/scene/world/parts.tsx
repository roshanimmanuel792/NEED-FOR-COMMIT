/**
 * A building or prop is described as plain data (Part[]) and rendered by one
 * generic component.
 *
 * Keeping the description declarative means every visual is a pure function of
 * server-owned state, which is what makes host and visitor worlds identical
 * (docs/NETWORKING.md). It also keeps the geometry/material caches effective,
 * because every part funnels through the same small set of factories.
 */

import type * as THREE from "three";
import {
  box,
  cone,
  cylinder,
  facadeBox,
  icosahedron,
  quad,
  sphere,
  surfaceBox,
  torus,
} from "./geometry";
import {
  facadeMaterial,
  facadeTile,
  glass,
  glow,
  marking,
  sign,
  solid,
  surfaceMaterial,
  surfaceTile,
} from "./materials";
import type { FacadeKind, SurfaceKind } from "./textures";

export type Vec3 = [number, number, number];

export type MatRef =
  | { m: "facade"; kind: FacadeKind; color: string; lit?: number; emissive?: string }
  | {
      m: "surface";
      kind: SurfaceKind;
      color: string;
      roughness?: number;
      metalness?: number;
      emissive?: string;
      emissiveIntensity?: number;
    }
  | {
      m: "solid";
      color: string;
      roughness?: number;
      metalness?: number;
      emissive?: string;
      emissiveIntensity?: number;
      transparent?: boolean;
      opacity?: number;
      flatShading?: boolean;
    }
  | { m: "glass"; color?: string; opacity?: number; emissive?: string; emissiveIntensity?: number }
  | { m: "marking"; color: string; opacity?: number }
  | { m: "glow"; color: string; opacity?: number }
  | { m: "sign"; text: string; eyebrow?: string; glow?: string; intensity?: number };

interface PartBase {
  pos: Vec3;
  rot?: Vec3;
  mat: MatRef;
  cast?: boolean;
  receive?: boolean;
}

export type Part =
  | (PartBase & { t: "box"; size: Vec3 })
  | (PartBase & { t: "cyl"; r: [number, number]; h: number; seg?: number; open?: boolean })
  | (PartBase & { t: "cone"; r: number; h: number; seg?: number })
  | (PartBase & { t: "ico"; r: number; detail?: number })
  | (PartBase & { t: "sphere"; r: number; seg?: number })
  | (PartBase & { t: "torus"; r: number; tube: number })
  | (PartBase & { t: "quad"; size: [number, number] });

export function resolveMaterial(ref: MatRef): THREE.Material {
  switch (ref.m) {
    case "facade":
      return facadeMaterial({
        kind: ref.kind,
        color: ref.color,
        lit: ref.lit,
        emissive: ref.emissive,
      });
    case "surface":
      return surfaceMaterial({
        kind: ref.kind,
        color: ref.color,
        roughness: ref.roughness,
        metalness: ref.metalness,
        emissive: ref.emissive,
        emissiveIntensity: ref.emissiveIntensity,
      });
    case "glass":
      return glass(ref);
    case "marking":
      return marking(ref.color, ref.opacity);
    case "glow":
      return glow(ref.color, ref.opacity);
    case "sign":
      return sign(ref);
    case "solid":
    default:
      return solid(ref);
  }
}

function resolveGeometry(part: Part): THREE.BufferGeometry {
  switch (part.t) {
    case "box": {
      const [w, h, d] = part.size;
      if (part.mat.m === "facade") {
        const tile = facadeTile(part.mat.kind);
        return facadeBox(w, h, d, tile.width, tile.height);
      }
      if (part.mat.m === "surface") {
        return surfaceBox(w, h, d, surfaceTile(part.mat.kind));
      }
      return box(w, h, d);
    }
    case "cyl":
      return cylinder(part.r[0], part.r[1], part.h, part.seg ?? 12, part.open ?? false);
    case "cone":
      return cone(part.r, part.h, part.seg ?? 8);
    case "ico":
      return icosahedron(part.r, part.detail ?? 0);
    case "sphere":
      return sphere(part.r, part.seg ?? 12);
    case "torus":
      return torus(part.r, part.tube);
    case "quad":
      return quad(part.size[0], part.size[1]);
  }
}

/**
 * Small parts casting shadows is the fastest way to blow the shadow budget, so
 * anything that is decorative or ground-hugging opts out by default.
 */
function defaultCast(part: Part): boolean {
  if (part.mat.m === "marking" || part.mat.m === "glow") return false;
  if (part.t === "quad") return false;
  if (part.t === "box") return part.size[1] > 1.2;
  if (part.t === "cyl") return part.h > 1.2;
  return true;
}

export function Parts({ parts }: { parts: readonly Part[] }) {
  return (
    <>
      {parts.map((part, index) => (
        <mesh
          key={index}
          dispose={null}
          geometry={resolveGeometry(part)}
          material={resolveMaterial(part.mat)}
          position={part.pos}
          rotation={part.rot}
          castShadow={part.cast ?? defaultCast(part)}
          receiveShadow={part.receive ?? part.mat.m !== "glow"}
        />
      ))}
    </>
  );
}

/** Horizontal decal helper — quads are authored in XY, roads live in XZ. */
export const FLAT: Vec3 = [-Math.PI / 2, 0, 0];
