/**
 * Districts.
 *
 * Two ideas drive this file.
 *
 * 1. Identity. Each district gets its own architectural language, palette,
 *    density and ground treatment, so arriving somewhere new reads instantly
 *    (docs/WORLD.md — districts are destinations, not decoration).
 *
 * 2. Repository buildings displace generic city. Filler blocks are culled
 *    wherever a repository plot sits, so as the player syncs more repositories
 *    their buildings literally replace the anonymous skyline. That is the
 *    clearest possible statement of "your code builds your city", and it also
 *    fixes a real bug: the persisted repository grid (rows at z = -56, -69, …)
 *    marched straight into Downtown's hard-coded towers and intersected them.
 */

import { Html } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useMemo } from "react";
import type { DistrictType } from "@nfc/types";
import type { DistrictRegion, GeneratedWorldLayout, StarterPlot } from "@nfc/world";
import { LodDecor } from "./world/Building";
import { fillerSpec, type DetailLevel } from "./world/buildingSpec";
import { box, cone, cylinder, groundPlane, quadTiled } from "./world/geometry";
import { StaticInstances, type InstanceTransform } from "./world/Instanced";
import { glow, paint, solid, surfaceMaterial } from "./world/materials";
import { DISTRICT_STYLE, NEUTRAL } from "./world/palette";
import { DISTRICT_ROADS, REPO_COLUMNS } from "./world/layout";
import { Roads } from "./world/Roads";
import { chance, mulberry32, pick, range, rangeInt } from "./world/rng";

const DISPLAY: Record<DistrictType, string> = {
  starter_town: "Starter Town",
  downtown: "Downtown",
  harbor: "Harbor",
  industrial: "Industrial",
  airport: "Airport",
  mountains: "Mountain Highway",
  ai_district: "AI District",
};

const UNLOCK_LEVEL: Record<DistrictType, number> = {
  starter_town: 1,
  downtown: 1,
  harbor: 8,
  industrial: 10,
  airport: 20,
  mountains: 35,
  ai_district: 40,
};

export function WorldDistricts({
  layout,
  repoPlots,
  rows,
}: {
  layout: GeneratedWorldLayout;
  repoPlots: StarterPlot[];
  rows: number;
}) {
  const unlocked = useMemo(
    () => new Set(layout.unlockedDistricts ?? ["starter_town", "downtown"]),
    [layout.unlockedDistricts],
  );

  const roadLevels = useMemo(() => {
    const find = (type: string) =>
      layout.roads?.find((road) => road.type === type)?.level ?? 1;
    return { main: find("main"), neighborhood: find("neighborhood") };
  }, [layout.roads]);

  return (
    <group>
      <Roads segments={DISTRICT_ROADS} levels={roadLevels} />
      {layout.districtRegions
        .filter((region) => region.type !== "starter_town")
        .map((region) => (
          <District
            key={region.type}
            region={region}
            seed={layout.seed}
            unlocked={unlocked.has(region.type)}
            repoPlots={repoPlots}
            rows={rows}
          />
        ))}
      {layout.districtRegions.map((region) =>
        region.type === "starter_town" || unlocked.has(region.type) ? null : (
          <AccessGate key={`gate-${region.type}`} region={region} />
        ),
      )}
    </group>
  );
}

function District({
  region,
  seed,
  unlocked,
  repoPlots,
  rows,
}: {
  region: DistrictRegion;
  seed: number;
  unlocked: boolean;
  repoPlots: StarterPlot[];
  rows: number;
}) {
  const [x, , z] = region.center;
  const [width, depth] = region.size;
  const style = DISTRICT_STYLE[region.type];

  return (
    <group>
      <mesh
        receiveShadow
        position={[x, 0.01, z]}
        geometry={groundPlane(width, depth, 8)}
        material={surfaceMaterial({
          kind: unlocked ? style.groundSurface : "dirt",
          color: unlocked ? style.ground : "#4b4f54",
        })}
      />
      <Html
        center
        position={[x, unlocked ? 26 : 12, z]}
        distanceFactor={38}
        style={{ pointerEvents: "none" }}
        zIndexRange={[6, 0]}
      >
        <div className={`district-label ${unlocked ? "is-open" : ""}`}>
          <span>{unlocked ? "OPEN" : `LEVEL ${UNLOCK_LEVEL[region.type]}`}</span>
          <strong>{DISPLAY[region.type]}</strong>
        </div>
      </Html>
      {unlocked ? (
        <>
          <DistrictBlocks
            region={region}
            seed={seed}
            repoPlots={repoPlots}
            rows={rows}
          />
          <DistrictCharacter region={region} seed={seed} />
        </>
      ) : (
        <LockedSilhouette region={region} seed={seed} />
      )}
    </group>
  );
}

/**
 * Locked districts read as construction sites rather than grey boxes: you can
 * see something is coming, which is what makes the unlock feel earned.
 */
function LockedSilhouette({ region, seed }: { region: DistrictRegion; seed: number }) {
  const [x, , z] = region.center;
  const shells = useMemo<InstanceTransform[]>(() => {
    const rng = mulberry32(seed ^ region.type.length * 7919);
    const items: InstanceTransform[] = [];
    for (let i = 0; i < 14; i += 1) {
      const h = range(rng, 4, 13);
      items.push({
        position: [
          x + range(rng, -region.size[0] * 0.36, region.size[0] * 0.36),
          h / 2,
          z + range(rng, -region.size[1] * 0.36, region.size[1] * 0.36),
        ],
        rotation: [0, rangeInt(rng, 0, 3) * (Math.PI / 2), 0],
        scale: [range(rng, 6, 11), h, range(rng, 6, 11)],
      });
    }
    return items;
  }, [region, seed, x, z]);

  const cranes = useMemo<InstanceTransform[]>(() => {
    const rng = mulberry32(seed ^ 0x51de);
    return Array.from({ length: 3 }, () => ({
      position: [
        x + range(rng, -region.size[0] * 0.3, region.size[0] * 0.3),
        11,
        z + range(rng, -region.size[1] * 0.3, region.size[1] * 0.3),
      ] as [number, number, number],
      rotation: [0, rng() * Math.PI, 0] as [number, number, number],
    }));
  }, [region, seed, x, z]);

  return (
    <group>
      <StaticInstances
        geometry={box(1, 1, 1)}
        material={solid({ color: "#565c62", roughness: 1 })}
        transforms={shells}
        castShadow
        receiveShadow
      />
      <StaticInstances
        geometry={cylinder(0.3, 0.42, 22, 6)}
        material={solid({ color: "#8a6a3a", roughness: 0.7, metalness: 0.3 })}
        transforms={cranes}
        castShadow
      />
      <StaticInstances
        geometry={box(16, 0.4, 0.4)}
        material={solid({ color: "#8a6a3a", roughness: 0.7, metalness: 0.3 })}
        transforms={cranes.map((crane) => ({
          ...crane,
          position: [crane.position[0] - 5, 21, crane.position[2]],
        }))}
        castShadow
      />
    </group>
  );
}

/**
 * Filler architecture on a block grid, skipping any cell occupied by a
 * repository building.
 */
function DistrictBlocks({
  region,
  seed,
  repoPlots,
  rows,
}: {
  region: DistrictRegion;
  seed: number;
  repoPlots: StarterPlot[];
  rows: number;
}) {
  const style = DISTRICT_STYLE[region.type];

  const blocks = useMemo(() => {
    const [cx, , cz] = region.center;
    const [width, depth] = region.size;
    const rng = mulberry32(seed ^ (region.type.length * 2654435761));
    const cols = Math.max(3, Math.round(width / 21));
    const lines = Math.max(3, Math.round(depth / 20));
    const stepX = width / cols;
    const stepZ = depth / lines;

    // Reserved band: the repository grid plus its service lanes.
    const repoMinX = REPO_COLUMNS[0]! - 8;
    const repoMaxX = REPO_COLUMNS[REPO_COLUMNS.length - 1]! + 8;
    const repoMinZ = -56 - rows * 13 - 8;
    const repoMaxZ = -42;

    const out: Array<{
      key: string;
      x: number;
      z: number;
      w: number;
      d: number;
      h: number;
      wall: string;
      rotation: number;
    }> = [];

    for (let col = 0; col < cols; col += 1) {
      for (let line = 0; line < lines; line += 1) {
        if (rng() > style.density) continue;
        const x = cx - width / 2 + stepX * (col + 0.5) + range(rng, -1.5, 1.5);
        const z = cz - depth / 2 + stepZ * (line + 0.5) + range(rng, -1.5, 1.5);

        if (rows > 0 && x > repoMinX && x < repoMaxX && z > repoMinZ && z < repoMaxZ) {
          continue;
        }
        if (
          repoPlots.some(
            (plot) =>
              Math.abs(plot.position[0] - x) < 11 && Math.abs(plot.position[2] - z) < 11,
          )
        ) {
          continue;
        }
        // Keep the arterials clear.
        if (DISTRICT_ROADS.some((road) => nearRoad(road, x, z, 9))) continue;

        const w = range(rng, 8, Math.min(17, stepX - 5));
        const d = range(rng, 8, Math.min(16, stepZ - 5));
        // Height falls off toward the district edges so each district has a
        // peak instead of reading as a uniform slab of towers.
        const centrality =
          1 -
          Math.min(
            1,
            Math.hypot((x - cx) / (width / 2), (z - cz) / (depth / 2)) * 0.85,
          );
        const h =
          style.heights[0] +
          (style.heights[1] - style.heights[0]) *
            (0.25 + centrality * 0.6 + rng() * 0.25);

        out.push({
          key: `${region.type}:${col}:${line}`,
          x,
          z,
          w,
          d,
          h,
          wall: pick(rng, style.walls),
          rotation: chance(rng, 0.5) ? Math.PI / 2 : 0,
        });
      }
    }
    return out;
  }, [region, seed, style, repoPlots, rows]);

  return (
    <group>
      {blocks.map((block) => (
        <BlockBuilding key={block.key} block={block} style={style} />
      ))}
    </group>
  );
}

function nearRoad(
  road: (typeof DISTRICT_ROADS)[number],
  x: number,
  z: number,
  pad: number,
): boolean {
  const halfAcross = road.width / 2 + pad;
  const halfAlong = road.length / 2 + pad;
  if (road.axis === "x") {
    return (
      Math.abs(x - road.x) < halfAlong && Math.abs(z - road.z) < halfAcross
    );
  }
  return Math.abs(x - road.x) < halfAcross && Math.abs(z - road.z) < halfAlong;
}

function BlockBuilding({
  block,
  style,
}: {
  block: {
    key: string;
    x: number;
    z: number;
    w: number;
    d: number;
    h: number;
    wall: string;
    rotation: number;
  };
  style: (typeof DISTRICT_STYLE)[DistrictType];
}) {
  const build = useMemo(
    () => (detail: DetailLevel) =>
      fillerSpec({
        key: block.key,
        width: block.w,
        depth: block.d,
        height: block.h,
        wall: block.wall,
        trim: style.trim,
        accent: style.accent,
        facade: pickFacade(style.facades, block.key),
        lit: style.lit,
        detail,
      }),
    [block, style],
  );

  return (
    <>
      <RigidBody type="fixed" colliders={false} position={[block.x, 0, block.z]}>
        <CuboidCollider args={[block.w / 2, block.h / 2, block.d / 2]} position={[0, block.h / 2, 0]} />
      </RigidBody>
      <LodDecor
        position={[block.x, 0, block.z]}
        rotation={block.rotation}
        build={build}
      />
    </>
  );
}

function pickFacade(
  options: (typeof DISTRICT_STYLE)[DistrictType]["facades"],
  key: string,
) {
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  return options[hash % options.length]!;
}

/** Per-district landmarks: the thing you drive toward. */
function DistrictCharacter({ region, seed }: { region: DistrictRegion; seed: number }) {
  const [x, , z] = region.center;
  switch (region.terrain) {
    case "coast":
      return <Harbor x={x} z={z} seed={seed} />;
    case "industrial":
      return <Industry x={x} z={z} seed={seed} />;
    case "airport":
      return <Airfield x={x} z={z} />;
    case "mountain":
      return <Mountains x={x} z={z} seed={seed} />;
    case "future":
      return <AiCore x={x} z={z} />;
    default:
      return <DowntownPlaza x={x} z={z} />;
  }
}

function Harbor({ x, z, seed }: { x: number; z: number; seed: number }) {
  const containers = useMemo<InstanceTransform[]>(() => {
    const rng = mulberry32(seed ^ 0xd0c);
    const out: InstanceTransform[] = [];
    for (let stack = 0; stack < 22; stack += 1) {
      const bx = x + range(rng, -6, 30);
      const bz = z + range(rng, -34, 34);
      const height = rangeInt(rng, 1, 3);
      for (let level = 0; level < height; level += 1) {
        out.push({
          position: [bx, 1.35 + level * 2.62, bz],
          rotation: [0, chance(rng, 0.5) ? Math.PI / 2 : 0, 0],
          scale: [1, 1, 1],
          color: pick(rng, ["#8a4a3a", "#3f6b7a", "#6a7a44", "#8a7a3a", "#4a4f5c"]),
        });
      }
    }
    return out;
  }, [x, z, seed]);

  return (
    <group>
      {/* Water plane with a low-roughness, slightly metallic surface. */}
      <mesh
        receiveShadow
        position={[x - 40, 0.05, z]}
        geometry={groundPlane(46, 96, 24)}
        material={surfaceMaterial({
          kind: "concrete",
          color: "#2c6f80",
          roughness: 0.16,
          metalness: 0.55,
        })}
      />
      <mesh
        position={[x - 40, 0.07, z]}
        geometry={groundPlane(46, 96, 24)}
        material={glow("#6fd0e0", 0.06)}
      />
      {/* Quay edge */}
      <mesh
        castShadow
        receiveShadow
        position={[x - 17, 0.8, z]}
        geometry={box(2.6, 1.6, 92)}
        material={surfaceMaterial({ kind: "concrete", color: "#8c8478" })}
      />
      <StaticInstances
        geometry={box(6, 2.6, 12)}
        material={solid({ color: "#ffffff", roughness: 0.72, metalness: 0.15 })}
        transforms={containers}
        castShadow
        receiveShadow
      />
      {[-26, 4, 32].map((dz) => (
        <group key={dz} position={[x - 12, 0, z + dz]}>
          <mesh castShadow position={[0, 11, 0]} geometry={cylinder(0.5, 0.75, 22, 8)} material={solid({ color: "#c45d38", roughness: 0.6, metalness: 0.3 })} />
          <mesh castShadow position={[-7, 22.4, 0]} geometry={box(22, 0.7, 0.7)} material={solid({ color: "#c45d38", roughness: 0.6, metalness: 0.3 })} />
          <mesh castShadow position={[-15, 19.5, 0]} geometry={box(1.6, 2.4, 1.6)} material={solid({ color: "#3a4048", roughness: 0.7 })} />
          <mesh position={[-15, 17.8, 0]} geometry={box(1.2, 0.2, 1.2)} material={solid({ color: "#ffd9a0", emissive: "#ffb347", emissiveIntensity: 2 })} />
        </group>
      ))}
    </group>
  );
}

function Industry({ x, z }: { x: number; z: number; seed: number }) {
  return (
    <group>
      {[-30, 0, 30].map((dz, i) => (
        <group key={dz} position={[x - 26, 0, z + dz]}>
          <mesh
            castShadow
            receiveShadow
            position={[0, 3.2, 0]}
            geometry={cylinder(4.2, 4.2, 6.4, 16)}
            material={surfaceMaterial({ kind: "metal", color: "#9a9488", roughness: 0.72 })}
          />
          <mesh
            castShadow
            position={[0, 6.7, 0]}
            geometry={cylinder(4.3, 4.3, 0.6, 16)}
            material={surfaceMaterial({ kind: "metal", color: "#6f6a60", roughness: 0.7 })}
          />
          <mesh
            castShadow
            position={[0, 8, 0]}
            geometry={cylinder(0.18, 0.18, 2.4, 6)}
            material={solid({ color: "#4a4f56", roughness: 0.7 })}
          />
          {i === 1 && (
            <mesh
              castShadow
              position={[9, 15, 0]}
              geometry={cylinder(1.5, 2.4, 30, 12)}
              material={surfaceMaterial({ kind: "concrete", color: "#a09488" })}
            />
          )}
        </group>
      ))}
      {/* Flare stack: the district's landmark and its night-time beacon. */}
      <group position={[x + 30, 0, z - 24]}>
        <mesh castShadow position={[0, 17, 0]} geometry={cylinder(0.5, 0.9, 34, 8)} material={solid({ color: "#8a7b62", roughness: 0.75 })} />
        <mesh position={[0, 35.4, 0]} geometry={cone(1.1, 3.4, 8)} material={solid({ color: "#ff9a3c", emissive: "#ff6a1a", emissiveIntensity: 3, roughness: 0.4 })} />
        <mesh position={[0, 35.4, 0]} geometry={cone(3.4, 8, 8)} material={glow("#ff8a3c", 0.2)} />
      </group>
    </group>
  );
}

function Airfield({ x, z }: { x: number; z: number }) {
  return (
    <group>
      <mesh
        receiveShadow
        position={[x, 0.04, z + 16]}
        geometry={groundPlane(132, 26, 12)}
        material={surfaceMaterial({ kind: "concrete", color: "#5e6268" })}
      />
      <mesh
        position={[x, 0.06, z + 16]}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={quadTiled(2.4, 132, 1, 16)}
        material={paint("dash", "#e8e4d6")}
      />
      <mesh
        castShadow
        receiveShadow
        position={[x, 5.4, z - 22]}
        geometry={box(62, 10.8, 20)}
        material={surfaceMaterial({ kind: "metal", color: "#aeb6be", roughness: 0.5 })}
      />
      <mesh
        position={[x, 6.6, z - 11.8]}
        geometry={box(48, 5, 0.3)}
        material={solid({
          color: "#cfe4f5",
          emissive: "#ffc07a",
          emissiveIntensity: 0.8,
          roughness: 0.2,
          metalness: 0.3,
        })}
      />
      {/* Control tower */}
      <group position={[x + 36, 0, z - 20]}>
        <mesh castShadow position={[0, 11, 0]} geometry={cylinder(2.2, 3, 22, 12)} material={surfaceMaterial({ kind: "concrete", color: "#b6bcc2" })} />
        <mesh castShadow position={[0, 23.5, 0]} geometry={cylinder(4.2, 3.6, 3.4, 12)} material={solid({ color: "#2e3a46", roughness: 0.2, metalness: 0.4, emissive: "#7fd4ff", emissiveIntensity: 0.5 })} />
        <mesh castShadow position={[0, 25.8, 0]} geometry={cylinder(4.4, 4.4, 0.4, 12)} material={solid({ color: "#4e565f", roughness: 0.7 })} />
      </group>
    </group>
  );
}

function Mountains({ x, z, seed }: { x: number; z: number; seed: number }) {
  const peaks = useMemo(() => {
    const rng = mulberry32(seed ^ 0x3a17);
    return Array.from({ length: 7 }, (_, i) => ({
      x: x + range(rng, -52, 52),
      z: z + range(rng, -40, 40),
      r: range(rng, 13, 24),
      h: range(rng, 24, 52),
      key: i,
    }));
  }, [x, z, seed]);

  return (
    <group>
      {peaks.map((peak) => (
        <group key={peak.key}>
          <mesh
            castShadow
            receiveShadow
            position={[peak.x, peak.h / 2, peak.z]}
            geometry={cone(peak.r, peak.h, 7)}
            material={surfaceMaterial({ kind: "dirt", color: "#6d7460", roughness: 1 })}
          />
          <mesh
            position={[peak.x, peak.h - peak.h * 0.11, peak.z]}
            geometry={cone(peak.r * 0.3, peak.h * 0.22, 7)}
            material={solid({ color: "#e4eaee", roughness: 0.85 })}
          />
        </group>
      ))}
    </group>
  );
}

function AiCore({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x, 0, z]}>
      <mesh
        receiveShadow
        position={[0, 0.03, 0]}
        geometry={groundPlane(64, 64, 8)}
        material={surfaceMaterial({ kind: "concrete", color: "#3a3f55", roughness: 0.3, metalness: 0.4 })}
      />
      <mesh
        castShadow
        position={[0, 26, 0]}
        geometry={cylinder(3.2, 7, 52, 6)}
        material={solid({
          color: "#5a6390",
          roughness: 0.22,
          metalness: 0.65,
          emissive: "#6e7cff",
          emissiveIntensity: 0.35,
        })}
      />
      {[16, 28, 40].map((y) => (
        <mesh
          key={y}
          position={[0, y, 0]}
          rotation={[Math.PI / 2, 0, 0]}
          geometry={cylinder(9 - y * 0.1, 9 - y * 0.1, 0.35, 24, true)}
          material={solid({
            color: "#9aa8ff",
            emissive: "#7f8cff",
            emissiveIntensity: 2.2,
            roughness: 0.4,
          })}
        />
      ))}
      <mesh position={[0, 53, 0]} geometry={cone(4, 9, 6)} material={glow("#8f9dff", 0.22)} />
    </group>
  );
}

function DowntownPlaza({ x, z }: { x: number; z: number }) {
  return (
    <group position={[x - 34, 0, z + 26]}>
      <mesh
        receiveShadow
        position={[0, 0.035, 0]}
        geometry={groundPlane(26, 22, 4)}
        material={surfaceMaterial({ kind: "sidewalk", color: NEUTRAL.sidewalk })}
      />
      <mesh
        castShadow
        receiveShadow
        position={[0, 0.5, 0]}
        geometry={cylinder(4.4, 4.8, 1, 20)}
        material={surfaceMaterial({ kind: "concrete", color: "#a49b90" })}
      />
      <mesh
        position={[0, 1.02, 0]}
        geometry={cylinder(4, 4, 0.14, 20)}
        material={surfaceMaterial({
          kind: "concrete",
          color: "#3f7f92",
          roughness: 0.12,
          metalness: 0.5,
        })}
      />
      <mesh
        castShadow
        position={[0, 4.6, 0]}
        geometry={cone(1.5, 8, 4)}
        material={solid({ color: "#b8c2cc", roughness: 0.35, metalness: 0.5 })}
      />
      <mesh position={[0, 4.6, 0]} geometry={cone(2.6, 10, 4)} material={glow("#a8d8ff", 0.1)} />
    </group>
  );
}

function AccessGate({ region }: { region: DistrictRegion }) {
  const gate = GATE_POSITION[region.type];
  const horizontal = Math.abs(gate[0]) < 30;
  return (
    <group position={[gate[0], 0, gate[1]]}>
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider
          args={horizontal ? [7, 1.6, 0.7] : [0.7, 1.6, 7]}
          position={[0, 1.6, 0]}
        />
      </RigidBody>
      <mesh
        castShadow
        position={[0, 1.5, 0]}
        geometry={box(horizontal ? 13 : 1.1, 1.1, horizontal ? 1.1 : 13)}
        material={solid({
          color: "#d0693f",
          emissive: "#6a2414",
          emissiveIntensity: 0.4,
          roughness: 0.6,
        })}
      />
      <mesh
        position={[0, 1.5, 0]}
        rotation={[-Math.PI / 2, 0, horizontal ? 0 : Math.PI / 2]}
        geometry={quadTiled(horizontal ? 13 : 1.1, horizontal ? 1.1 : 13, 8, 1)}
        material={paint("hatch", "#f4e6c8")}
      />
      {[-1, 1].map((side) => (
        <mesh
          key={side}
          castShadow
          position={horizontal ? [side * 7, 1.9, 0] : [0, 1.9, side * 7]}
          geometry={box(0.8, 3.8, 0.8)}
          material={solid({ color: "#3d444c", roughness: 0.8 })}
        />
      ))}
      <mesh
        position={[0, 3.4, 0]}
        geometry={box(0.5, 0.5, 0.5)}
        material={solid({ color: "#ffb066", emissive: "#ff8a2b", emissiveIntensity: 2.4 })}
      />
      <Html
        center
        position={[0, 4.6, 0]}
        distanceFactor={20}
        style={{ pointerEvents: "none" }}
        zIndexRange={[6, 0]}
      >
        <div className="access-gate-label">
          LV {UNLOCK_LEVEL[region.type]} · {DISPLAY[region.type]}
        </div>
      </Html>
    </group>
  );
}

const GATE_POSITION: Record<DistrictType, [number, number]> = {
  starter_town: [0, 0],
  downtown: [0, -55],
  harbor: [-62, -105],
  industrial: [62, -105],
  airport: [0, -166],
  mountains: [72, -220],
  ai_district: [-72, -220],
};
