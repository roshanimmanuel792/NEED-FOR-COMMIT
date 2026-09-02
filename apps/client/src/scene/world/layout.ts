/**
 * Authored street network.
 *
 * Building plots are persisted and immutable (docs/SAVE_SYSTEM.md — modify,
 * never regenerate), so the road network is designed AROUND the plots rather
 * than the other way round. The previous scene did the opposite and put the
 * town hall's collider in the middle of a crossroads and the garage on top of
 * the carriageway.
 *
 * Fixed plot positions this layout is built to serve:
 *
 *   garage       ( 0,  +8)   spawn is inside it, bay faces -Z
 *   starter_home (-12, +4)
 *   fuel_station (+18, +6)
 *   coffee_shop  ( -8,  -8)
 *   workshop     (+10,  -6)
 *   town_center  ( 0, -20)   becomes the roundabout island
 *
 * Repository plots come from packages/world generateRepositoryPlot():
 *   columns x = -34, -21, -8, 5, 18, 31   rows z = -56, -69, -82, ...
 * Buildings there are up to ~9.7m wide, which leaves no room for north-south
 * streets between columns, so the repo district is served by east-west lanes
 * between rows plus avenues flanking the whole grid.
 */

export type RoadClass = "highway" | "main" | "street" | "lane";

export interface RoadSegment {
  /** Centre of the segment. */
  x: number;
  z: number;
  /** Axis the road runs along. */
  axis: "x" | "z";
  /** Length along its axis. */
  length: number;
  /** Full carriageway width. */
  width: number;
  cls: RoadClass;
  /** Dashed centre line; false for lanes and short connectors. */
  centreLine?: boolean;
  /** Pavements and kerbs; skipped for highways and service lanes. */
  sidewalk?: boolean;
}

export interface Roundabout {
  x: number;
  z: number;
  island: number;
  outer: number;
}

export const ROUNDABOUT: Roundabout = {
  x: 0,
  z: -20,
  island: 8,
  outer: 13.5,
};

/** Half-width of the carriageway plus its pavement, for prop placement. */
export function roadFootprint(segment: RoadSegment): number {
  return segment.width / 2 + (segment.sidewalk ? 3.4 : 0.6);
}

const MAIN_W = 10;
const STREET_W = 8;

export const STARTER_ROADS: RoadSegment[] = [
  // Main Street: garage forecourt north to the roundabout.
  {
    x: 0,
    z: (4.5 + -ROUNDABOUT.outer + ROUNDABOUT.z) / 2,
    axis: "z",
    length: 4.5 - (ROUNDABOUT.z + ROUNDABOUT.outer),
    width: MAIN_W,
    cls: "main",
    centreLine: true,
    sidewalk: true,
  },
  // Main Street north of the roundabout, up to the repo district boulevard.
  {
    x: 0,
    z: (ROUNDABOUT.z - ROUNDABOUT.outer + -48) / 2,
    axis: "z",
    length: ROUNDABOUT.z - ROUNDABOUT.outer - -48,
    width: MAIN_W,
    cls: "main",
    centreLine: true,
    sidewalk: true,
  },
  // Market Street, west arm.
  {
    x: (-42 + (ROUNDABOUT.x - ROUNDABOUT.outer)) / 2,
    z: -20,
    axis: "x",
    length: ROUNDABOUT.x - ROUNDABOUT.outer - -42,
    width: STREET_W,
    cls: "street",
    centreLine: true,
    sidewalk: true,
  },
  // Market Street, east arm.
  {
    x: (42 + (ROUNDABOUT.x + ROUNDABOUT.outer)) / 2,
    z: -20,
    axis: "x",
    length: 42 - (ROUNDABOUT.x + ROUNDABOUT.outer),
    width: STREET_W,
    cls: "street",
    centreLine: true,
    sidewalk: true,
  },
  // Station Road: the junction right outside the garage, running to the fuel
  // station forecourt. Deliberately short so the first turn is easy to read.
  {
    x: 4,
    z: 1.5,
    axis: "x",
    length: 18,
    width: 7,
    cls: "street",
    centreLine: false,
    sidewalk: true,
  },
  // Home Lane: the driveway spur serving the house plot at (-12, +4).
  {
    x: -9,
    z: 4,
    axis: "x",
    length: 10,
    width: 5.5,
    cls: "lane",
    sidewalk: false,
  },
  // Workshop and coffee frontage lane linking Main Street to Market Street.
  {
    x: 13,
    z: -6,
    axis: "x",
    length: 18,
    width: 6,
    cls: "lane",
    sidewalk: false,
  },
];

/** Column centres used by packages/world generateRepositoryPlot(). */
export const REPO_COLUMNS = [-34, -21, -8, 5, 18, 31];
export const REPO_ROW_SPACING = 13;
export const REPO_FIRST_ROW = -56;

/** Avenues flanking the repository grid; the grid itself is too tight for them. */
export const REPO_AVENUE_X = [-45, 42];
export const REPO_BOULEVARD_Z = -48;

export function repoDistrictRoads(rows: number): RoadSegment[] {
  const northEdge = REPO_FIRST_ROW - Math.max(1, rows) * REPO_ROW_SPACING;
  const segments: RoadSegment[] = [
    // Boulevard across the front of the district.
    {
      x: 0,
      z: REPO_BOULEVARD_Z,
      axis: "x",
      length: 108,
      width: MAIN_W,
      cls: "main",
      centreLine: true,
      sidewalk: true,
    },
  ];

  for (const x of REPO_AVENUE_X) {
    segments.push({
      x,
      z: (REPO_BOULEVARD_Z + northEdge) / 2,
      axis: "z",
      length: REPO_BOULEVARD_Z - northEdge,
      width: STREET_W,
      cls: "street",
      centreLine: true,
      sidewalk: true,
    });
  }

  // Service lanes between building rows. Narrow by necessity: the persisted
  // 13m row pitch leaves about 6m of clear space between building faces.
  for (let row = 0; row < rows; row += 1) {
    const z = REPO_FIRST_ROW - row * REPO_ROW_SPACING - REPO_ROW_SPACING / 2;
    segments.push({
      x: -1.5,
      z,
      axis: "x",
      length: 88,
      width: 5.5,
      cls: "lane",
      sidewalk: false,
    });
  }
  return segments;
}

/** Arterials connecting the districts. Kept clear of every plot column. */
export const DISTRICT_ROADS: RoadSegment[] = [
  { x: -45, z: -150, axis: "z", length: 120, width: 12, cls: "highway", centreLine: true },
  { x: 42, z: -150, axis: "z", length: 120, width: 12, cls: "highway", centreLine: true },
  { x: -80, z: -105, axis: "x", length: 78, width: 11, cls: "highway", centreLine: true },
  { x: 80, z: -105, axis: "x", length: 78, width: 11, cls: "highway", centreLine: true },
  { x: 0, z: -152, axis: "x", length: 210, width: 11, cls: "highway", centreLine: true },
  { x: -45, z: -186, axis: "z", length: 70, width: 11, cls: "highway", centreLine: true },
  { x: 42, z: -186, axis: "z", length: 70, width: 11, cls: "highway", centreLine: true },
  { x: 0, z: -220, axis: "x", length: 230, width: 11, cls: "highway", centreLine: true },
];

export interface Rect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function segmentRect(segment: RoadSegment, pad = 0): Rect {
  const half = roadFootprint(segment) + pad;
  if (segment.axis === "x") {
    return {
      minX: segment.x - segment.length / 2 - pad,
      maxX: segment.x + segment.length / 2 + pad,
      minZ: segment.z - half,
      maxZ: segment.z + half,
    };
  }
  return {
    minX: segment.x - half,
    maxX: segment.x + half,
    minZ: segment.z - segment.length / 2 - pad,
    maxZ: segment.z + segment.length / 2 + pad,
  };
}

export function rectContains(rect: Rect, x: number, z: number): boolean {
  return x >= rect.minX && x <= rect.maxX && z >= rect.minZ && z <= rect.maxZ;
}

/** True when a point would sit on tarmac — used to keep props off the road. */
export function isOnRoad(
  segments: readonly RoadSegment[],
  x: number,
  z: number,
  pad = 0,
): boolean {
  for (const segment of segments) {
    if (rectContains(segmentRect(segment, pad), x, z)) return true;
  }
  const dx = x - ROUNDABOUT.x;
  const dz = z - ROUNDABOUT.z;
  return Math.hypot(dx, dz) < ROUNDABOUT.outer + pad;
}

export interface LampSpot {
  x: number;
  z: number;
  /** Rotation so the lamp arm reaches over the carriageway. */
  rotation: number;
}

/** Lamp posts along a segment's kerb line, spaced by road class. */
export function lampSpots(segment: RoadSegment, spacing = 22): LampSpot[] {
  if (segment.cls === "lane") return [];
  const spots: LampSpot[] = [];
  const offset = segment.width / 2 + 1.5;
  const count = Math.max(1, Math.floor(segment.length / spacing));
  const step = segment.length / count;
  for (let i = 0; i <= count; i += 1) {
    const along = -segment.length / 2 + step * i;
    // Alternate kerbs so the street lights read as staggered, not paired.
    const side = i % 2 === 0 ? 1 : -1;
    if (segment.axis === "x") {
      spots.push({
        x: segment.x + along,
        z: segment.z + offset * side,
        rotation: side > 0 ? Math.PI : 0,
      });
    } else {
      spots.push({
        x: segment.x + offset * side,
        z: segment.z + along,
        rotation: side > 0 ? Math.PI / 2 : -Math.PI / 2,
      });
    }
  }
  return spots;
}

/** How many repository rows are occupied, from the live plot list. */
export function repoRowCount(plots: ReadonlyArray<{ position: [number, number, number] }>): number {
  let deepest = 0;
  for (const plot of plots) {
    const row = Math.round((REPO_FIRST_ROW - plot.position[2]) / REPO_ROW_SPACING);
    if (row >= 0) deepest = Math.max(deepest, row + 1);
  }
  return deepest;
}
