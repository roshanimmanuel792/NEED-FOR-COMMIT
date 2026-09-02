/**
 * Deterministic building composition.
 *
 * Everything here is a pure function of persisted state — plot id, building
 * kind, building level, world seed — so a visitor renders the host's city
 * identically (docs/NETWORKING.md) and a reload never reshuffles the skyline
 * (docs/SAVE_SYSTEM.md: modify, never regenerate).
 *
 * Building level is expressed as SILHOUETTE, not scale. Total height still
 * follows the original progression curve so gameplay pacing is untouched, but
 * that height is distributed into different massing at each level:
 *
 *   1  single volume, plain parapet          "a place exists here"
 *   2  articulated facade, cornice, canopy   "it got finished properly"
 *   3  setback upper storey, balconies       "it grew"
 *   4  side wing, roof terrace, plant        "it became a complex"
 *   5  third setback, lit crown, mast        "it became a landmark"
 */

import {
  balconies,
  band,
  columns,
  crownBand,
  entranceBay,
  mass,
  mast,
  parapet,
  pilasters,
  plinth,
  railing,
  roofEquipment,
  shade,
  shopfront,
  siteApron,
  type Skin,
} from "./architecture";
import { facadeTile } from "./materials";
import type { Part, Vec3 } from "./parts";
import { FLAT } from "./parts";
import { REPO_PALETTES, STARTER_STYLE } from "./palette";
import { chance, hash32, pick, range, rngFor } from "./rng";

/** 0 = full detail, 1 = mid, 2 = distant silhouette. */
export type DetailLevel = 0 | 1 | 2;

export interface Collider {
  size: Vec3;
  pos: Vec3;
}

export interface BuildingSpec {
  parts: Part[];
  colliders: Collider[];
  height: number;
  facing: number;
  accent: string;
  footprint: [number, number];
}

const clampLevel = (level: number) => Math.max(1, Math.min(5, Math.round(level)));

/** Snap a volume to whole storeys so window rows never get cut by a slab. */
function snapFloors(height: number, floorHeight: number): number {
  return Math.max(1, Math.round(height / floorHeight)) * floorHeight;
}

interface TierPlan {
  width: number;
  depth: number;
  height: number;
  y: number;
  zOffset: number;
}

/**
 * Split a total height into 1–3 stacked volumes. The setback ratios are fixed
 * rather than random: consistent proportion is what separates "designed" from
 * "generated".
 */
function planTiers(
  width: number,
  depth: number,
  totalHeight: number,
  level: number,
  floorHeight: number,
): TierPlan[] {
  const tiers: TierPlan[] = [];
  if (level <= 2) {
    tiers.push({
      width,
      depth,
      height: snapFloors(totalHeight, floorHeight),
      y: 0,
      zOffset: 0,
    });
  } else if (level <= 4) {
    const lower = snapFloors(totalHeight * 0.66, floorHeight);
    const upper = snapFloors(totalHeight - lower, floorHeight);
    tiers.push(
      { width, depth, height: lower, y: 0, zOffset: 0 },
      {
        width: width * 0.78,
        depth: depth * 0.78,
        height: upper,
        y: lower,
        zOffset: -depth * 0.07,
      },
    );
  } else {
    const lower = snapFloors(totalHeight * 0.52, floorHeight);
    const middle = snapFloors(totalHeight * 0.3, floorHeight);
    const top = snapFloors(Math.max(floorHeight, totalHeight - lower - middle), floorHeight);
    tiers.push(
      { width, depth, height: lower, y: 0, zOffset: 0 },
      {
        width: width * 0.8,
        depth: depth * 0.8,
        height: middle,
        y: lower,
        zOffset: -depth * 0.06,
      },
      {
        width: width * 0.54,
        depth: depth * 0.54,
        height: top,
        y: lower + middle,
        zOffset: -depth * 0.1,
      },
    );
  }
  return tiers;
}

interface ComposeInput {
  seedKey: string;
  width: number;
  depth: number;
  totalHeight: number;
  level: number;
  skin: Skin;
  detail: DetailLevel;
  /** Ground-floor treatment. */
  ground?: "entrance" | "shopfront" | "none";
  features?: {
    balconiesFrom?: number;
    wingFrom?: number;
    terraceFrom?: number;
    crownFrom?: number;
    mastFrom?: number;
    colonnade?: boolean;
    steps?: boolean;
  };
}

function composeBuilding(input: ComposeInput): BuildingSpec {
  const level = clampLevel(input.level);
  const rng = rngFor(input.seedKey, "massing");
  const floorHeight = facadeTile(input.skin.facade).floorHeight;
  const plinthHeight = 0.38;
  const tiers = planTiers(
    input.width,
    input.depth,
    input.totalHeight - plinthHeight,
    level,
    floorHeight,
  );

  const parts: Part[] = [];
  const colliders: Collider[] = [];
  const features = input.features ?? {};
  const full = input.detail === 0;
  const mid = input.detail <= 1;

  parts.push(...siteApron(input.width, input.depth, "#a49e94", level >= 3 ? 2.1 : 1.5));
  parts.push(...plinth(input.width, input.depth, input.skin, plinthHeight));

  let top = plinthHeight;
  tiers.forEach((tier, index) => {
    const y = plinthHeight + tier.y;
    parts.push(
      ...mass({
        width: tier.width,
        depth: tier.depth,
        height: tier.height,
        y,
        skin: input.skin,
        zOffset: tier.zOffset,
        // Upper setbacks read as slightly lighter, like weathered upper floors.
        color: index === 0 ? input.skin.wall : shade(input.skin.wall, 0.05),
      }),
    );

    if (mid && level >= 2) {
      parts.push(
        ...pilasters({
          width: tier.width,
          depth: tier.depth,
          height: tier.height,
          y,
          color: shade(input.skin.wall, -0.08),
        }),
      );
      parts.push(
        ...band({
          width: tier.width,
          depth: tier.depth,
          y: y + tier.height - 0.32,
          color: input.skin.trim,
          zOffset: tier.zOffset,
        }),
      );
    }

    top = y + tier.height;
  });

  const crown = tiers[tiers.length - 1]!;
  const crownY = plinthHeight + crown.y + crown.height;

  parts.push(
    ...parapet({
      width: crown.width,
      depth: crown.depth,
      y: crownY,
      color: input.skin.trim,
      height: level >= 2 ? 0.8 : 0.55,
      zOffset: crown.zOffset,
    }),
  );

  if (full) {
    parts.push(
      ...roofEquipment({
        rng,
        width: crown.width,
        depth: crown.depth,
        y: crownY + 0.1,
        skin: input.skin,
        richness: 0.4 + level * 0.22,
        zOffset: crown.zOffset,
      }),
    );
  }

  // Terrace on the lower tier's roof once the building steps back.
  if (full && tiers.length > 1 && level >= (features.terraceFrom ?? 4)) {
    const base = tiers[0]!;
    parts.push(
      ...railing({
        width: base.width - 0.6,
        depth: base.depth - 0.4,
        y: plinthHeight + base.height + 0.1,
        color: input.skin.accent,
      }),
    );
    for (const sx of [-1, 1]) {
      parts.push(
        {
          t: "box",
          size: [0.9, 0.6, 0.9],
          pos: [sx * (base.width / 2 - 1.2), plinthHeight + base.height + 0.4, base.depth / 2 - 0.9],
          mat: { m: "surface", kind: "concrete", color: input.skin.trim },
          cast: true,
        },
        {
          t: "ico",
          r: 0.55,
          pos: [sx * (base.width / 2 - 1.2), plinthHeight + base.height + 1.05, base.depth / 2 - 0.9],
          mat: { m: "solid", color: "#4f8a4a", roughness: 0.9, flatShading: true },
          cast: true,
        },
      );
    }
  }

  // Ground floor
  const base = tiers[0]!;
  if (mid && input.ground === "shopfront") {
    parts.push(
      ...shopfront({
        width: base.width,
        depth: base.depth,
        skin: input.skin,
        height: Math.min(3.2, base.height * 0.6),
        awning: level >= 2,
      }),
    );
  } else if (mid && input.ground !== "none") {
    parts.push(
      ...entranceBay({
        width: base.width,
        depth: base.depth,
        skin: input.skin,
        canopy: level >= 2,
        steps: features.steps && level >= 3,
      }),
    );
  }

  if (full && features.colonnade && level >= 4) {
    parts.push(
      ...columns({
        width: base.width * 0.86,
        depth: base.depth,
        height: Math.min(4.6, base.height * 0.62),
        color: shade(input.skin.wall, 0.08),
        count: 5,
      }),
    );
  }

  if (full && level >= (features.balconiesFrom ?? 3) && tiers.length > 0) {
    const floors = Math.max(1, Math.min(3, Math.floor(base.height / floorHeight) - 1));
    parts.push(
      ...balconies({
        width: base.width,
        depth: base.depth,
        fromY: plinthHeight + floorHeight,
        floors,
        floorHeight,
        skin: input.skin,
      }),
    );
  }

  // Side wing turns a building into a complex without inflating its height.
  if (level >= (features.wingFrom ?? 4)) {
    const wingW = input.width * 0.52;
    const wingD = input.depth * 0.78;
    const wingH = snapFloors(input.totalHeight * 0.42, floorHeight);
    const wingX = -(input.width / 2 + wingW / 2 - 0.35);
    parts.push(
      ...mass({
        width: wingW,
        depth: wingD,
        height: wingH,
        y: plinthHeight,
        skin: input.skin,
        color: shade(input.skin.wall, -0.05),
      }).map((part) => offsetPart(part, wingX)),
      ...parapet({
        width: wingW,
        depth: wingD,
        y: plinthHeight + wingH,
        color: input.skin.trim,
        height: 0.6,
      }).map((part) => offsetPart(part, wingX)),
    );
    if (full) {
      parts.push(
        ...roofEquipment({
          rng: rngFor(input.seedKey, "wing"),
          width: wingW,
          depth: wingD,
          y: plinthHeight + wingH + 0.1,
          skin: input.skin,
          richness: 0.6,
        }).map((part) => offsetPart(part, wingX)),
      );
    }
    colliders.push({
      size: [wingW, plinthHeight + wingH, wingD],
      pos: [wingX, (plinthHeight + wingH) / 2, 0],
    });
  }

  let height = crownY + (level >= 2 ? 0.8 : 0.55);

  if (level >= (features.crownFrom ?? 5)) {
    parts.push(
      ...crownBand({
        width: crown.width,
        depth: crown.depth,
        y: crownY + 0.45,
        color: input.skin.trim,
        glowColor: input.skin.glow ?? input.skin.accent,
        intensity: full ? 1.6 : 1.1,
      }),
    );
  }

  if (full && level >= (features.mastFrom ?? 5)) {
    const mastHeight = range(rng, 2.6, 4.2);
    parts.push(...mast({ y: height, height: mastHeight, color: input.skin.accent }));
    height += mastHeight;
  }

  colliders.unshift({
    size: [input.width, crownY, input.depth],
    pos: [0, crownY / 2, 0],
  });

  return {
    parts,
    colliders,
    height,
    facing: 0,
    accent: input.skin.accent,
    footprint: [input.width, input.depth],
  };
}

function offsetPart(part: Part, dx: number): Part {
  return { ...part, pos: [part.pos[0] + dx, part.pos[1], part.pos[2]] };
}

const STARTER_BASE: Record<
  string,
  { w: number; d: number; h: number; ground: "entrance" | "shopfront" | "none" }
> = {
  town_center: { w: 7.4, d: 6.4, h: 8.2, ground: "entrance" },
  fuel_station: { w: 5.6, d: 4.6, h: 3.4, ground: "none" },
  coffee_shop: { w: 4.9, d: 4.3, h: 3.6, ground: "shopfront" },
  workshop: { w: 5.8, d: 5.1, h: 4.0, ground: "entrance" },
  starter_home: { w: 4.7, d: 4.1, h: 3.7, ground: "entrance" },
  garage: { w: 8.4, d: 7.0, h: 3.9, ground: "none" },
};

/** Original progression curve, preserved so pacing and scale do not shift. */
function starterHeight(kind: string, level: number): number {
  const base = STARTER_BASE[kind]?.h ?? 3.7;
  return base + Math.max(0, clampLevel(level) - 1) * 1.7;
}

export function starterSkin(kind: string, level: number): Skin {
  const style = STARTER_STYLE[kind] ?? STARTER_STYLE.workshop!;
  return {
    wall: style.wall,
    trim: style.trim,
    accent: style.accent,
    facade: style.facade,
    base: style.base,
    // Lit windows ramp up with level: an upgraded building is an occupied one.
    lit: 0.35 + clampLevel(level) * 0.22,
    glow: style.accent,
  };
}

export function starterBuildingSpec(input: {
  plotId: string;
  kind: string;
  level: number;
  seed: number;
  detail: DetailLevel;
}): BuildingSpec {
  const level = clampLevel(input.level);
  const style = STARTER_STYLE[input.kind] ?? STARTER_STYLE.workshop!;
  const skin = starterSkin(input.kind, level);
  const base = STARTER_BASE[input.kind] ?? STARTER_BASE.starter_home!;
  const seedKey = `${input.seed}:${input.plotId}`;

  if (input.kind === "garage") {
    return garageSpec({ seedKey, level, skin, detail: input.detail, facing: style.facing });
  }
  if (input.kind === "fuel_station") {
    return fuelStationSpec({ seedKey, level, skin, detail: input.detail, facing: style.facing });
  }
  if (input.kind === "starter_home") {
    return homeSpec({ seedKey, level, skin, detail: input.detail, facing: style.facing });
  }

  const spec = composeBuilding({
    seedKey,
    width: base.w,
    depth: base.d,
    totalHeight: starterHeight(input.kind, level),
    level,
    skin,
    detail: input.detail,
    ground: base.ground,
    features:
      input.kind === "town_center"
        ? { colonnade: true, steps: true, balconiesFrom: 99, terraceFrom: 3, crownFrom: 4, mastFrom: 5 }
        : input.kind === "coffee_shop"
          ? { balconiesFrom: 3, wingFrom: 5, terraceFrom: 4 }
          : { balconiesFrom: 4, wingFrom: 4, terraceFrom: 3 },
  });

  if (input.kind === "town_center" && input.detail === 0 && level >= 3) {
    spec.parts.push(...clockTower(level, base.w, base.d, skin, spec.height));
  }

  if (input.detail <= 1) {
    // Named frontage: the town should read as places, not as coloured boxes.
    const signW = Math.min(base.w * 0.72, 3.8);
    const signH = signW * 0.31;
    const signY = base.ground === "shopfront" ? 3.35 : 3.6;
    spec.parts.push(
      {
        t: "box",
        size: [signW + 0.26, signH + 0.2, 0.12],
        pos: [0, signY, base.d / 2 + 0.16],
        mat: { m: "surface", kind: "metal", color: style.trim, roughness: 0.6 },
        cast: false,
      },
      {
        t: "quad",
        size: [signW, signH],
        pos: [0, signY, base.d / 2 + 0.24],
        mat: {
          m: "sign",
          text: style.label,
          glow: style.accent,
          intensity: 0.45 + level * 0.2,
        },
        cast: false,
        receive: false,
      },
    );
  }

  return { ...spec, facing: style.facing };
}

/** Civic marker so the town hall reads as the centre of the world. */
function clockTower(
  level: number,
  width: number,
  depth: number,
  skin: Skin,
  currentHeight: number,
): Part[] {
  const towerH = 2.6 + level * 0.7;
  const y = currentHeight - 0.6;
  return [
    {
      t: "box",
      size: [1.9, towerH, 1.9],
      pos: [0, y + towerH / 2, -depth * 0.1],
      mat: { m: "surface", kind: "concrete", color: shade(skin.wall, 0.06) },
      cast: true,
    },
    {
      t: "box",
      size: [2.3, 0.28, 2.3],
      pos: [0, y + towerH, -depth * 0.1],
      mat: { m: "surface", kind: "concrete", color: skin.trim },
      cast: true,
    },
    {
      t: "cyl",
      r: [0.62, 0.62],
      h: 0.16,
      seg: 16,
      pos: [0, y + towerH * 0.62, -depth * 0.1 + 0.98],
      rot: [Math.PI / 2, 0, 0],
      mat: {
        m: "solid",
        color: "#f7ecd4",
        emissive: "#ffd9a0",
        emissiveIntensity: 1.3,
        roughness: 0.4,
      },
      cast: false,
    },
    {
      t: "cone",
      r: 1.7,
      h: 2.1,
      seg: 4,
      pos: [0, y + towerH + 1.15, -depth * 0.1],
      rot: [0, Math.PI / 4, 0],
      mat: { m: "surface", kind: "metal", color: skin.trim, roughness: 0.6 },
      cast: true,
    },
    ...mast({ y: y + towerH + 2.1, height: 1.6, color: skin.accent }),
  ];
}

/**
 * The garage is the player's spawn. Three walls and an open bay on the local
 * +Z face; colliders are per-wall so the car can always drive straight out.
 */
function garageSpec(input: {
  seedKey: string;
  level: number;
  skin: Skin;
  detail: DetailLevel;
  facing: number;
}): BuildingSpec {
  const level = clampLevel(input.level);
  const w = 8.4;
  const d = 7.0;
  const h = 3.9 + (level - 1) * 0.55;
  const wallT = 0.32;
  const backZ = -d / 2 + wallT / 2;
  const full = input.detail === 0;
  const skin = input.skin;
  const parts: Part[] = [];

  const shell = { m: "surface", kind: "metal", color: skin.wall, roughness: 0.62 } as const;
  const trim = { m: "surface", kind: "concrete", color: skin.trim } as const;

  parts.push(
    // Apron the car rolls out onto.
    {
      t: "quad",
      size: [w + 3.2, d + 7],
      pos: [0, 0.015, d / 2 + 2.6],
      rot: FLAT,
      mat: { m: "surface", kind: "concrete", color: "#9c968c" },
      cast: false,
    },
    { t: "box", size: [w, h, wallT], pos: [0, h / 2, backZ], mat: shell, cast: true },
    {
      t: "box",
      size: [wallT, h, d],
      pos: [-w / 2 + wallT / 2, h / 2, 0],
      mat: shell,
      cast: true,
    },
    {
      t: "box",
      size: [wallT, h, d],
      pos: [w / 2 - wallT / 2, h / 2, 0],
      mat: shell,
      cast: true,
    },
    // Roof slab with a slight overhang so the bay mouth is framed.
    { t: "box", size: [w + 0.8, 0.38, d + 0.8], pos: [0, h + 0.19, 0], mat: trim, cast: true },
    // Header above the opening.
    {
      t: "box",
      size: [w, 0.95, wallT],
      pos: [0, h - 0.48, d / 2 - wallT / 2],
      mat: shell,
      cast: true,
    },
    // Bay lintel light strip.
    {
      t: "box",
      size: [w * 0.72, 0.13, 0.16],
      pos: [0, h - 1.02, d / 2 - 0.1],
      mat: {
        m: "solid",
        color: "#fff4d8",
        emissive: "#ffdda6",
        emissiveIntensity: 2.1,
        roughness: 0.35,
      },
      cast: false,
    },
    {
      t: "quad",
      size: [w * 1.5, 6.5],
      pos: [0, 0.03, d / 2 + 2.6],
      rot: FLAT,
      mat: { m: "glow", color: "#ffd9a0", opacity: 0.2 },
      cast: false,
      receive: false,
    },
  );

  // Floor + bay lane markings
  parts.push({
    t: "quad",
    size: [w - 0.7, d - 0.7],
    pos: [0, 0.02, 0],
    rot: FLAT,
    mat: { m: "surface", kind: "concrete", color: "#8e887e" },
    cast: false,
  });
  for (const x of [-1.75, 1.75]) {
    parts.push({
      t: "quad",
      size: [0.14, d - 1.4],
      pos: [x, 0.03, 0],
      rot: FLAT,
      mat: { m: "marking", color: "#e8d998" },
      cast: false,
    });
  }

  if (full) {
    const rng = rngFor(input.seedKey, "garage");
    parts.push(
      // Workbench
      {
        t: "box",
        size: [2.8, 0.12, 0.8],
        pos: [-w / 2 + 1.8, 0.95, backZ + 0.7],
        mat: { m: "solid", color: "#8a6b4c", roughness: 0.9 },
        cast: true,
      },
      {
        t: "box",
        size: [2.8, 0.85, 0.7],
        pos: [-w / 2 + 1.8, 0.45, backZ + 0.7],
        mat: { m: "surface", kind: "metal", color: "#5d646c", roughness: 0.7 },
        cast: false,
      },
      // Pegboard
      {
        t: "box",
        size: [2.6, 1.2, 0.06],
        pos: [-w / 2 + 1.8, 2.1, backZ + 0.2],
        mat: { m: "solid", color: "#7a4a35", roughness: 0.85 },
        cast: false,
      },
      // Tool chest
      {
        t: "box",
        size: [1.1, 1.0, 0.6],
        pos: [w / 2 - 1.3, 0.5, backZ + 0.6],
        mat: { m: "surface", kind: "metal", color: "#b8493a", roughness: 0.5 },
        cast: true,
      },
    );
    // Tyre stack
    for (let i = 0; i < 3; i += 1) {
      parts.push({
        t: "cyl",
        r: [0.5, 0.5],
        h: 0.36,
        seg: 14,
        pos: [w / 2 - 1.4, 0.2 + i * 0.37, backZ + 1.7],
        mat: { m: "solid", color: "#17191d", roughness: 0.95 },
        cast: true,
      });
    }
    // Oil stain grounds the bay in reality.
    parts.push({
      t: "quad",
      size: [1.6, 2.2],
      pos: [range(rng, -0.6, 0.6), 0.032, range(rng, -0.8, 0.8)],
      rot: FLAT,
      mat: { m: "solid", color: "#3a3630", roughness: 0.7, transparent: true, opacity: 0.5 },
      cast: false,
    });
    parts.push(
      ...roofEquipment({
        rng,
        width: w - 1.5,
        depth: d - 1.5,
        y: h + 0.38,
        skin,
        richness: 0.5 + level * 0.15,
      }),
    );
  }

  if (level >= 3) {
    parts.push(
      ...railing({ width: w - 1.2, depth: d - 0.6, y: h + 0.38, color: skin.accent }),
    );
  }
  if (level >= 4) {
    parts.push(
      // Lean-to storage bay appears as the garage is upgraded.
      {
        t: "box",
        size: [2.6, h * 0.72, d * 0.7],
        pos: [-(w / 2 + 1.3), (h * 0.72) / 2, 0],
        mat: shell,
        cast: true,
      },
      {
        t: "box",
        size: [3.0, 0.22, d * 0.78],
        pos: [-(w / 2 + 1.3), h * 0.72 + 0.11, 0],
        mat: trim,
        cast: true,
      },
    );
  }
  if (level >= 5) {
    parts.push(
      ...crownBand({
        width: w,
        depth: d,
        y: h + 0.55,
        color: skin.trim,
        glowColor: skin.accent,
        intensity: 1.4,
      }),
    );
  }

  const colliders: Collider[] = [
    { size: [w, h, wallT], pos: [0, h / 2, backZ] },
    { size: [wallT, h, d], pos: [-w / 2 + wallT / 2, h / 2, 0] },
    { size: [wallT, h, d], pos: [w / 2 - wallT / 2, h / 2, 0] },
  ];
  if (level >= 4) {
    colliders.push({
      size: [2.6, h * 0.72, d * 0.7],
      pos: [-(w / 2 + 1.3), (h * 0.72) / 2, 0],
    });
  }

  return {
    parts,
    colliders,
    height: h + 0.6,
    facing: input.facing,
    accent: skin.accent,
    footprint: [w, d],
  };
}

/** Forecourt canopy is driveable-under; only the shop and pump islands collide. */
function fuelStationSpec(input: {
  seedKey: string;
  level: number;
  skin: Skin;
  detail: DetailLevel;
  facing: number;
}): BuildingSpec {
  const level = clampLevel(input.level);
  const skin = input.skin;
  const w = 5.6;
  const d = 4.6;
  const h = 3.4 + (level - 1) * 0.9;
  const full = input.detail === 0;

  const shop = composeBuilding({
    seedKey: input.seedKey,
    width: w,
    depth: d,
    totalHeight: h,
    level,
    skin,
    detail: input.detail,
    ground: "shopfront",
    features: { balconiesFrom: 99, wingFrom: 99, terraceFrom: 99, crownFrom: 4, mastFrom: 99 },
  });

  const parts = shop.parts;
  const colliders = shop.colliders;
  const canopyZ = d / 2 + 3.4;
  const canopyW = w + 4.2;
  const pumps = level >= 3 ? 2 : 1;

  parts.push(
    {
      t: "quad",
      size: [canopyW + 2, 9],
      pos: [0, 0.016, canopyZ - 0.4],
      rot: FLAT,
      mat: { m: "surface", kind: "concrete", color: "#9a948a" },
      cast: false,
    },
    {
      t: "box",
      size: [canopyW, 0.55, 6.2],
      pos: [0, 4.9, canopyZ],
      mat: { m: "surface", kind: "metal", color: skin.wall, roughness: 0.5 },
      cast: true,
    },
    {
      t: "box",
      size: [canopyW + 0.4, 0.3, 6.6],
      pos: [0, 4.55, canopyZ],
      mat: {
        m: "solid",
        color: skin.accent,
        emissive: skin.accent,
        emissiveIntensity: 1.3,
        roughness: 0.4,
      },
      cast: false,
    },
    {
      t: "quad",
      size: [canopyW, 6.2],
      pos: [0, 0.05, canopyZ],
      rot: FLAT,
      mat: { m: "glow", color: "#ffdba8", opacity: 0.14 },
      cast: false,
      receive: false,
    },
  );

  for (const sx of [-1, 1]) {
    const x = sx * (canopyW / 2 - 0.65);
    parts.push({
      t: "box",
      size: [0.42, 4.6, 0.42],
      pos: [x, 2.3, canopyZ],
      mat: { m: "surface", kind: "metal", color: skin.trim, roughness: 0.55 },
      cast: true,
    });
    colliders.push({ size: [0.5, 4.6, 0.5], pos: [x, 2.3, canopyZ] });
  }

  for (let i = 0; i < pumps; i += 1) {
    const x = pumps === 1 ? 0 : (i === 0 ? -1 : 1) * 2.4;
    parts.push(
      {
        t: "box",
        size: [2.6, 0.22, 1.3],
        pos: [x, 0.11, canopyZ],
        mat: { m: "surface", kind: "concrete", color: "#b8b1a5" },
        cast: false,
      },
      {
        t: "box",
        size: [0.7, 1.9, 0.55],
        pos: [x, 1.05, canopyZ],
        mat: { m: "surface", kind: "metal", color: "#dfe3e7", roughness: 0.45 },
        cast: true,
      },
      {
        t: "box",
        size: [0.5, 0.42, 0.1],
        pos: [x, 1.55, canopyZ + 0.3],
        mat: {
          m: "solid",
          color: "#1b2733",
          emissive: "#59d0a0",
          emissiveIntensity: 1.1,
          roughness: 0.4,
        },
        cast: false,
      },
    );
    colliders.push({ size: [2.6, 0.9, 1.3], pos: [x, 0.45, canopyZ] });
  }

  if (full && level >= 2) {
    // Price totem: the classic roadside silhouette.
    parts.push(
      {
        t: "box",
        size: [0.35, 5.2, 0.35],
        pos: [w / 2 + 3.4, 2.6, d / 2 + 6.6],
        mat: { m: "surface", kind: "metal", color: skin.trim, roughness: 0.5 },
        cast: true,
      },
      {
        t: "box",
        size: [2.2, 2.4, 0.34],
        pos: [w / 2 + 3.4, 5.6, d / 2 + 6.6],
        mat: {
          m: "solid",
          color: skin.wall,
          emissive: skin.accent,
          emissiveIntensity: 0.9,
          roughness: 0.45,
        },
        cast: true,
      },
    );
  }

  return { ...shop, parts, colliders, facing: input.facing, height: Math.max(shop.height, 5.6) };
}

/** Pitched-roof house — the one building in town that is not a flat-roof box. */
function homeSpec(input: {
  seedKey: string;
  level: number;
  skin: Skin;
  detail: DetailLevel;
  facing: number;
}): BuildingSpec {
  const level = clampLevel(input.level);
  const skin = input.skin;
  const w = 4.7 + (level >= 4 ? 1.2 : 0);
  const d = 4.1;
  const floorHeight = facadeTile(skin.facade).floorHeight;
  const floors = level >= 4 ? 3 : level >= 2 ? 2 : 1;
  const bodyH = floors * floorHeight;
  const full = input.detail === 0;
  const parts: Part[] = [];
  const rng = rngFor(input.seedKey, "home");

  // A house gets a garden path, not a full commercial apron.
  parts.push(...siteApron(w, d, "#9d9587", 1.1));
  parts.push(...plinth(w, d, skin, 0.34, 0.5));
  parts.push(...mass({ width: w, depth: d, height: bodyH, y: 0.34, skin }));

  if (input.detail <= 1) {
    parts.push(
      ...pilasters({ width: w, depth: d, height: bodyH, y: 0.34, color: shade(skin.wall, -0.1) }),
      ...band({ width: w, depth: d, y: 0.34 + bodyH - 0.24, color: skin.trim, project: 0.3 }),
      ...entranceBay({ width: w, depth: d, skin, canopy: level >= 2, steps: true }),
    );
  }

  const roofY = 0.34 + bodyH + 0.14;
  const roofH = 1.9 + level * 0.16;
  parts.push({
    t: "cone",
    r: Math.max(w, d) * 0.74,
    h: roofH,
    seg: 4,
    pos: [0, roofY + roofH / 2, 0],
    rot: [0, Math.PI / 4, 0],
    mat: { m: "surface", kind: "roofDeck", color: skin.trim },
    cast: true,
  });

  if (full) {
    // Chimney + dormer give the roofline something to read against the sky.
    parts.push({
      t: "box",
      size: [0.7, 1.5 + level * 0.1, 0.7],
      pos: [w * 0.28, roofY + roofH * 0.6, -d * 0.18],
      mat: { m: "surface", kind: "brick", color: "#9c6a52" },
      cast: true,
    });
    if (level >= 3) {
      parts.push(
        {
          t: "box",
          size: [1.5, 1.1, 1.1],
          pos: [-w * 0.18, roofY + 0.62, d * 0.24],
          mat: { m: "facade", kind: "residential", color: skin.wall, lit: skin.lit },
          cast: true,
        },
        {
          t: "cone",
          r: 1.15,
          h: 0.7,
          seg: 4,
          pos: [-w * 0.18, roofY + 1.5, d * 0.24],
          rot: [0, Math.PI / 4, 0],
          mat: { m: "surface", kind: "roofDeck", color: skin.trim },
          cast: true,
        },
      );
    }
    // Garden fence + hedge, so the home lot reads as inhabited.
    for (let i = 0; i < 6; i += 1) {
      parts.push({
        t: "box",
        size: [0.9, 0.85, 0.08],
        pos: [-w / 2 - 0.6 + i * 1.05, 0.42, d / 2 + 2.2],
        mat: { m: "solid", color: "#c8b89c", roughness: 0.92 },
        cast: false,
      });
    }
    for (let i = 0; i < 4; i += 1) {
      parts.push({
        t: "ico",
        r: range(rng, 0.5, 0.78),
        pos: [-w / 2 + 0.4 + i * 1.3, 0.5, d / 2 + 1.3],
        mat: { m: "solid", color: i % 2 ? "#4d7f47" : "#5c8f4f", roughness: 0.95, flatShading: true },
        cast: true,
      });
    }
    if (level >= 5) {
      parts.push(
        // Solar array: the visible reward for a fully upgraded home.
        {
          t: "box",
          size: [2.6, 0.1, 1.6],
          pos: [0, roofY + roofH * 0.45, d * 0.12],
          rot: [-0.5, 0, 0],
          mat: {
            m: "solid",
            color: "#20304a",
            roughness: 0.25,
            metalness: 0.5,
            emissive: "#2d5b7a",
            emissiveIntensity: 0.35,
          },
          cast: true,
        },
      );
    }
  }

  const height = roofY + roofH;
  return {
    parts,
    colliders: [{ size: [w, height * 0.82, d], pos: [0, (height * 0.82) / 2, 0] }],
    height,
    facing: input.facing,
    accent: skin.accent,
    footprint: [w, d],
  };
}

/* ------------------------------------------------------------------ */
/* Repository buildings                                                */
/* ------------------------------------------------------------------ */

export type RepoArchetype = "studio" | "slab" | "tower" | "courtyard";

interface RepoShape {
  archetype: RepoArchetype;
  width: number;
  depth: number;
  baseHeight: number;
  growth: number;
  facade: "office" | "tower" | "residential" | "industrial";
}

/** Stable per-repository massing, derived from the immutable plot id. */
export function repoShape(plotId: string, seed: number): RepoShape {
  const h = hash32(`${seed}:${plotId}`);
  const archetype = (["studio", "slab", "tower", "courtyard"] as const)[h % 4]!;
  switch (archetype) {
    case "tower":
      return {
        archetype,
        width: 3.6 + (h % 3) * 0.5,
        depth: 3.8 + ((h >> 3) % 3) * 0.4,
        baseHeight: 7 + (h % 6) * 1.4,
        growth: 2.4,
        facade: "tower",
      };
    case "slab":
      return {
        archetype,
        width: 7.6 + (h % 3) * 0.7,
        depth: 5.2 + ((h >> 2) % 3) * 0.5,
        baseHeight: 4.4 + (h % 3) * 0.8,
        growth: 1.6,
        facade: "office",
      };
    case "courtyard":
      return {
        archetype,
        width: 4.4 + (h % 2) * 0.6,
        depth: 6.2,
        baseHeight: 5 + (h % 4) * 0.9,
        growth: 1.5,
        facade: "office",
      };
    case "studio":
    default:
      return {
        archetype,
        width: 4.0 + (h % 3) * 0.5,
        depth: 4.2 + ((h >> 3) % 3) * 0.4,
        baseHeight: 6 + (h % 4) * 1.1,
        growth: 1.5,
        facade: "residential",
      };
  }
}

export function repositoryBuildingSpec(input: {
  plotId: string;
  level: number;
  seed: number;
  detail: DetailLevel;
  name?: string | null;
}): BuildingSpec {
  const level = clampLevel(input.level);
  const shape = repoShape(input.plotId, input.seed);
  const h = hash32(`${input.seed}:${input.plotId}:palette`);
  const palette = REPO_PALETTES[h % REPO_PALETTES.length]!;
  const seedKey = `${input.seed}:${input.plotId}`;
  const rng = rngFor(seedKey, "repo");

  const skin: Skin = {
    wall: palette.wall,
    trim: palette.trim,
    accent: palette.accent,
    glow: palette.glow,
    facade: shape.facade,
    base: "concrete",
    lit: 0.55 + level * 0.28,
  };

  const totalHeight = shape.baseHeight + (level - 1) * shape.growth;

  const spec = composeBuilding({
    seedKey,
    width: shape.width,
    depth: shape.depth,
    totalHeight,
    level,
    skin,
    detail: input.detail,
    ground: shape.archetype === "slab" ? "shopfront" : "entrance",
    features: {
      balconiesFrom: shape.archetype === "studio" ? 3 : 99,
      wingFrom: shape.archetype === "courtyard" ? 3 : 4,
      terraceFrom: 3,
      crownFrom: shape.archetype === "tower" ? 4 : 5,
      mastFrom: shape.archetype === "tower" ? 4 : 5,
    },
  });

  // Facing is derived from the repo grid: buildings address the avenue between
  // the two column pairs, which is what Roads.tsx lays out.
  const facing = repoFacing(input.plotId, input.seed);

  if (input.detail === 0 && shape.archetype === "courtyard" && level >= 3) {
    // Link bridge between the main mass and its wing.
    const wingW = shape.width * 0.52;
    const bridgeY = Math.min(totalHeight * 0.55, 6.5);
    spec.parts.push({
      t: "box",
      size: [shape.width / 2 + wingW / 2, 1.5, shape.depth * 0.38],
      pos: [-(shape.width / 2 + wingW / 2) / 2, bridgeY, shape.depth * 0.16],
      mat: { m: "glass", color: palette.glow, opacity: 0.5, emissive: palette.glow, emissiveIntensity: 0.6 },
      cast: true,
    });
  }

  if (input.detail <= 1 && input.name) {
    // The repository's name lives on its facade, not on a floating DOM label.
    // "This building exists because of my repository" should be readable while
    // driving past it.
    const signW = Math.min(shape.width * 0.82, 4.4);
    const signH = signW * 0.31;
    const signY = Math.min(totalHeight * 0.72, 3.4 + level * 0.5);
    spec.parts.push(
      {
        t: "box",
        size: [signW + 0.3, signH + 0.22, 0.14],
        pos: [0, signY, shape.depth / 2 + 0.1],
        mat: { m: "surface", kind: "metal", color: palette.trim, roughness: 0.6 },
        cast: false,
      },
      {
        t: "quad",
        size: [signW, signH],
        pos: [0, signY, shape.depth / 2 + 0.19],
        mat: {
          m: "sign",
          text: input.name,
          eyebrow: "repository",
          glow: palette.glow,
          intensity: 0.5 + level * 0.22,
        },
        cast: false,
        receive: false,
      },
    );
    if (input.detail === 0) {
      spec.parts.push({
        t: "quad",
        size: [signW * 2.2, signH * 4],
        pos: [0, signY, shape.depth / 2 + 0.22],
        mat: { m: "glow", color: palette.glow, opacity: 0.07 },
        cast: false,
        receive: false,
      });
    }
  }

  if (input.detail === 0 && level >= 2) {
    // A lit doorstep marker so each repository reads as an address.
    spec.parts.push(
      {
        t: "box",
        size: [0.22, 1.5, 0.22],
        pos: [shape.width / 2 - 0.5, 0.75, shape.depth / 2 + 1.5],
        mat: { m: "surface", kind: "metal", color: palette.trim, roughness: 0.5 },
        cast: true,
      },
      {
        t: "box",
        size: [1.5, 0.6, 0.12],
        pos: [shape.width / 2 - 0.5, 1.75, shape.depth / 2 + 1.5],
        mat: {
          m: "solid",
          color: palette.trim,
          emissive: palette.glow,
          emissiveIntensity: 1.5,
          roughness: 0.4,
        },
        cast: true,
      },
      {
        t: "quad",
        size: [3.2, 3.2],
        pos: [shape.width / 2 - 0.5, 0.04, shape.depth / 2 + 1.5],
        rot: FLAT,
        mat: { m: "glow", color: palette.glow, opacity: 0.12 },
        cast: false,
        receive: false,
      },
    );
  }

  if (input.detail === 0 && chance(rng, 0.4)) {
    // Occasional rooftop signage breaks up an otherwise uniform skyline.
    const signW = Math.min(shape.width * 0.8, 3.4);
    spec.parts.push({
      t: "box",
      size: [signW, 0.9, 0.14],
      pos: [0, spec.height + 0.5, -shape.depth * 0.2],
      mat: {
        m: "solid",
        color: palette.trim,
        emissive: palette.glow,
        emissiveIntensity: 1.2,
        roughness: 0.45,
      },
      cast: true,
    });
  }

  return { ...spec, facing, accent: palette.accent };
}

/**
 * Repository plots are laid out in columns at x = -34, -21, -8, 5, 18, 31
 * (packages/world generateRepositoryPlot). Roads.tsx runs service avenues
 * between those columns, so buildings turn to face the nearest one.
 */
export function repoFacing(plotId: string, seed: number): number {
  const shape = repoShape(plotId, seed);
  // Slabs sit along the avenue; everything else addresses it head on.
  return shape.archetype === "slab" ? Math.PI / 2 : 0;
}

export function repoPalette(plotId: string, seed: number) {
  const h = hash32(`${seed}:${plotId}:palette`);
  return REPO_PALETTES[h % REPO_PALETTES.length]!;
}

/* ------------------------------------------------------------------ */
/* District filler                                                     */
/* ------------------------------------------------------------------ */

export interface FillerInput {
  key: string;
  width: number;
  depth: number;
  height: number;
  wall: string;
  trim: string;
  accent: string;
  facade: "office" | "tower" | "residential" | "industrial" | "warehouse";
  lit: number;
  detail: DetailLevel;
}

/**
 * Background architecture. Deliberately simpler and more muted than anything
 * the player built — the contrast is the point (see palette.ts).
 */
export function fillerSpec(input: FillerInput): BuildingSpec {
  const rng = rngFor(input.key, "filler");
  const skin: Skin = {
    wall: input.wall,
    trim: input.trim,
    accent: input.accent,
    facade: input.facade,
    base: "concrete",
    lit: input.lit,
  };
  const floorHeight = facadeTile(input.facade).floorHeight;
  const parts: Part[] = [];
  const stepped = input.height > 22 && chance(rng, 0.7);

  const lowerHeight = stepped
    ? snapFloors(input.height * 0.62, floorHeight)
    : snapFloors(input.height, floorHeight);

  parts.push(...siteApron(input.width, input.depth, "#9e988e", 1.3));
  parts.push(...plinth(input.width, input.depth, skin, 0.3));
  parts.push(...mass({ width: input.width, depth: input.depth, height: lowerHeight, y: 0.3, skin }));

  if (input.detail <= 1) {
    parts.push(
      ...band({
        width: input.width,
        depth: input.depth,
        y: 0.3 + lowerHeight - 0.3,
        color: input.trim,
        thickness: 0.26,
        project: 0.18,
      }),
    );
  }

  let top = 0.3 + lowerHeight;
  if (stepped) {
    const upper = snapFloors(input.height - lowerHeight, floorHeight);
    const w = input.width * 0.74;
    const d = input.depth * 0.74;
    parts.push(...mass({ width: w, depth: d, height: upper, y: top, skin, color: shade(input.wall, 0.05) }));
    top += upper;
    parts.push(...parapet({ width: w, depth: d, y: top, color: input.trim, height: 0.7 }));
    if (input.detail === 0) {
      parts.push(...roofEquipment({ rng, width: w, depth: d, y: top + 0.1, skin, richness: 0.7 }));
    }
  } else {
    parts.push(
      ...parapet({ width: input.width, depth: input.depth, y: top, color: input.trim, height: 0.7 }),
    );
    if (input.detail === 0) {
      parts.push(
        ...roofEquipment({
          rng,
          width: input.width,
          depth: input.depth,
          y: top + 0.1,
          skin,
          richness: 0.8,
        }),
      );
    }
  }

  if (input.detail === 0 && input.height > 30 && chance(rng, 0.5)) {
    parts.push(...mast({ y: top + 0.7, height: range(rng, 2.5, 5), color: input.trim }));
  }

  return {
    parts,
    colliders: [{ size: [input.width, top, input.depth], pos: [0, top / 2, 0] }],
    height: top,
    facing: 0,
    accent: input.accent,
    footprint: [input.width, input.depth],
  };
}
