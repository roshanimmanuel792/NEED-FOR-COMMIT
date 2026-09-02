/**
 * Renders a BuildingSpec with distance LOD and explicit colliders.
 *
 * Three detail tiers are built once and swapped by THREE.LOD, so a city block
 * seen from across town costs a handful of boxes while the building you are
 * parked outside keeps its rooftop plant, balconies and signage. Hidden LOD
 * levels are skipped entirely by the renderer, so the cost is memory (shared
 * geometry, so almost none) rather than draw calls.
 *
 * Colliders live outside the LOD: physics must not change with camera distance.
 */

import { Detailed } from "@react-three/drei";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useMemo, type ReactNode } from "react";
import type { BuildingSpec, DetailLevel } from "./buildingSpec";
import { Parts } from "./parts";

export function LodBuilding({
  position,
  build,
  distances = [0, 62, 155],
  children,
}: {
  position: [number, number, number];
  build: (detail: DetailLevel) => BuildingSpec;
  distances?: [number, number, number];
  children?: ReactNode;
}) {
  const specs = useMemo(
    () => [build(0), build(1), build(2)] as const,
    [build],
  );
  const base = specs[0];

  return (
    <group position={[position[0], 0, position[2]]} rotation={[0, base.facing, 0]}>
      <RigidBody type="fixed" colliders={false}>
        {base.colliders.map((collider, index) => (
          <CuboidCollider
            key={index}
            args={[collider.size[0] / 2, collider.size[1] / 2, collider.size[2] / 2]}
            position={collider.pos}
          />
        ))}
      </RigidBody>
      <Detailed distances={distances as unknown as number[]}>
        <group>
          <Parts parts={specs[0].parts} />
        </group>
        <group>
          <Parts parts={specs[1].parts} />
        </group>
        <group>
          <Parts parts={specs[2].parts} />
        </group>
      </Detailed>
      {children}
    </group>
  );
}

/** Non-colliding decorative building, used for distant district filler. */
export function LodDecor({
  position,
  rotation = 0,
  build,
  distances = [0, 90, 200],
}: {
  position: [number, number, number];
  rotation?: number;
  build: (detail: DetailLevel) => BuildingSpec;
  distances?: [number, number, number];
}) {
  const specs = useMemo(() => [build(1), build(2), build(2)] as const, [build]);
  return (
    <group position={position} rotation={[0, rotation, 0]}>
      <Detailed distances={distances as unknown as number[]}>
        <group>
          <Parts parts={specs[0].parts} />
        </group>
        <group>
          <Parts parts={specs[1].parts} />
        </group>
        <group>
          <Parts parts={specs[2].parts} />
        </group>
      </Detailed>
    </group>
  );
}
