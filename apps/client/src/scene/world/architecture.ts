/**
 * Composable architectural elements.
 *
 * Buildings are assembled from these rather than modelled ad hoc, so the city
 * shares an architectural language: the same plinth, cornice, parapet and
 * rooftop vocabulary appears everywhere at different scales. That is what makes
 * a procedural city read as authored instead of generated.
 *
 * Local frame for every emitter: origin at ground level, centred on the
 * footprint, +Z is the street-facing side. The caller rotates the whole group.
 */

import type { FacadeKind, SurfaceKind } from "./textures";
import type { MatRef, Part, Vec3 } from "./parts";
import { FLAT } from "./parts";
import { chance, pick, range, rangeInt } from "./rng";

export interface Skin {
  wall: string;
  trim: string;
  accent: string;
  facade: FacadeKind;
  base: SurfaceKind;
  lit: number;
  glow?: string;
}

const concrete = (color: string): MatRef => ({
  m: "surface",
  kind: "concrete",
  color,
});

const metal = (color: string, roughness = 0.55): MatRef => ({
  m: "surface",
  kind: "metal",
  color,
  roughness,
  metalness: 1,
});

const roofDeck = (color: string): MatRef => ({
  m: "surface",
  kind: "roofDeck",
  color,
});

/**
 * Paved ground around a building's footprint.
 *
 * Without this a building's wall meets raw grass, which is the single clearest
 * "untextured test scene" tell — real buildings sit in a site, and the site is
 * paved. One quad per building buys the road -> sidewalk -> apron -> entrance
 * chain the world was missing, and it also hides z-fighting between the plinth
 * and whatever ground layer happens to be underneath.
 */
export function siteApron(
  width: number,
  depth: number,
  color = "#a8a298",
  margin = 1.6,
): Part[] {
  return [
    {
      t: "quad",
      size: [width + margin * 2, depth + margin * 2],
      pos: [0, 0.012, 0],
      rot: FLAT,
      mat: { m: "surface", kind: "sidewalk", color },
      cast: false,
    },
  ];
}

/**
 * Plinth: every building meets the ground on a slightly wider base. Reads as a
 * foundation and hides the seam where walls meet pavement.
 */
export function plinth(
  width: number,
  depth: number,
  skin: Skin,
  height = 0.35,
  overhang = 0.45,
): Part[] {
  return [
    {
      t: "box",
      size: [width + overhang, height, depth + overhang],
      pos: [0, height / 2, 0],
      mat: concrete(skin.trim),
      cast: true,
    },
  ];
}

/** Main walled volume with facade texturing. */
export function mass(opts: {
  width: number;
  depth: number;
  height: number;
  y: number;
  skin: Skin;
  facade?: FacadeKind;
  color?: string;
  zOffset?: number;
}): Part[] {
  return [
    {
      t: "box",
      size: [opts.width, opts.height, opts.depth],
      pos: [0, opts.y + opts.height / 2, opts.zOffset ?? 0],
      mat: {
        m: "facade",
        kind: opts.facade ?? opts.skin.facade,
        color: opts.color ?? opts.skin.wall,
        lit: opts.skin.lit,
      },
      cast: true,
    },
  ];
}

/**
 * Corner pilasters. Four thin projecting columns turn a flat box into a volume
 * with edges that catch the low sun — the cheapest real silhouette depth there is.
 */
export function pilasters(opts: {
  width: number;
  depth: number;
  height: number;
  y: number;
  color: string;
  thickness?: number;
  project?: number;
}): Part[] {
  const t = opts.thickness ?? 0.34;
  const p = opts.project ?? 0.12;
  const hx = opts.width / 2 - t / 2 + p;
  const hz = opts.depth / 2 - t / 2 + p;
  const parts: Part[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      parts.push({
        t: "box",
        size: [t, opts.height, t],
        pos: [sx * hx, opts.y + opts.height / 2, sz * hz],
        mat: concrete(opts.color),
        cast: true,
      });
    }
  }
  return parts;
}

/** Projecting horizontal band; used as a cornice, floor line or sill course. */
export function band(opts: {
  width: number;
  depth: number;
  y: number;
  color: string;
  thickness?: number;
  project?: number;
  zOffset?: number;
}): Part[] {
  const thickness = opts.thickness ?? 0.28;
  const project = opts.project ?? 0.22;
  return [
    {
      t: "box",
      size: [opts.width + project * 2, thickness, opts.depth + project * 2],
      pos: [0, opts.y + thickness / 2, opts.zOffset ?? 0],
      mat: concrete(opts.color),
      cast: true,
    },
  ];
}

/** Roof edge upstand. Without it, roofs read as a cut rather than a top. */
export function parapet(opts: {
  width: number;
  depth: number;
  y: number;
  color: string;
  height?: number;
  wall?: number;
  zOffset?: number;
}): Part[] {
  const h = opts.height ?? 0.7;
  const w = opts.wall ?? 0.28;
  const z = opts.zOffset ?? 0;
  const halfW = opts.width / 2;
  const halfD = opts.depth / 2;
  const mat = concrete(opts.color);
  return [
    { t: "box", size: [opts.width, h, w], pos: [0, opts.y + h / 2, z + halfD], mat, cast: true },
    { t: "box", size: [opts.width, h, w], pos: [0, opts.y + h / 2, z - halfD], mat, cast: true },
    { t: "box", size: [w, h, opts.depth], pos: [-halfW, opts.y + h / 2, z], mat, cast: true },
    { t: "box", size: [w, h, opts.depth], pos: [halfW, opts.y + h / 2, z], mat, cast: true },
    // Deck, so a roof seen from above is gravel rather than untextured wall.
    {
      t: "box",
      size: [opts.width, 0.12, opts.depth],
      pos: [0, opts.y + 0.06, z],
      mat: roofDeck("#8f8b84"),
      cast: false,
    },
  ];
}

/**
 * Rooftop plant. Real skylines are defined by their mechanical clutter, and it
 * is the detail players read first when looking down a street.
 */
export function roofEquipment(opts: {
  rng: () => number;
  width: number;
  depth: number;
  y: number;
  skin: Skin;
  richness?: number;
  zOffset?: number;
}): Part[] {
  const rng = opts.rng;
  const parts: Part[] = [];
  const z = opts.zOffset ?? 0;
  const limitX = Math.max(0.4, opts.width / 2 - 1.1);
  const limitZ = Math.max(0.4, opts.depth / 2 - 1.1);
  const richness = opts.richness ?? 1;
  const count = Math.min(7, Math.max(1, Math.round(richness * rangeInt(rng, 2, 4))));

  // Stair/lift overrun: the tallest roof object and the main silhouette break.
  if (opts.width > 5 && opts.depth > 5) {
    const w = range(rng, 1.7, 2.6);
    const d = range(rng, 1.6, 2.4);
    const h = range(rng, 1.9, 2.9);
    parts.push({
      t: "box",
      size: [w, h, d],
      pos: [range(rng, -limitX * 0.5, limitX * 0.5), opts.y + h / 2, z + range(rng, -limitZ * 0.5, limitZ * 0.5)],
      mat: concrete(opts.skin.trim),
      cast: true,
    });
  }

  for (let i = 0; i < count; i += 1) {
    const x = range(rng, -limitX, limitX);
    const zz = z + range(rng, -limitZ, limitZ);
    const roll = rng();
    if (roll < 0.45) {
      const w = range(rng, 1.1, 2.0);
      const h = range(rng, 0.6, 1.1);
      const d = range(rng, 0.9, 1.5);
      parts.push(
        { t: "box", size: [w, h, d], pos: [x, opts.y + h / 2, zz], mat: metal("#98a0a8"), cast: true },
        {
          t: "box",
          size: [w * 0.7, 0.1, d * 0.7],
          pos: [x, opts.y + h + 0.05, zz],
          mat: metal("#6f767e", 0.8),
          cast: false,
        },
      );
    } else if (roll < 0.72) {
      const r = range(rng, 0.45, 0.8);
      const h = range(rng, 1.1, 1.9);
      parts.push({
        t: "cyl",
        r: [r, r],
        h,
        seg: 10,
        pos: [x, opts.y + h / 2, zz],
        mat: metal("#a8afb6"),
        cast: true,
      });
    } else if (roll < 0.9) {
      const h = range(rng, 1.4, 2.6);
      parts.push({
        t: "cyl",
        r: [0.12, 0.16],
        h,
        seg: 6,
        pos: [x, opts.y + h / 2, zz],
        mat: metal("#7d848c", 0.7),
        cast: true,
      });
    } else {
      // Satellite dish on a braced mount. Previously a bare sphere on a pole,
      // which from a distance read as an object floating next to the roof.
      parts.push(
        {
          t: "box",
          size: [0.7, 0.14, 0.7],
          pos: [x, opts.y + 0.07, zz],
          mat: concrete("#8d8880"),
          cast: false,
        },
        {
          t: "cyl",
          r: [0.07, 0.09],
          h: 0.7,
          seg: 6,
          pos: [x, opts.y + 0.49, zz],
          mat: metal("#6f767e", 0.8),
          cast: false,
        },
        {
          t: "cyl",
          r: [0.52, 0.16],
          h: 0.26,
          seg: 12,
          pos: [x, opts.y + 0.95, zz],
          rot: [0.8, 0, 0],
          mat: { m: "solid", color: "#c8c4bc", roughness: 0.7 },
          cast: true,
        },
      );
    }
  }
  return parts;
}

/** Ground-floor entrance: recessed doors, canopy, and a lit soffit. */
export function entranceBay(opts: {
  width: number;
  depth: number;
  skin: Skin;
  doorHeight?: number;
  canopy?: boolean;
  steps?: boolean;
}): Part[] {
  const doorW = Math.min(3.2, Math.max(1.6, opts.width * 0.34));
  const doorH = opts.doorHeight ?? 2.4;
  const front = opts.depth / 2;
  const parts: Part[] = [
    // Recess frame
    {
      t: "box",
      size: [doorW + 0.7, doorH + 0.5, 0.22],
      pos: [0, (doorH + 0.5) / 2, front + 0.05],
      mat: concrete(opts.skin.trim),
      cast: false,
    },
    {
      t: "box",
      size: [doorW, doorH, 0.14],
      pos: [0, doorH / 2, front + 0.14],
      mat: { m: "glass", color: "#8fb6d4", opacity: 0.7, emissive: opts.skin.accent, emissiveIntensity: 0.55 },
      cast: false,
    },
    // Threshold light spill
    {
      t: "quad",
      size: [doorW + 1.4, 2.2],
      pos: [0, 0.03, front + 1.2],
      rot: FLAT,
      mat: { m: "glow", color: "#ffcf94", opacity: 0.16 },
      cast: false,
      receive: false,
    },
  ];

  if (opts.canopy !== false) {
    parts.push(
      {
        t: "box",
        size: [doorW + 1.8, 0.16, 1.4],
        pos: [0, doorH + 0.62, front + 0.6],
        mat: metal(opts.skin.accent, 0.45),
        cast: true,
      },
      {
        t: "box",
        size: [doorW + 1.4, 0.06, 1.0],
        pos: [0, doorH + 0.53, front + 0.55],
        mat: { m: "solid", color: "#ffe6bd", emissive: "#ffc98a", emissiveIntensity: 1.1, roughness: 0.4 },
        cast: false,
      },
    );
  }

  if (opts.steps) {
    for (let i = 0; i < 3; i += 1) {
      parts.push({
        t: "box",
        size: [doorW + 2.6 - i * 0.5, 0.18, 0.55],
        pos: [0, 0.09 + i * 0.18, front + 1.5 - i * 0.5],
        mat: concrete("#b5aea3"),
        cast: false,
      });
    }
  }
  return parts;
}

/** Shopfront band: glazing, bulkhead, awning and a lit sign. */
export function shopfront(opts: {
  width: number;
  depth: number;
  skin: Skin;
  height?: number;
  awning?: boolean;
}): Part[] {
  const h = opts.height ?? 3.0;
  const front = opts.depth / 2;
  const parts: Part[] = [
    {
      t: "box",
      size: [opts.width * 0.86, h * 0.62, 0.12],
      pos: [0, h * 0.42, front + 0.07],
      mat: { m: "glass", color: "#9ec8e4", opacity: 0.66, emissive: "#ffc48a", emissiveIntensity: 0.85 },
      cast: false,
    },
    // Bulkhead above the glazing carries the signage.
    {
      t: "box",
      size: [opts.width + 0.24, 0.6, opts.depth + 0.24],
      pos: [0, h - 0.3, 0],
      mat: concrete(opts.skin.trim),
      cast: true,
    },
    {
      t: "box",
      size: [opts.width * 0.5, 0.26, 0.1],
      pos: [0, h - 0.3, front + 0.16],
      mat: { m: "solid", color: opts.skin.accent, emissive: opts.skin.accent, emissiveIntensity: 1.4, roughness: 0.4 },
      cast: false,
    },
  ];

  if (opts.awning !== false) {
    parts.push(
      {
        t: "box",
        size: [opts.width * 0.9, 0.1, 1.5],
        pos: [0, h - 0.75, front + 0.75],
        rot: [-0.16, 0, 0],
        mat: { m: "solid", color: opts.skin.accent, roughness: 0.8 },
        cast: true,
      },
      {
        t: "box",
        size: [opts.width * 0.9, 0.34, 0.08],
        pos: [0, h - 0.98, front + 1.45],
        mat: { m: "solid", color: opts.skin.trim, roughness: 0.85 },
        cast: false,
      },
    );
  }
  return parts;
}

/** Stacked balconies on the street elevation. */
export function balconies(opts: {
  width: number;
  depth: number;
  fromY: number;
  floors: number;
  floorHeight: number;
  skin: Skin;
  inset?: number;
}): Part[] {
  const parts: Part[] = [];
  const front = opts.depth / 2;
  const w = opts.width * (opts.inset ?? 0.56);
  for (let i = 0; i < opts.floors; i += 1) {
    const y = opts.fromY + i * opts.floorHeight;
    parts.push(
      {
        t: "box",
        size: [w, 0.14, 1.15],
        pos: [0, y, front + 0.55],
        mat: concrete(opts.skin.trim),
        cast: true,
      },
      {
        t: "box",
        size: [w, 0.9, 0.07],
        pos: [0, y + 0.52, front + 1.1],
        mat: { m: "glass", color: "#a8c4d8", opacity: 0.4, emissive: "#000000", emissiveIntensity: 0 },
        cast: false,
      },
      {
        t: "box",
        size: [w, 0.07, 0.1],
        pos: [0, y + 0.98, front + 1.1],
        mat: metal(opts.skin.accent, 0.5),
        cast: false,
      },
    );
  }
  return parts;
}

/** Open roof terrace: railing posts plus a top rail. */
export function railing(opts: {
  width: number;
  depth: number;
  y: number;
  color: string;
  zOffset?: number;
  posts?: number;
}): Part[] {
  const z = opts.zOffset ?? 0;
  const parts: Part[] = [];
  const mat = metal(opts.color, 0.5);
  const halfD = opts.depth / 2;
  const posts = opts.posts ?? Math.max(3, Math.round(opts.width / 1.6));
  for (let i = 0; i <= posts; i += 1) {
    const x = -opts.width / 2 + (opts.width / posts) * i;
    parts.push({
      t: "box",
      size: [0.07, 0.95, 0.07],
      pos: [x, opts.y + 0.475, z + halfD],
      mat,
      cast: false,
    });
  }
  parts.push({
    t: "box",
    size: [opts.width, 0.08, 0.12],
    pos: [0, opts.y + 0.95, z + halfD],
    mat,
    cast: false,
  });
  return parts;
}

/** Illuminated crown band — the "this building is finished" signal. */
export function crownBand(opts: {
  width: number;
  depth: number;
  y: number;
  color: string;
  glowColor: string;
  intensity?: number;
}): Part[] {
  const glowColor = opts.glowColor;
  return [
    {
      t: "box",
      size: [opts.width + 0.5, 0.34, opts.depth + 0.5],
      pos: [0, opts.y, 0],
      mat: {
        m: "solid",
        color: opts.color,
        emissive: glowColor,
        emissiveIntensity: opts.intensity ?? 1.5,
        roughness: 0.4,
      },
      cast: false,
    },
    {
      t: "box",
      size: [opts.width + 1.4, 0.9, opts.depth + 1.4],
      pos: [0, opts.y, 0],
      mat: { m: "glow", color: glowColor, opacity: 0.13 },
      cast: false,
      receive: false,
    },
  ];
}

/** Mast with an aircraft-warning light. Extends the silhouette upward cheaply. */
export function mast(opts: { y: number; height: number; color: string }): Part[] {
  return [
    {
      t: "cyl",
      r: [0.06, 0.14],
      h: opts.height,
      seg: 6,
      pos: [0, opts.y + opts.height / 2, 0],
      mat: metal(opts.color, 0.5),
      cast: true,
    },
    {
      t: "sphere",
      r: 0.18,
      seg: 8,
      pos: [0, opts.y + opts.height + 0.1, 0],
      mat: { m: "solid", color: "#ff6b5a", emissive: "#ff3b26", emissiveIntensity: 2.2, roughness: 0.4 },
      cast: false,
    },
  ];
}

/** Colonnade for civic buildings. */
export function columns(opts: {
  width: number;
  depth: number;
  height: number;
  color: string;
  count?: number;
}): Part[] {
  const count = opts.count ?? 5;
  const parts: Part[] = [];
  const front = opts.depth / 2 + 0.9;
  for (let i = 0; i < count; i += 1) {
    const x = -opts.width / 2 + (opts.width / (count - 1)) * i;
    parts.push({
      t: "cyl",
      r: [0.28, 0.34],
      h: opts.height,
      seg: 10,
      pos: [x, opts.height / 2, front],
      mat: concrete(opts.color),
      cast: true,
    });
  }
  parts.push({
    t: "box",
    size: [opts.width + 1.2, 0.42, 2.2],
    pos: [0, opts.height + 0.2, front],
    mat: concrete(opts.color),
    cast: true,
  });
  return parts;
}

/**
 * Active construction dressing.
 *
 * Driven by the live construction queue, so an in-progress project is legible
 * in the world rather than only in the HUD. This is presentation only — the
 * Construction Engine remains the sole mutator of persistent state
 * (docs/SYSTEM_DESIGN.md).
 */
export function scaffolding(opts: {
  rng: () => number;
  width: number;
  depth: number;
  height: number;
  progress: number;
}): Part[] {
  const parts: Part[] = [];
  const mat = metal("#c9a227", 0.65);
  const h = Math.max(2.5, opts.height * 0.92);
  const hx = opts.width / 2 + 0.45;
  const hz = opts.depth / 2 + 0.45;

  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as Array<[number, number]>) {
    parts.push({
      t: "cyl",
      r: [0.08, 0.08],
      h,
      seg: 6,
      pos: [sx * hx, h / 2, sz * hz],
      mat,
      cast: true,
    });
  }

  const lifts = Math.max(1, Math.floor(h / 2.2));
  for (let i = 1; i <= lifts; i += 1) {
    const y = (h / (lifts + 1)) * i;
    parts.push(
      { t: "box", size: [hx * 2, 0.09, 0.09], pos: [0, y, hz], mat, cast: false },
      { t: "box", size: [hx * 2, 0.09, 0.09], pos: [0, y, -hz], mat, cast: false },
      { t: "box", size: [0.09, 0.09, hz * 2], pos: [hx, y, 0], mat, cast: false },
      { t: "box", size: [0.09, 0.09, hz * 2], pos: [-hx, y, 0], mat, cast: false },
    );
    if (chance(opts.rng, 0.5)) {
      parts.push({
        t: "box",
        size: [hx * 1.5, 0.05, 0.7],
        pos: [range(opts.rng, -hx * 0.2, hx * 0.2), y + 0.07, hz],
        mat: { m: "solid", color: "#9c7b3f", roughness: 0.95 },
        cast: false,
      });
    }
  }

  // Safety mesh on the completed portion communicates progress at a glance.
  const wrapped = Math.max(0.1, h * Math.min(1, Math.max(0.05, opts.progress)));
  parts.push({
    t: "box",
    size: [hx * 2, wrapped, hz * 2],
    pos: [0, wrapped / 2, 0],
    mat: {
      m: "solid",
      color: "#7fb8d8",
      transparent: true,
      opacity: 0.16,
      roughness: 0.9,
    },
    cast: false,
    receive: false,
  });

  // Hazard barrier ring at ground level.
  const barrier = pick(opts.rng, [4, 5, 6]);
  for (let i = 0; i < barrier; i += 1) {
    const angle = (Math.PI * 2 * i) / barrier;
    parts.push({
      t: "box",
      size: [1.6, 0.75, 0.14],
      pos: [
        Math.cos(angle) * (hx + 1.1),
        0.38,
        Math.sin(angle) * (hz + 1.1),
      ],
      rot: [0, -angle, 0],
      mat: { m: "solid", color: "#e8ab33", roughness: 0.75 },
      cast: false,
    });
  }
  return parts;
}

/** Small helper for tinting a wall colour within a controlled range. */
export function shade(hex: string, amount: number): string {
  const value = parseInt(hex.slice(1), 16);
  const r = (value >> 16) & 255;
  const g = (value >> 8) & 255;
  const b = value & 255;
  const mix = (channel: number) =>
    Math.max(0, Math.min(255, Math.round(channel + 255 * amount)));
  return `#${((mix(r) << 16) | (mix(g) << 8) | mix(b)).toString(16).padStart(6, "0")}`;
}

export type { Part, Vec3 };
