/**
 * Street rendering.
 *
 * Roads carry an upgrade_level in the database and the Construction Engine
 * raises it, but nothing on screen ever changed. That broke Design Principle 7
 * (Progress Should Be Visible): a player could spend Build Points on roadwork
 * and see literally nothing. Level now drives surface, markings, kerbs and
 * pavements, so a resurfaced street reads instantly from the driver's seat.
 *
 *   level 1  patched tarmac, worn paint, gravel verge
 *   level 2  resurfaced, crisp paint, kerbs and pavements
 *   level 3  fresh asphalt, full markings, wide pavements, planted verge
 */

import { useMemo } from "react";
import { groundDisc, groundPlane, groundRing, quadTiled } from "./geometry";
import { marking, paint, surfaceMaterial } from "./materials";
import { NEUTRAL } from "./palette";
import {
  ROUNDABOUT,
  type RoadClass,
  type RoadSegment,
} from "./layout";

export type RoadLevels = { main: number; neighborhood: number };

const SURFACE_Y = 0.02;
const PAINT_Y = 0.035;
const PAVEMENT_Y = 0.055;

function levelFor(cls: RoadClass, levels: RoadLevels): number {
  return cls === "lane" ? levels.neighborhood : levels.main;
}

function asphaltColor(level: number): string {
  if (level >= 3) return NEUTRAL.asphaltFresh;
  if (level >= 2) return NEUTRAL.asphalt;
  return NEUTRAL.asphaltWorn;
}

function paintColor(level: number): string {
  return level >= 2 ? "#f2ead2" : "#c9c2ac";
}

function Segment({
  segment,
  levels,
}: {
  segment: RoadSegment;
  levels: RoadLevels;
}) {
  const level = levelFor(segment.cls, levels);
  const along = segment.axis === "x" ? segment.length : segment.length;
  const across = segment.width;
  const yaw = segment.axis === "x" ? Math.PI / 2 : 0;
  const wear = level >= 2 ? 0 : 0.28;

  // Pavement widens as the street is upgraded, which is the clearest read of
  // "this got rebuilt" short of changing the buildings.
  const pavementWidth = segment.sidewalk ? (level >= 3 ? 4.2 : level >= 2 ? 3.2 : 2.2) : 0;

  return (
    <group position={[segment.x, 0, segment.z]} rotation={[0, yaw, 0]}>
      <mesh
        receiveShadow
        position={[0, SURFACE_Y, 0]}
        geometry={groundPlane(across, along, 9)}
        material={surfaceMaterial({
          kind: "asphalt",
          color: asphaltColor(level),
          roughness: level >= 3 ? 0.86 : 1,
        })}
      />

      {segment.centreLine !== false && segment.cls !== "lane" && (
        <mesh
          position={[0, PAINT_Y, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          geometry={quadTiled(0.24, along, 1, along / 8)}
          material={paint("dash", paintColor(level), wear)}
        />
      )}

      {level >= 2 &&
        [-1, 1].map((side) => (
          <mesh
            key={side}
            position={[side * (across / 2 - 0.45), PAINT_Y, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            geometry={quadTiled(0.16, along, 1, 1)}
            material={marking(paintColor(level))}
          />
        ))}

      {segment.sidewalk && (
        <>
          {[-1, 1].map((side) => (
            <group key={side}>
              {/* Kerb: the height difference is what makes a street feel built. */}
              {level >= 2 && (
                <mesh
                  castShadow
                  receiveShadow
                  position={[side * (across / 2 + 0.11), 0.075, 0]}
                  scale={[0.22, 0.15, along]}
                >
                  <boxGeometry />
                  <meshStandardMaterial color={NEUTRAL.curb} roughness={0.95} />
                </mesh>
              )}
              <mesh
                receiveShadow
                position={[
                  side * (across / 2 + 0.22 + pavementWidth / 2),
                  level >= 2 ? PAVEMENT_Y + 0.1 : PAVEMENT_Y,
                  0,
                ]}
                geometry={groundPlane(pavementWidth, along, 4)}
                material={surfaceMaterial({
                  kind: level >= 2 ? "sidewalk" : "dirt",
                  color: level >= 2 ? NEUTRAL.sidewalk : "#9d8f75",
                })}
              />
              {level >= 3 && (
                <mesh
                  receiveShadow
                  position={[
                    side * (across / 2 + 0.22 + pavementWidth + 0.9),
                    PAVEMENT_Y,
                    0,
                  ]}
                  geometry={groundPlane(1.8, along, 6)}
                  material={surfaceMaterial({ kind: "dirt", color: NEUTRAL.grassDark })}
                />
              )}
            </group>
          ))}
        </>
      )}
    </group>
  );
}

/** Zebra crossing plus stop bar, placed at street entries to the roundabout. */
function Crossing({
  position,
  rotation,
  width,
  level,
}: {
  position: [number, number, number];
  rotation: number;
  width: number;
  level: number;
}) {
  if (level < 2) return null;
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={quadTiled(width, 3.2, Math.max(1, Math.round(width / 3.2)), 1)}
        material={paint("zebra", "#efe8d6")}
      />
      <mesh
        position={[0, 0, 2.4]}
        rotation={[-Math.PI / 2, 0, 0]}
        geometry={quadTiled(width, 0.4, 1, 1)}
        material={marking("#efe8d6")}
      />
    </group>
  );
}

/**
 * The roundabout exists because the town hall's plot sits exactly on the
 * Main Street / Market Street crossing and cannot be moved. Turning that
 * conflict into a civic island is the fix that costs no persistence change.
 */
function RoundaboutRing({ level }: { level: number }) {
  const { x, z, island, outer } = ROUNDABOUT;
  return (
    <group position={[x, 0, z]}>
      <mesh
        receiveShadow
        position={[0, SURFACE_Y, 0]}
        geometry={groundRing(island, outer, 72)}
        material={surfaceMaterial({
          kind: "asphalt",
          color: asphaltColor(level),
          roughness: level >= 3 ? 0.86 : 1,
        })}
      />
      {/* Island: raised kerb, plaza surface, planted ring. */}
      <mesh
        castShadow
        receiveShadow
        position={[0, 0.09, 0]}
        geometry={groundRing(island - 0.35, island, 64)}
      >
        <meshStandardMaterial color={NEUTRAL.curb} roughness={0.95} />
      </mesh>
      <mesh
        receiveShadow
        position={[0, 0.1, 0]}
        geometry={groundDisc(island - 0.3, 56, 5)}
        material={surfaceMaterial({ kind: "sidewalk", color: "#b6b0a5" })}
      />
      <mesh
        receiveShadow
        position={[0, 0.12, 0]}
        geometry={groundRing(island - 2.6, island - 0.9, 56)}
        material={surfaceMaterial({ kind: "dirt", color: NEUTRAL.grassDark })}
      />
      {level >= 2 && (
        <mesh
          position={[0, PAINT_Y, 0]}
          geometry={groundRing(outer - 0.55, outer - 0.35, 72)}
          material={marking(paintColor(level))}
        />
      )}
    </group>
  );
}

export function Roads({
  segments,
  levels,
}: {
  segments: readonly RoadSegment[];
  levels: RoadLevels;
}) {
  const crossings = useMemo(() => {
    const { x, z, outer } = ROUNDABOUT;
    const reach = outer + 2.6;
    return [
      { position: [x, PAINT_Y, z + reach] as [number, number, number], rotation: 0, width: 10 },
      { position: [x, PAINT_Y, z - reach] as [number, number, number], rotation: 0, width: 10 },
      { position: [x - reach, PAINT_Y, z] as [number, number, number], rotation: Math.PI / 2, width: 8 },
      { position: [x + reach, PAINT_Y, z] as [number, number, number], rotation: Math.PI / 2, width: 8 },
    ];
  }, []);

  return (
    <group>
      {segments.map((segment, index) => (
        <Segment key={index} segment={segment} levels={levels} />
      ))}
      <RoundaboutRing level={levels.main} />
      {crossings.map((crossing, index) => (
        <Crossing
          key={index}
          position={crossing.position}
          rotation={crossing.rotation}
          width={crossing.width}
          level={levels.main}
        />
      ))}
    </group>
  );
}

export const ROAD_SURFACE_Y = SURFACE_Y;
export type { RoadSegment };
