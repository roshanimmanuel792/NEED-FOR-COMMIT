/**
 * Street furniture, vegetation and parked cars, drawn with instancing.
 *
 * The previous scene spent ~120 meshes and 12 real point lights on 18 trees and
 * 12 lamp posts. Here every prop type costs a fixed handful of draw calls no
 * matter how many are placed, and lamps are emissive geometry plus an additive
 * card rather than analytic lights — a dozen point lights would otherwise tax
 * every MeshStandardMaterial fragment in the city.
 */

import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { box, cylinder, icosahedron, quad, sphere } from "./geometry";
import { glow, solid, surfaceMaterial } from "./materials";
import { LAMP_WARM } from "./palette";
import { hash32, mulberry32, pick, range } from "./rng";
import {
  isOnRoad,
  lampSpots,
  roadFootprint,
  type RoadSegment,
} from "./layout";

export interface Placement {
  x: number;
  z: number;
  rot?: number;
  scale?: number;
  color?: string;
}

interface Layer {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  /** Offset within the prop's local frame. */
  offset: [number, number, number];
  rot?: [number, number, number];
  scale?: [number, number, number];
  cast?: boolean;
  receive?: boolean;
  tint?: boolean;
}

const TMP_MATRIX = new THREE.Matrix4();
const TMP_QUAT = new THREE.Quaternion();
const TMP_EULER = new THREE.Euler();
const TMP_POS = new THREE.Vector3();
const TMP_SCALE = new THREE.Vector3();
const TMP_COLOR = new THREE.Color();

function InstancedLayer({
  layer,
  items,
}: {
  layer: Layer;
  items: readonly Placement[];
}) {
  const ref = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const [ox, oy, oz] = layer.offset;
    const localRot = layer.rot ?? [0, 0, 0];
    const localScale = layer.scale ?? [1, 1, 1];

    items.forEach((item, index) => {
      const yaw = item.rot ?? 0;
      const s = item.scale ?? 1;
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      TMP_POS.set(
        item.x + (ox * cos + oz * sin) * s,
        oy * s,
        item.z + (-ox * sin + oz * cos) * s,
      );
      TMP_EULER.set(localRot[0], localRot[1] + yaw, localRot[2]);
      TMP_QUAT.setFromEuler(TMP_EULER);
      TMP_SCALE.set(localScale[0] * s, localScale[1] * s, localScale[2] * s);
      TMP_MATRIX.compose(TMP_POS, TMP_QUAT, TMP_SCALE);
      mesh.setMatrixAt(index, TMP_MATRIX);
      if (layer.tint && item.color) {
        mesh.setColorAt(index, TMP_COLOR.set(item.color));
      }
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [items, layer]);

  if (items.length === 0) return null;

  return (
    <instancedMesh
      ref={ref}
      args={[layer.geometry, layer.material, items.length]}
      castShadow={layer.cast ?? true}
      receiveShadow={layer.receive ?? true}
    />
  );
}

function PropField({ layers, items }: { layers: Layer[]; items: readonly Placement[] }) {
  if (items.length === 0) return null;
  return (
    <>
      {layers.map((layer, index) => (
        <InstancedLayer key={index} layer={layer} items={items} />
      ))}
    </>
  );
}

/* ---------------------------------------------------------------- */
/* Prop definitions                                                   */
/* ---------------------------------------------------------------- */

const bark = () => solid({ color: "#6b5039", roughness: 0.95, flatShading: true });
const foliage = (color: string) =>
  solid({ color, roughness: 0.95, flatShading: true });
const steel = (color: string, roughness = 0.55) =>
  surfaceMaterial({ kind: "metal", color, roughness });

function treeLayers(): Layer[] {
  return [
    {
      geometry: cylinder(0.17, 0.28, 2.1, 6),
      material: bark(),
      offset: [0, 1.05, 0],
    },
    {
      geometry: icosahedron(1.35, 0),
      material: foliage("#4a7a3c"),
      offset: [0, 3.0, 0],
      tint: true,
    },
    {
      geometry: icosahedron(0.9, 0),
      material: foliage("#3d6b34"),
      offset: [0.55, 3.7, -0.2],
    },
    {
      geometry: icosahedron(0.7, 0),
      material: foliage("#578c46"),
      offset: [-0.5, 3.4, 0.35],
    },
  ];
}

function lampLayers(): Layer[] {
  return [
    {
      geometry: cylinder(0.09, 0.16, 4.8, 6),
      material: steel("#2b313a", 0.6),
      offset: [0, 2.4, 0],
    },
    {
      geometry: box(1.35, 0.1, 0.1),
      material: steel("#2b313a", 0.6),
      offset: [0.62, 4.75, 0],
      cast: false,
    },
    {
      geometry: box(0.46, 0.16, 0.3),
      material: solid({
        color: "#fff3d6",
        emissive: LAMP_WARM,
        emissiveIntensity: 2.6,
        roughness: 0.4,
      }),
      offset: [1.2, 4.62, 0],
      cast: false,
    },
    {
      geometry: sphere(0.6, 8),
      material: glow(LAMP_WARM, 0.18),
      offset: [1.2, 4.5, 0],
      cast: false,
      receive: false,
    },
    // Pool of light on the pavement, so lamps affect the ground without a
    // real light source.
    {
      geometry: quad(6.5, 6.5),
      material: glow(LAMP_WARM, 0.1),
      offset: [1.2, 0.04, 0],
      rot: [-Math.PI / 2, 0, 0],
      cast: false,
      receive: false,
    },
  ];
}

function benchLayers(): Layer[] {
  const wood = solid({ color: "#8a6442", roughness: 0.9 });
  return [
    { geometry: box(1.8, 0.1, 0.55), material: wood, offset: [0, 0.46, 0] },
    {
      geometry: box(1.8, 0.45, 0.09),
      material: wood,
      offset: [0, 0.72, -0.24],
    },
    {
      geometry: box(0.09, 0.45, 0.5),
      material: steel("#3a4149", 0.7),
      offset: [-0.75, 0.23, 0],
      cast: false,
    },
    {
      geometry: box(0.09, 0.45, 0.5),
      material: steel("#3a4149", 0.7),
      offset: [0.75, 0.23, 0],
      cast: false,
    },
  ];
}

function bollardLayers(): Layer[] {
  return [
    {
      geometry: cylinder(0.11, 0.14, 0.95, 8),
      material: steel("#39404a", 0.7),
      offset: [0, 0.47, 0],
    },
    {
      geometry: cylinder(0.13, 0.13, 0.08, 8),
      material: solid({ color: "#e2e6ea", roughness: 0.6 }),
      offset: [0, 0.86, 0],
      cast: false,
    },
  ];
}

function binLayers(): Layer[] {
  return [
    {
      geometry: cylinder(0.3, 0.26, 0.85, 10),
      material: steel("#4a5058", 0.75),
      offset: [0, 0.43, 0],
    },
    {
      geometry: cylinder(0.34, 0.34, 0.09, 10),
      material: steel("#2f353c", 0.7),
      offset: [0, 0.9, 0],
      cast: false,
    },
  ];
}

function planterLayers(): Layer[] {
  return [
    {
      geometry: box(1.5, 0.7, 1.5),
      material: surfaceMaterial({ kind: "concrete", color: "#a29a8c" }),
      offset: [0, 0.35, 0],
    },
    {
      geometry: icosahedron(0.62, 0),
      material: foliage("#4f8544"),
      offset: [0, 1.1, 0],
      tint: true,
    },
  ];
}

function hedgeLayers(): Layer[] {
  return [
    {
      geometry: box(2.4, 0.95, 0.9),
      material: foliage("#406c36"),
      offset: [0, 0.48, 0],
      tint: true,
    },
  ];
}

function utilityLayers(): Layer[] {
  return [
    {
      geometry: box(0.85, 1.15, 0.55),
      material: steel("#6d7580", 0.8),
      offset: [0, 0.58, 0],
    },
    {
      geometry: box(0.95, 0.1, 0.65),
      material: steel("#454c55", 0.8),
      offset: [0, 1.18, 0],
      cast: false,
    },
  ];
}

function signLayers(): Layer[] {
  return [
    {
      geometry: cylinder(0.055, 0.055, 2.6, 6),
      material: steel("#454c55", 0.7),
      offset: [0, 1.3, 0],
    },
    {
      geometry: box(0.78, 0.78, 0.06),
      material: solid({ color: "#dfe4e9", roughness: 0.55 }),
      offset: [0, 2.4, 0.04],
      tint: true,
    },
  ];
}

/** Parked cars are the cheapest way to make a street look occupied. */
function parkedCarLayers(): Layer[] {
  return [
    {
      geometry: box(1.82, 0.62, 4.1),
      material: solid({ color: "#ffffff", roughness: 0.42, metalness: 0.35 }),
      offset: [0, 0.62, 0],
      tint: true,
    },
    {
      geometry: box(1.56, 0.52, 2.0),
      material: solid({ color: "#161d25", roughness: 0.25, metalness: 0.2 }),
      offset: [0, 1.16, -0.25],
    },
    {
      geometry: box(1.88, 0.16, 4.14),
      material: solid({ color: "#12161b", roughness: 0.8 }),
      offset: [0, 0.33, 0],
      cast: false,
    },
  ];
}

function wheelLayers(): Layer[] {
  return [
    {
      geometry: cylinder(0.33, 0.33, 0.26, 10),
      material: solid({ color: "#14171b", roughness: 0.92 }),
      offset: [0, 0.33, 0],
      rot: [0, 0, Math.PI / 2],
      cast: false,
    },
  ];
}

function trafficLightLayers(): Layer[] {
  return [
    {
      geometry: cylinder(0.09, 0.12, 3.6, 6),
      material: steel("#333a43", 0.7),
      offset: [0, 1.8, 0],
    },
    {
      geometry: box(0.32, 0.92, 0.28),
      material: steel("#252b33", 0.75),
      offset: [0, 3.9, 0],
    },
    {
      geometry: sphere(0.12, 8),
      material: solid({
        color: "#ff5a48",
        emissive: "#ff3a22",
        emissiveIntensity: 2.4,
        roughness: 0.4,
      }),
      offset: [0, 4.2, 0.16],
      cast: false,
    },
    {
      geometry: sphere(0.12, 8),
      material: solid({ color: "#4a4438", roughness: 0.7 }),
      offset: [0, 3.9, 0.16],
      cast: false,
    },
    {
      geometry: sphere(0.12, 8),
      material: solid({ color: "#38443a", roughness: 0.7 }),
      offset: [0, 3.6, 0.16],
      cast: false,
    },
  ];
}

/* ---------------------------------------------------------------- */
/* Placement                                                          */
/* ---------------------------------------------------------------- */

export interface Dressing {
  trees: Placement[];
  lamps: Placement[];
  benches: Placement[];
  bollards: Placement[];
  bins: Placement[];
  planters: Placement[];
  hedges: Placement[];
  utility: Placement[];
  signs: Placement[];
  cars: Placement[];
  wheels: Placement[];
  lights: Placement[];
}

export function emptyDressing(): Dressing {
  return {
    trees: [],
    lamps: [],
    benches: [],
    bollards: [],
    bins: [],
    planters: [],
    hedges: [],
    utility: [],
    signs: [],
    cars: [],
    wheels: [],
    lights: [],
  };
}

const CAR_COLORS = [
  "#b8bec6",
  "#3d4a5c",
  "#8a3f38",
  "#4a6b52",
  "#d8d4cc",
  "#5a4a6b",
  "#2e3540",
  "#a8703a",
];

const FOLIAGE_TINTS = ["#4a7a3c", "#5b8a45", "#3f6d36", "#628f4c", "#456f3a"];

export interface DressingInput {
  seed: number;
  segments: readonly RoadSegment[];
  /** Areas that must stay clear: building footprints, spawn, forecourts. */
  keepClear: ReadonlyArray<{ x: number; z: number; radius: number }>;
  /** Street furniture density; districts vary. */
  richness?: number;
  /** Roadwork level gates pavement furniture — an unpaved verge has no benches. */
  level?: number;
}

function blocked(
  input: DressingInput,
  x: number,
  z: number,
  pad: number,
): boolean {
  for (const zone of input.keepClear) {
    if (Math.hypot(x - zone.x, z - zone.z) < zone.radius + pad) return true;
  }
  return false;
}

/**
 * Deterministic street dressing derived from the road network.
 *
 * Props follow the kerb line rather than being scattered, which is what makes
 * the relationship road -> pavement -> furniture -> building read as designed.
 */
export function buildDressing(input: DressingInput): Dressing {
  const out = emptyDressing();
  const richness = input.richness ?? 1;
  const level = input.level ?? 2;

  for (const segment of input.segments) {
    const rng = mulberry32(
      hash32(`${input.seed}:${segment.axis}:${segment.x}:${segment.z}:${segment.length}`),
    );

    if (segment.cls !== "lane") {
      for (const spot of lampSpots(segment, segment.cls === "highway" ? 34 : 24)) {
        if (blocked(input, spot.x, spot.z, 1.5)) continue;
        out.lamps.push({ x: spot.x, z: spot.z, rot: spot.rotation });
      }
    }

    if (!segment.sidewalk || level < 2) continue;

    const half = roadFootprint(segment);
    const furnitureOffset = segment.width / 2 + (level >= 3 ? 3.0 : 2.2);
    const count = Math.max(2, Math.floor((segment.length / 12) * richness));

    for (let i = 0; i < count; i += 1) {
      const along = -segment.length / 2 + (segment.length / count) * (i + 0.5);
      const side = rng() > 0.5 ? 1 : -1;
      const x = segment.axis === "x" ? segment.x + along : segment.x + furnitureOffset * side;
      const z = segment.axis === "x" ? segment.z + furnitureOffset * side : segment.z + along;
      if (blocked(input, x, z, 1.8)) continue;
      if (isOnRoad(input.segments, x, z, -half * 0.35)) continue;

      const roll = rng();
      const facing = segment.axis === "x" ? (side > 0 ? Math.PI : 0) : side > 0 ? -Math.PI / 2 : Math.PI / 2;

      if (roll < 0.42 && level >= 2) {
        out.trees.push({
          x,
          z,
          rot: rng() * Math.PI * 2,
          scale: range(rng, 0.82, 1.24),
          color: pick(rng, FOLIAGE_TINTS),
        });
      } else if (roll < 0.56) {
        out.benches.push({ x, z, rot: facing });
      } else if (roll < 0.66) {
        out.bins.push({ x, z, rot: rng() * Math.PI * 2 });
      } else if (roll < 0.76 && level >= 3) {
        out.planters.push({ x, z, rot: rng() * Math.PI * 2, color: pick(rng, FOLIAGE_TINTS) });
      } else if (roll < 0.84) {
        out.utility.push({ x, z, rot: facing });
      } else if (roll < 0.9) {
        out.signs.push({ x, z, rot: facing, color: pick(rng, ["#dfe4e9", "#d8c25a", "#8fb8d8"]) });
      } else {
        for (let b = 0; b < 3; b += 1) {
          out.bollards.push({
            x: segment.axis === "x" ? x + (b - 1) * 1.6 : x,
            z: segment.axis === "x" ? z : z + (b - 1) * 1.6,
          });
        }
      }
    }

    // Kerbside parking on wider streets only.
    if (segment.cls === "main" || segment.cls === "street") {
      const bays = Math.max(1, Math.floor(segment.length / 26));
      for (let i = 0; i < bays; i += 1) {
        if (rng() > 0.62 * richness) continue;
        const along = -segment.length / 2 + (segment.length / bays) * (i + 0.5);
        const side = rng() > 0.5 ? 1 : -1;
        const lateral = segment.width / 2 - 1.35;
        const x = segment.axis === "x" ? segment.x + along : segment.x + lateral * side;
        const z = segment.axis === "x" ? segment.z + lateral * side : segment.z + along;
        if (blocked(input, x, z, 3.4)) continue;
        const rot = segment.axis === "x" ? Math.PI / 2 : 0;
        const color = pick(rng, CAR_COLORS);
        out.cars.push({ x, z, rot, color });
        for (const [wx, wz] of [
          [-0.86, 1.32],
          [0.86, 1.32],
          [-0.86, -1.32],
          [0.86, -1.32],
        ] as Array<[number, number]>) {
          const cos = Math.cos(rot);
          const sin = Math.sin(rot);
          out.wheels.push({
            x: x + wx * cos + wz * sin,
            z: z - wx * sin + wz * cos,
            rot,
          });
        }
      }
    }
  }

  return out;
}

export function mergeDressing(...parts: Dressing[]): Dressing {
  const out = emptyDressing();
  for (const part of parts) {
    for (const key of Object.keys(out) as Array<keyof Dressing>) {
      out[key].push(...part[key]);
    }
  }
  return out;
}

export function CityProps({ dressing }: { dressing: Dressing }) {
  const layers = useMemo(
    () => ({
      trees: treeLayers(),
      lamps: lampLayers(),
      benches: benchLayers(),
      bollards: bollardLayers(),
      bins: binLayers(),
      planters: planterLayers(),
      hedges: hedgeLayers(),
      utility: utilityLayers(),
      signs: signLayers(),
      cars: parkedCarLayers(),
      wheels: wheelLayers(),
      lights: trafficLightLayers(),
    }),
    [],
  );

  return (
    <group>
      <PropField layers={layers.trees} items={dressing.trees} />
      <PropField layers={layers.lamps} items={dressing.lamps} />
      <PropField layers={layers.benches} items={dressing.benches} />
      <PropField layers={layers.bollards} items={dressing.bollards} />
      <PropField layers={layers.bins} items={dressing.bins} />
      <PropField layers={layers.planters} items={dressing.planters} />
      <PropField layers={layers.hedges} items={dressing.hedges} />
      <PropField layers={layers.utility} items={dressing.utility} />
      <PropField layers={layers.signs} items={dressing.signs} />
      <PropField layers={layers.cars} items={dressing.cars} />
      <PropField layers={layers.wheels} items={dressing.wheels} />
      <PropField layers={layers.lights} items={dressing.lights} />
    </group>
  );
}
