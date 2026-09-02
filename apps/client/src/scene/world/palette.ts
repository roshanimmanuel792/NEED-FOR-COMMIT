/**
 * Art direction for the city.
 *
 * Time of day: late golden hour. Warm low key light, cool sky fill, long
 * shadows. That was already the scene's identity and it suits a game about
 * finishing a day's work, so it is preserved and sharpened rather than replaced.
 *
 * The governing colour rule ties visuals to the game's fantasy:
 *
 *   Generic background city   -> desaturated warm neutrals.
 *   Anything the player built -> saturated, lit, detailed.
 *
 * So a new player's world reads as muted and sparse, and a mature player's world
 * visibly gains colour and light. Progress is legible from the driver's seat
 * (docs/DESIGN_PRINCIPLES.md, Principle 7 — Progress Should Be Visible).
 */

import type { DistrictType } from "@nfc/types";
import type { FacadeKind, SurfaceKind } from "./textures";

export const SKY = {
  fog: "#d7b38f",
  fogNear: 95,
  fogFar: 440,
  sunColor: "#ffd2a1",
  sunPosition: [78, 34, 46] as [number, number, number],
  skyFill: "#8fb4de",
  groundBounce: "#5a5348",
};

export const NIGHT_WINDOW = "#ffb066";
export const LAMP_WARM = "#ffd9a3";
export const CONSTRUCTION_ACCENT = "#ffc24d";

/** Neutral fabric shared by every district. */
export const NEUTRAL = {
  asphalt: "#5f6167",
  asphaltWorn: "#6b6c70",
  asphaltFresh: "#53555c",
  sidewalk: "#b0aaa1",
  curb: "#c3bdb3",
  concrete: "#a9a296",
  concreteDark: "#7d776d",
  plaster: "#cabfae",
  roof: "#6c6862",
  steel: "#9aa1a9",
  steelDark: "#4d545c",
  timber: "#8a6b4c",
  grassLight: "#7f9155",
  grassDark: "#5f7444",
  soil: "#8a7454",
};

export interface DistrictStyle {
  /** Wall colours drawn from a controlled range, never arbitrary hues. */
  walls: readonly string[];
  trim: string;
  accent: string;
  ground: string;
  road: string;
  facades: readonly FacadeKind[];
  groundSurface: SurfaceKind;
  /** Height envelope in metres for filler architecture. */
  heights: [number, number];
  /** 0..1 — how much of the block grid gets built on. */
  density: number;
  /** Lit-window intensity; drives how alive the district looks at dusk. */
  lit: number;
}

export const DISTRICT_STYLE: Record<DistrictType, DistrictStyle> = {
  starter_town: {
    walls: ["#c9b79c", "#bda98c", "#d2c3a8", "#b09a7d", "#c7ac90"],
    trim: "#6b5a46",
    accent: "#d98b52",
    ground: "#7c8f56",
    road: NEUTRAL.asphalt,
    facades: ["residential", "office"],
    groundSurface: "sidewalk",
    heights: [5, 11],
    density: 0.55,
    lit: 0.9,
  },
  downtown: {
    walls: ["#8f9aa6", "#7d8894", "#9ba4ad", "#6f7b88", "#a4a9ae", "#88919c"],
    trim: "#3f4750",
    accent: "#6fb6d8",
    ground: "#6d7076",
    road: NEUTRAL.asphalt,
    facades: ["tower", "office"],
    groundSurface: "sidewalk",
    heights: [16, 52],
    density: 0.82,
    lit: 1.15,
  },
  harbor: {
    walls: ["#93a7a8", "#7f9496", "#a8b4ad", "#6f8688", "#9fa899"],
    trim: "#41545a",
    accent: "#3fa9a4",
    ground: "#7e8478",
    road: NEUTRAL.asphaltWorn,
    facades: ["warehouse", "industrial"],
    groundSurface: "concrete",
    heights: [7, 18],
    density: 0.6,
    lit: 0.7,
  },
  industrial: {
    walls: ["#9c8a72", "#8c7c68", "#a8977e", "#7d7266", "#94856f"],
    trim: "#4a423a",
    accent: "#c87a3a",
    ground: "#78736a",
    road: NEUTRAL.asphaltWorn,
    facades: ["industrial", "warehouse"],
    groundSurface: "concrete",
    heights: [8, 22],
    density: 0.66,
    lit: 0.6,
  },
  airport: {
    walls: ["#aab2ba", "#9aa4ad", "#b7bec4", "#8f99a3"],
    trim: "#4e565f",
    accent: "#e0b64a",
    ground: "#7b8087",
    road: NEUTRAL.asphaltFresh,
    facades: ["office", "warehouse"],
    groundSurface: "concrete",
    heights: [6, 16],
    density: 0.42,
    lit: 0.85,
  },
  mountains: {
    walls: ["#8b8f7d", "#7a806f", "#9aa08a", "#6f7566"],
    trim: "#414636",
    accent: "#8fae60",
    ground: "#617044",
    road: NEUTRAL.asphaltWorn,
    facades: ["residential"],
    groundSurface: "dirt",
    heights: [5, 12],
    density: 0.3,
    lit: 0.55,
  },
  ai_district: {
    walls: ["#5c6488", "#4e5679", "#6b7396", "#454c6d", "#5a628a"],
    trim: "#2a2f47",
    accent: "#8f7dff",
    ground: "#4a4f66",
    road: "#4a4d5c",
    facades: ["tower"],
    groundSurface: "concrete",
    heights: [22, 60],
    density: 0.5,
    lit: 1.35,
  },
};

export interface StarterStyle {
  wall: string;
  trim: string;
  accent: string;
  facade: FacadeKind;
  base: SurfaceKind;
  /** Yaw in radians; buildings must address the street, not face +Z blindly. */
  facing: number;
  label: string;
}

/**
 * Facings are authored per plot rather than derived, because the six starter
 * plots sit at fixed persisted coordinates and the street network was designed
 * around them. See Roads.tsx for the matching street layout.
 */
export const STARTER_STYLE: Record<string, StarterStyle> = {
  garage: {
    wall: "#3f6e9c",
    trim: "#20303f",
    accent: "#8cc4f0",
    facade: "industrial",
    base: "concrete",
    // The bay opening is authored on the local +Z face like every other
    // building's frontage; rotating by pi puts it back on world -Z, which is
    // where the persisted spawn point sits and where Main Street begins.
    facing: Math.PI,
    label: "Home Garage",
  },
  starter_home: {
    wall: "#c07d55",
    trim: "#6a3f28",
    accent: "#e8c096",
    facade: "residential",
    base: "brick",
    facing: Math.PI / 2,
    label: "Home",
  },
  town_center: {
    wall: "#c3b393",
    trim: "#4c5f48",
    accent: "#8fbf94",
    facade: "office",
    base: "concrete",
    facing: 0,
    label: "Town Hall",
  },
  fuel_station: {
    wall: "#cf9a45",
    trim: "#5c3c18",
    accent: "#f5cf7d",
    facade: "warehouse",
    base: "concrete",
    facing: Math.PI,
    label: "Fuel",
  },
  coffee_shop: {
    wall: "#a87250",
    trim: "#3f2a1c",
    accent: "#e0b183",
    facade: "residential",
    base: "brick",
    facing: Math.PI / 2,
    label: "Coffee",
  },
  workshop: {
    wall: "#77808c",
    trim: "#2e3540",
    accent: "#b3bcc7",
    facade: "industrial",
    base: "concrete",
    facing: -Math.PI / 2,
    label: "Workshop",
  },
};

/**
 * Repository buildings are the emotional core of the world, so they get the
 * saturated end of the palette while filler architecture stays neutral.
 */
export const REPO_PALETTES = [
  { wall: "#4a6a9c", trim: "#26344b", accent: "#7fb4f0", glow: "#89c2ff" },
  { wall: "#3f8087", trim: "#1e3d43", accent: "#68d0d4", glow: "#7fe4e8" },
  { wall: "#8a6448", trim: "#452f20", accent: "#e0a876", glow: "#ffc48f" },
  { wall: "#4d7f5c", trim: "#243f2c", accent: "#7fd39a", glow: "#96e8b4" },
  { wall: "#7a5480", trim: "#3b2740", accent: "#cf9ade", glow: "#e2acf0" },
  { wall: "#5b6396", trim: "#2c314c", accent: "#9aa6f0", glow: "#b3bcff" },
  { wall: "#96604f", trim: "#4a2b23", accent: "#eda898", glow: "#ffb9a3" },
  { wall: "#4f7796", trim: "#26394a", accent: "#8cc0e8", glow: "#a5d4f5" },
] as const;

export type RepoArchetype = "studio" | "slab" | "tower" | "courtyard";

export const REPO_ARCHETYPES: readonly RepoArchetype[] = [
  "studio",
  "slab",
  "tower",
  "courtyard",
];
