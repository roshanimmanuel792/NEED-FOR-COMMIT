/**
 * Procedural surface + facade textures, generated once into canvases.
 *
 * Why generated rather than authored image files: the project ships no asset
 * pipeline (docs/ARCHITECTURE.md lists packages/assets as future work), and a
 * browser-first game (Design Principle 27) should not pay a multi-megabyte
 * download for wall detail. Canvas generation costs a few milliseconds at boot
 * and produces mipmapped, tileable maps.
 *
 * Facade maps are deliberately NEUTRAL grey. Colour comes from material.color,
 * so one texture set serves every palette in the city and the renderer only
 * ever binds a handful of distinct maps.
 *
 * Packing note: the "surface" map carries roughness in G and metalness in B,
 * which is exactly what three.js samples for roughnessMap/metalnessMap. One
 * upload, two material channels.
 */

import * as THREE from "three";
import { mulberry32 } from "./rng";

export type FacadeKind =
  | "office"
  | "residential"
  | "tower"
  | "industrial"
  | "warehouse";

export type SurfaceKind =
  | "concrete"
  | "asphalt"
  | "sidewalk"
  | "brick"
  | "metal"
  | "roofDeck"
  | "plaster"
  | "dirt"
  | "grass";

export interface FacadeMaps {
  map: THREE.Texture;
  emissiveMap: THREE.Texture;
  surfaceMap: THREE.Texture;
  /**
   * World-space size of one texture tile, used to derive UV repeats, plus the
   * single-floor height so volumes can be snapped to whole storeys and window
   * rows never get sliced by a slab edge.
   */
  tile: { width: number; height: number; floorHeight: number; bayWidth: number };
}

export interface SurfaceMaps {
  map: THREE.Texture;
  surfaceMap: THREE.Texture;
  tile: number;
}

const FACADE_RES = 1024;
const SURFACE_RES = 256;

/**
 * Bay and floor sizes are in metres and deliberately architectural.
 *
 * An earlier pass used ~3.5m bays, which put a 2.8m-wide pane in every bay and
 * made every building read as a box wearing glowing stripes. Real facades are
 * built on a 1.2m planning module: office bays land near 2.4m, apartment bays
 * near 2.8m, curtain-wall mullions near 2.2m. Holding that discipline is what
 * gives a building its vertical rhythm and its sense of scale from the road.
 *
 * More cells per tile also means the tile repeats less often across a wall.
 */
const FACADE_LAYOUT: Record<
  FacadeKind,
  { bays: number; floors: number; bayWidth: number; floorHeight: number }
> = {
  office: { bays: 6, floors: 4, bayWidth: 2.4, floorHeight: 3.5 },
  residential: { bays: 6, floors: 4, bayWidth: 2.8, floorHeight: 3.0 },
  tower: { bays: 8, floors: 4, bayWidth: 2.2, floorHeight: 3.6 },
  industrial: { bays: 4, floors: 2, bayWidth: 4.2, floorHeight: 4.6 },
  warehouse: { bays: 3, floors: 2, bayWidth: 5.4, floorHeight: 5.2 },
};

function createContext(size: number): CanvasRenderingContext2D {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");
  return ctx;
}

function toTexture(
  ctx: CanvasRenderingContext2D,
  colorSpace: THREE.ColorSpace,
  onDispose?: () => void,
): THREE.Texture {
  const texture = new THREE.CanvasTexture(ctx.canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = colorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  if (onDispose) texture.addEventListener("dispose", onDispose);
  return texture;
}

/** Fine-grain noise; keeps large flat surfaces from reading as plastic. */
function grain(
  ctx: CanvasRenderingContext2D,
  seed: number,
  strength: number,
  alpha = 1,
) {
  const { width, height } = ctx.canvas;
  const image = ctx.getImageData(0, 0, width, height);
  const data = image.data;
  const rng = mulberry32(seed);
  for (let i = 0; i < data.length; i += 4) {
    const n = (rng() - 0.5) * strength;
    data[i] = clamp255(data[i]! + n);
    data[i + 1] = clamp255(data[i + 1]! + n);
    data[i + 2] = clamp255(data[i + 2]! + n);
    if (alpha < 1) data[i + 3] = Math.round(data[i + 3]! * alpha);
  }
  ctx.putImageData(image, 0, 0);
}

function clamp255(value: number): number {
  return value < 0 ? 0 : value > 255 ? 255 : value;
}

/** Soft irregular staining, drawn wrapped so tiles stay seamless. */
function blotches(
  ctx: CanvasRenderingContext2D,
  seed: number,
  count: number,
  radius: [number, number],
  color: string,
  alpha: number,
) {
  const size = ctx.canvas.width;
  const rng = mulberry32(seed);
  ctx.save();
  ctx.globalAlpha = alpha;
  for (let i = 0; i < count; i += 1) {
    const x = rng() * size;
    const y = rng() * size;
    const r = radius[0] + rng() * (radius[1] - radius[0]);
    for (const [ox, oy] of WRAP_OFFSETS) {
      const gradient = ctx.createRadialGradient(
        x + ox * size,
        y + oy * size,
        0,
        x + ox * size,
        y + oy * size,
        r,
      );
      gradient.addColorStop(0, color);
      gradient.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(x + ox * size - r, y + oy * size - r, r * 2, r * 2);
    }
  }
  ctx.restore();
}

const WRAP_OFFSETS: Array<[number, number]> = [
  [0, 0],
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
];

interface WindowCell {
  x: number;
  y: number;
  w: number;
  h: number;
  bay: number;
  floor: number;
}

/**
 * Opening proportions as a fraction of one bay cell.
 *
 * These are the numbers that decide whether a wall reads as architecture or as
 * a striped box, so they are authored per facade type rather than derived:
 * punched openings for housing, banded glazing for offices, near-full-height
 * mullioned glass for towers, high clerestory strips for sheds.
 */
const OPENING: Record<FacadeKind, { x: number; y: number; w: number; h: number }> = {
  office: { x: 0.14, y: 0.26, w: 0.72, h: 0.46 },
  residential: { x: 0.26, y: 0.24, w: 0.48, h: 0.44 },
  tower: { x: 0.08, y: 0.15, w: 0.84, h: 0.62 },
  industrial: { x: 0.1, y: 0.16, w: 0.8, h: 0.26 },
  warehouse: { x: 0.12, y: 0.1, w: 0.76, h: 0.17 },
};

/** Shared window grid so albedo, emissive and roughness stay aligned. */
function windowCells(kind: FacadeKind): WindowCell[] {
  const layout = FACADE_LAYOUT[kind];
  const cellW = FACADE_RES / layout.bays;
  const cellH = FACADE_RES / layout.floors;
  const inset = OPENING[kind];
  const cells: WindowCell[] = [];

  for (let floor = 0; floor < layout.floors; floor += 1) {
    for (let bay = 0; bay < layout.bays; bay += 1) {
      cells.push({
        x: bay * cellW + cellW * inset.x,
        y: floor * cellH + cellH * inset.y,
        w: cellW * inset.w,
        h: cellH * inset.h,
        bay,
        floor,
      });
    }
  }
  return cells;
}

/** Number of glass panes across one opening — the mullion rhythm. */
function paneCount(kind: FacadeKind): number {
  switch (kind) {
    case "tower":
      return 2;
    case "office":
      return 2;
    case "residential":
      return 2;
    default:
      return 6;
  }
}

function drawFacadeAlbedo(kind: FacadeKind): CanvasRenderingContext2D {
  const ctx = createContext(FACADE_RES);
  const layout = FACADE_LAYOUT[kind];
  const cellH = FACADE_RES / layout.floors;
  const cellW = FACADE_RES / layout.bays;
  const rng = mulberry32(2200 + kind.length * 91);

  ctx.fillStyle = "#c8c8c8";
  ctx.fillRect(0, 0, FACADE_RES, FACADE_RES);

  if (kind === "industrial" || kind === "warehouse") {
    // Ribbed metal cladding: vertical corrugation reads well at distance.
    for (let x = 0; x < FACADE_RES; x += 14) {
      ctx.fillStyle = "#b9b9b9";
      ctx.fillRect(x, 0, 6, FACADE_RES);
      ctx.fillStyle = "rgba(255,255,255,0.3)";
      ctx.fillRect(x + 7, 0, 2, FACADE_RES);
    }
  } else {
    // Panel joints on a bay module: a wall is built, not extruded.
    ctx.fillStyle = "rgba(150,150,150,0.5)";
    for (let bay = 0; bay <= layout.bays; bay += 1) {
      ctx.fillRect(bay * cellW - 1, 0, 2, FACADE_RES);
    }
  }

  // Floor slab bands give buildings a horizontal reading and a sense of scale.
  for (let floor = 0; floor <= layout.floors; floor += 1) {
    const y = floor * cellH;
    ctx.fillStyle = "#b6b6b6";
    ctx.fillRect(0, y - cellH * 0.045, FACADE_RES, cellH * 0.09);
    ctx.fillStyle = "rgba(255,255,255,0.4)";
    ctx.fillRect(0, y - cellH * 0.045, FACADE_RES, 3);
    ctx.fillStyle = "rgba(70,68,64,0.25)";
    ctx.fillRect(0, y + cellH * 0.045 - 3, FACADE_RES, 3);
  }

  // Pilasters between bays add facade depth without extra geometry.
  if (kind === "office" || kind === "tower") {
    for (let bay = 0; bay <= layout.bays; bay += 1) {
      const x = bay * cellW;
      ctx.fillStyle = "#c4c4c4";
      ctx.fillRect(x - cellW * 0.045, 0, cellW * 0.09, FACADE_RES);
      ctx.fillStyle = "rgba(90,88,84,0.28)";
      ctx.fillRect(x + cellW * 0.045 - 3, 0, 3, FACADE_RES);
    }
  }

  const panes = paneCount(kind);

  for (const cell of windowCells(kind)) {
    // Reveal: a light frame around a dark opening fakes recessed glazing.
    ctx.fillStyle = "#d8d8d8";
    ctx.fillRect(cell.x - 7, cell.y - 7, cell.w + 14, cell.h + 14);
    // Head shadow — the strongest single cue that a window is set back.
    ctx.fillStyle = "rgba(40,38,36,0.55)";
    ctx.fillRect(cell.x - 3, cell.y - 3, cell.w + 6, cell.h + 6);

    /*
     * Glass is drawn as a sky reflection, not as a hole. A pane sees bright sky
     * near the top of its reveal and dark ground below, and at golden hour it
     * picks up a warm band. Without this, unlit windows read as black voids and
     * the only thing left on the wall is the lit ones — which is exactly how
     * the previous pass ended up looking like a Lite-Brite.
     */
    const glass = ctx.createLinearGradient(cell.x, cell.y, cell.x, cell.y + cell.h);
    glass.addColorStop(0, "#7f8f9e");
    glass.addColorStop(0.34, "#55636f");
    glass.addColorStop(0.52, "#6a6257");
    glass.addColorStop(1, "#2c3239");
    ctx.fillStyle = glass;
    ctx.fillRect(cell.x, cell.y, cell.w, cell.h);

    // A few panes catch the sun square-on and go bright.
    if (rng() > 0.82) {
      ctx.fillStyle = "rgba(226,214,190,0.35)";
      ctx.fillRect(cell.x, cell.y, cell.w, cell.h * 0.4);
    }

    // Mullions on the bay module.
    ctx.fillStyle = "#b4b4b4";
    for (let d = 1; d < panes; d += 1) {
      ctx.fillRect(cell.x + (cell.w / panes) * d - 2, cell.y, 3, cell.h);
    }
    if (kind === "residential" || kind === "office") {
      ctx.fillRect(cell.x, cell.y + cell.h * 0.52 - 2, cell.w, 3);
    }

    // Sill, plus the dirt it sheds down the wall. Cheap, and it is most of
    // what separates a weathered building from a plastic one.
    if (kind !== "warehouse" && kind !== "industrial") {
      ctx.fillStyle = "#dedede";
      ctx.fillRect(cell.x - 8, cell.y + cell.h + 2, cell.w + 16, 6);
      const streak = ctx.createLinearGradient(
        0,
        cell.y + cell.h + 8,
        0,
        cell.y + cell.h + 8 + cellH * 0.34,
      );
      streak.addColorStop(0, "rgba(84,80,74,0.34)");
      streak.addColorStop(1, "rgba(84,80,74,0)");
      ctx.fillStyle = streak;
      ctx.fillRect(cell.x - 4, cell.y + cell.h + 8, cell.w + 8, cellH * 0.34);
    }
  }

  blotches(ctx, 21 + kind.length, 30, [24, 110], "rgba(88,84,78,0.5)", 0.13);
  grain(ctx, 7 + kind.length * 13, 14);
  return ctx;
}

/**
 * Fraction of windows with the lights on.
 *
 * It is late afternoon, not midnight. Lighting every second window was the
 * single biggest reason the city read as a toy: at golden hour a real office
 * block shows a handful of lit floors against mostly reflective glass. Sheds
 * are barely occupied at all.
 */
const LIT_RATIO: Record<FacadeKind, number> = {
  office: 0.18,
  residential: 0.24,
  tower: 0.16,
  industrial: 0.1,
  warehouse: 0.07,
};

function drawFacadeEmissive(kind: FacadeKind): CanvasRenderingContext2D {
  const ctx = createContext(FACADE_RES);
  ctx.fillStyle = "#000000";
  ctx.fillRect(0, 0, FACADE_RES, FACADE_RES);

  const rng = mulberry32(919 + kind.length * 37);
  const ratio = LIT_RATIO[kind];
  const panes = paneCount(kind);

  for (const cell of windowCells(kind)) {
    if (rng() > ratio) continue;

    // Interiors are not uniformly bright; a little spread reads as "lived in".
    const brightness = 0.34 + rng() * 0.4;
    const level = Math.round(255 * brightness);
    const glow = ctx.createLinearGradient(cell.x, cell.y, cell.x, cell.y + cell.h);
    glow.addColorStop(0, `rgb(${level},${Math.round(level * 0.84)},${Math.round(level * 0.62)})`);
    glow.addColorStop(
      1,
      `rgb(${Math.round(level * 0.5)},${Math.round(level * 0.4)},${Math.round(level * 0.28)})`,
    );

    // Inset from the reveal: light spills from inside the room, the frame and
    // mullions stay dark. Filling the whole opening is what turned windows
    // into solid glowing rectangles.
    const pad = 3;
    ctx.fillStyle = glow;
    ctx.fillRect(cell.x + pad, cell.y + pad, cell.w - pad * 2, cell.h - pad * 2);

    ctx.fillStyle = "#000000";
    for (let d = 1; d < panes; d += 1) {
      ctx.fillRect(cell.x + (cell.w / panes) * d - 2, cell.y, 3, cell.h);
    }

    // Occasional blind/partition so lit windows are not perfect rectangles.
    if (rng() > 0.5) {
      const cut = cell.h * (0.2 + rng() * 0.4);
      ctx.fillRect(cell.x, cell.y, cell.w, cut);
    }
  }
  return ctx;
}

function drawFacadeSurface(kind: FacadeKind): CanvasRenderingContext2D {
  const ctx = createContext(FACADE_RES);
  // G = roughness, B = metalness.
  ctx.fillStyle = "rgb(0,225,0)";
  ctx.fillRect(0, 0, FACADE_RES, FACADE_RES);

  for (const cell of windowCells(kind)) {
    // Window frames: painted aluminium, semi-rough, slightly metallic.
    ctx.fillStyle = "rgb(0,130,90)";
    ctx.fillRect(cell.x - 6, cell.y - 6, cell.w + 12, cell.h + 12);
    /*
     * Glass is kept well under full metalness on purpose. A metallic surface
     * has no diffuse colour, so with no environment map in the scene it
     * renders black and the painted sky gradient in the albedo is thrown away.
     * Moderate metalness keeps the reflection cue while letting the albedo
     * carry the look.
     */
    ctx.fillStyle = "rgb(0,42,90)";
    ctx.fillRect(cell.x, cell.y, cell.w, cell.h);
  }

  grain(ctx, 313 + kind.length, 14);
  return ctx;
}

const facadeCache = new Map<FacadeKind, FacadeMaps>();

export function getFacade(kind: FacadeKind): FacadeMaps {
  const cached = facadeCache.get(kind);
  if (cached) return cached;

  const layout = FACADE_LAYOUT[kind];
  const evict = () => facadeCache.delete(kind);
  const maps: FacadeMaps = {
    map: toTexture(drawFacadeAlbedo(kind), THREE.SRGBColorSpace, evict),
    emissiveMap: toTexture(drawFacadeEmissive(kind), THREE.SRGBColorSpace, evict),
    surfaceMap: toTexture(drawFacadeSurface(kind), THREE.NoColorSpace, evict),
    tile: {
      width: layout.bays * layout.bayWidth,
      height: layout.floors * layout.floorHeight,
      floorHeight: layout.floorHeight,
      bayWidth: layout.bayWidth,
    },
  };
  facadeCache.set(kind, maps);
  return maps;
}

function drawSurfaceAlbedo(kind: SurfaceKind): CanvasRenderingContext2D {
  const ctx = createContext(SURFACE_RES);
  const S = SURFACE_RES;

  switch (kind) {
    case "asphalt": {
      ctx.fillStyle = "#8e8e8e";
      ctx.fillRect(0, 0, S, S);
      blotches(ctx, 41, 40, [10, 44], "rgba(60,60,60,0.85)", 0.3);
      blotches(ctx, 42, 22, [6, 20], "rgba(220,220,220,0.5)", 0.12);
      grain(ctx, 43, 42);
      // Patch seams: a repaired road reads as used rather than extruded.
      ctx.strokeStyle = "rgba(58,58,58,0.55)";
      ctx.lineWidth = 2;
      const rng = mulberry32(44);
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath();
        ctx.moveTo(rng() * S, 0);
        for (let y = 0; y <= S; y += 32) {
          ctx.lineTo(rng() * S, y);
        }
        ctx.stroke();
      }
      break;
    }
    case "sidewalk": {
      ctx.fillStyle = "#bdb9b2";
      ctx.fillRect(0, 0, S, S);
      // Paver joints at a walkable 1m grid once tiled.
      ctx.strokeStyle = "rgba(120,116,110,0.85)";
      ctx.lineWidth = 2;
      for (let i = 0; i <= 4; i += 1) {
        const p = (S / 4) * i;
        ctx.beginPath();
        ctx.moveTo(p, 0);
        ctx.lineTo(p, S);
        ctx.moveTo(0, p);
        ctx.lineTo(S, p);
        ctx.stroke();
      }
      blotches(ctx, 51, 30, [8, 34], "rgba(96,92,86,0.7)", 0.16);
      grain(ctx, 52, 22);
      break;
    }
    case "concrete": {
      ctx.fillStyle = "#c4c2be";
      ctx.fillRect(0, 0, S, S);
      ctx.strokeStyle = "rgba(150,147,142,0.7)";
      ctx.lineWidth = 3;
      ctx.strokeRect(0, 0, S, S);
      ctx.beginPath();
      ctx.moveTo(0, S / 2);
      ctx.lineTo(S, S / 2);
      ctx.stroke();
      blotches(ctx, 61, 26, [14, 60], "rgba(140,136,130,0.7)", 0.2);
      grain(ctx, 62, 20);
      break;
    }
    case "brick": {
      ctx.fillStyle = "#9a9a9a";
      ctx.fillRect(0, 0, S, S);
      const rows = 16;
      const rh = S / rows;
      const rng = mulberry32(71);
      for (let r = 0; r < rows; r += 1) {
        const offset = r % 2 === 0 ? 0 : S / 16;
        for (let c = 0; c < 8; c += 1) {
          const x = offset + c * (S / 8);
          const shade = 190 + Math.round(rng() * 55);
          ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
          ctx.fillRect(x + 2, r * rh + 2, S / 8 - 4, rh - 4);
        }
      }
      grain(ctx, 72, 18);
      break;
    }
    case "metal": {
      ctx.fillStyle = "#c9ccd0";
      ctx.fillRect(0, 0, S, S);
      for (let x = 0; x < S; x += 16) {
        ctx.fillStyle = "rgba(150,155,162,0.55)";
        ctx.fillRect(x, 0, 5, S);
        ctx.fillStyle = "rgba(255,255,255,0.28)";
        ctx.fillRect(x + 6, 0, 2, S);
      }
      grain(ctx, 81, 14);
      break;
    }
    case "roofDeck": {
      ctx.fillStyle = "#8d8a85";
      ctx.fillRect(0, 0, S, S);
      blotches(ctx, 91, 60, [4, 16], "rgba(60,58,55,0.8)", 0.3);
      blotches(ctx, 92, 20, [20, 60], "rgba(190,188,184,0.5)", 0.14);
      grain(ctx, 93, 46);
      ctx.strokeStyle = "rgba(70,68,65,0.6)";
      ctx.lineWidth = 3;
      for (let i = 1; i < 3; i += 1) {
        ctx.beginPath();
        ctx.moveTo(0, (S / 3) * i);
        ctx.lineTo(S, (S / 3) * i);
        ctx.stroke();
      }
      break;
    }
    case "plaster": {
      ctx.fillStyle = "#d2cec8";
      ctx.fillRect(0, 0, S, S);
      blotches(ctx, 101, 34, [16, 62], "rgba(160,155,148,0.6)", 0.18);
      grain(ctx, 102, 24);
      break;
    }
    case "dirt": {
      ctx.fillStyle = "#a89577";
      ctx.fillRect(0, 0, S, S);
      blotches(ctx, 111, 46, [12, 52], "rgba(120,102,78,0.8)", 0.3);
      blotches(ctx, 112, 26, [8, 24], "rgba(196,180,150,0.6)", 0.2);
      grain(ctx, 113, 34);
      break;
    }
    case "grass": {
      ctx.fillStyle = "#9aa878";
      ctx.fillRect(0, 0, S, S);
      blotches(ctx, 121, 40, [14, 58], "rgba(96,118,70,0.85)", 0.34);
      blotches(ctx, 122, 24, [10, 34], "rgba(178,182,126,0.7)", 0.22);
      // Short directional strokes keep large lawns from reading as flat felt.
      const rng = mulberry32(123);
      ctx.strokeStyle = "rgba(74,96,56,0.5)";
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 420; i += 1) {
        const x = rng() * S;
        const y = rng() * S;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + (rng() - 0.5) * 5, y - 3 - rng() * 4);
        ctx.stroke();
      }
      grain(ctx, 124, 30);
      break;
    }
  }
  return ctx;
}

function drawSurfaceProperties(kind: SurfaceKind): CanvasRenderingContext2D {
  const ctx = createContext(SURFACE_RES);
  const roughness: Record<SurfaceKind, number> = {
    asphalt: 232,
    sidewalk: 236,
    concrete: 226,
    brick: 240,
    metal: 150,
    roofDeck: 246,
    plaster: 234,
    dirt: 252,
    grass: 250,
  };
  const metalness: Record<SurfaceKind, number> = {
    asphalt: 0,
    sidewalk: 0,
    concrete: 0,
    brick: 0,
    metal: 190,
    roofDeck: 10,
    plaster: 0,
    dirt: 0,
    grass: 0,
  };
  ctx.fillStyle = `rgb(0,${roughness[kind]},${metalness[kind]})`;
  ctx.fillRect(0, 0, SURFACE_RES, SURFACE_RES);
  grain(ctx, 501 + kind.length * 7, 26);
  return ctx;
}

const SURFACE_TILE: Record<SurfaceKind, number> = {
  asphalt: 9,
  sidewalk: 4,
  concrete: 6,
  brick: 3,
  metal: 4,
  roofDeck: 7,
  plaster: 5,
  dirt: 12,
  grass: 14,
};

export type MarkingKind = "dash" | "zebra" | "arrow" | "hatch";

/**
 * Road markings as alpha-cutout textures on a single stretched quad.
 *
 * The alternative — one quad per painted dash — cost ~25 draw calls for a
 * 100m street. This costs one, and the dash pitch stays physically correct
 * because the repeat is baked into the geometry UVs.
 */
function drawMarking(kind: MarkingKind): CanvasRenderingContext2D {
  const ctx = createContext(128);
  const S = 128;
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = "#ffffff";

  switch (kind) {
    case "dash":
      // One tile = one dash plus its gap; V repeat sets the real-world pitch.
      ctx.fillRect(S * 0.28, 0, S * 0.44, S * 0.42);
      break;
    case "zebra":
      for (let i = 0; i < 4; i += 1) {
        ctx.fillRect(S * (0.06 + i * 0.25), 0, S * 0.13, S);
      }
      break;
    case "hatch":
      ctx.save();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 10;
      for (let i = -2; i < 6; i += 1) {
        ctx.beginPath();
        ctx.moveTo(i * 32, 0);
        ctx.lineTo(i * 32 + S, S);
        ctx.stroke();
      }
      ctx.restore();
      break;
    case "arrow": {
      ctx.beginPath();
      ctx.moveTo(S * 0.5, S * 0.08);
      ctx.lineTo(S * 0.86, S * 0.46);
      ctx.lineTo(S * 0.64, S * 0.46);
      ctx.lineTo(S * 0.64, S * 0.92);
      ctx.lineTo(S * 0.36, S * 0.92);
      ctx.lineTo(S * 0.36, S * 0.46);
      ctx.lineTo(S * 0.14, S * 0.46);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
  return ctx;
}

const markingCache = new Map<MarkingKind, THREE.Texture>();

export function getMarkingTexture(kind: MarkingKind): THREE.Texture {
  const cached = markingCache.get(kind);
  if (cached) return cached;
  const texture = toTexture(drawMarking(kind), THREE.SRGBColorSpace, () =>
    markingCache.delete(kind),
  );
  markingCache.set(kind, texture);
  return texture;
}

/**
 * Lit sign panel with text baked in.
 *
 * Rendering repository names in-scene rather than as drei <Html> keeps them out
 * of the DOM (one node per building was the old cost) and, more importantly,
 * puts the name ON the building where it belongs. Canvas text uses system fonts,
 * so there is no webfont fetch to fail offline.
 */
function drawSign(title: string, eyebrow: string): CanvasRenderingContext2D {
  const width = 512;
  const height = 160;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");

  ctx.fillStyle = "#0d1420";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "rgba(255,255,255,0.06)";
  ctx.fillRect(0, 0, width, 4);

  ctx.textAlign = "center";
  if (eyebrow) {
    ctx.fillStyle = "#9fb4d0";
    ctx.font = "600 26px ui-monospace, 'IBM Plex Mono', monospace";
    ctx.letterSpacing = "6px";
    ctx.fillText(eyebrow.toUpperCase(), width / 2, 50);
    ctx.letterSpacing = "0px";
  }

  // Shrink to fit rather than clip: repository names vary a lot in length.
  let size = 62;
  ctx.font = `700 ${size}px ui-sans-serif, 'Space Grotesk', system-ui, sans-serif`;
  while (ctx.measureText(title).width > width - 48 && size > 20) {
    size -= 3;
    ctx.font = `700 ${size}px ui-sans-serif, 'Space Grotesk', system-ui, sans-serif`;
  }
  ctx.fillStyle = "#ffffff";
  ctx.fillText(title, width / 2, eyebrow ? 118 : 100);

  return ctx;
}

const signCache = new Map<string, THREE.Texture>();

export function getSignTexture(title: string, eyebrow = ""): THREE.Texture {
  const key = `${eyebrow}|${title}`;
  const cached = signCache.get(key);
  if (cached) return cached;
  const texture = new THREE.CanvasTexture(drawSign(title, eyebrow).canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  texture.needsUpdate = true;
  texture.addEventListener("dispose", () => signCache.delete(key));
  signCache.set(key, texture);
  return texture;
}

const surfaceCache = new Map<SurfaceKind, SurfaceMaps>();

export function getSurface(kind: SurfaceKind): SurfaceMaps {
  const cached = surfaceCache.get(kind);
  if (cached) return cached;
  const evict = () => surfaceCache.delete(kind);
  const maps: SurfaceMaps = {
    map: toTexture(drawSurfaceAlbedo(kind), THREE.SRGBColorSpace, evict),
    surfaceMap: toTexture(drawSurfaceProperties(kind), THREE.NoColorSpace, evict),
    tile: SURFACE_TILE[kind],
  };
  surfaceCache.set(kind, maps);
  return maps;
}
