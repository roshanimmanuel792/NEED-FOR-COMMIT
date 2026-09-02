/**
 * The player's world.
 *
 * Composition rules this file exists to enforce:
 *
 *  - Plot positions are persisted and immutable, so the street network is
 *    authored around them (world/layout.ts). The town hall's plot sits on the
 *    Main/Market crossing, so that crossing became a roundabout with the hall
 *    as its island.
 *  - Repository buildings are the emotional payload. They get saturated
 *    palettes, facade signage and lit windows; generic filler stays muted.
 *    Their names are painted on the building rather than floated above it in a
 *    DOM overlay, which reads as part of the world and costs nothing per frame.
 *  - Anything under construction is dressed with scaffolding, so the queue is
 *    legible from the driver's seat rather than only in the HUD.
 */

import type { GeneratedWorldLayout, StarterPlot } from "@nfc/world";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { WorldDistricts } from "./WorldDistricts";
import { LodBuilding } from "./world/Building";
import {
  repositoryBuildingSpec,
  starterBuildingSpec,
  type DetailLevel,
} from "./world/buildingSpec";
import { scaffolding } from "./world/architecture";
import { STARTER_ROADS, repoDistrictRoads, repoRowCount } from "./world/layout";
import { Parts } from "./world/parts";
import { CityProps, buildDressing, mergeDressing } from "./world/Props";
import { Roads } from "./world/Roads";
import { Terrain } from "./world/Terrain";
import { CONSTRUCTION_ACCENT } from "./world/palette";
import { rngFor } from "./world/rng";

export interface PlotConstruction {
  /** 0..1 completion of the active project targeting this plot. */
  progress: number;
}

export function StarterTown({
  layout,
  growthPlots,
  constructionPlots,
}: {
  layout: GeneratedWorldLayout;
  growthPlots?: Set<string>;
  constructionPlots?: Map<string, PlotConstruction>;
}) {
  const seed = layout.seed;

  const { starter, repos } = useMemo(() => {
    const starterPlots: StarterPlot[] = [];
    const repoPlots: StarterPlot[] = [];
    for (const plot of layout.starterPlots) {
      (plot.kind === "repository" ? repoPlots : starterPlots).push(plot);
    }
    return { starter: starterPlots, repos: repoPlots };
  }, [layout.starterPlots]);

  const roadLevels = useMemo(() => {
    const find = (type: string) =>
      layout.roads?.find((road) => road.type === type)?.level ?? 1;
    return { main: find("main"), neighborhood: find("neighborhood") };
  }, [layout.roads]);

  const rows = useMemo(() => repoRowCount(repos), [repos]);

  const segments = useMemo(
    () => (rows > 0 ? [...STARTER_ROADS, ...repoDistrictRoads(rows)] : STARTER_ROADS),
    [rows],
  );

  /** Building footprints and the spawn apron must stay free of props. */
  const keepClear = useMemo(() => {
    const zones = layout.starterPlots.map((plot) => ({
      x: plot.position[0],
      z: plot.position[2],
      radius: plot.kind === "repository" ? 6.2 : plot.kind === "garage" ? 9 : 7,
    }));
    zones.push({ x: 0, z: 6.6, radius: 11 });
    zones.push({ x: 18, z: 3, radius: 10 });
    return zones;
  }, [layout.starterPlots]);

  const dressing = useMemo(
    () =>
      mergeDressing(
        buildDressing({
          seed,
          segments: STARTER_ROADS,
          keepClear,
          richness: 1.15,
          level: roadLevels.main,
        }),
        rows > 0
          ? buildDressing({
              seed: seed ^ 0x9e37,
              segments: repoDistrictRoads(rows),
              keepClear,
              richness: 0.85,
              level: Math.max(roadLevels.main, 2),
            })
          : buildDressing({ seed, segments: [], keepClear }),
      ),
    [seed, keepClear, rows, roadLevels.main],
  );

  return (
    <group>
      <Terrain seed={seed} />
      <Roads segments={segments} levels={roadLevels} />
      <WorldDistricts layout={layout} repoPlots={repos} rows={rows} />
      <CityProps dressing={dressing} />
      <TownSquare />

      {starter.map((plot) => (
        <StarterBuilding
          key={plot.id}
          plot={plot}
          seed={seed}
          construction={constructionPlots?.get(plot.id)}
        />
      ))}

      {repos.map((plot) => (
        <RepositoryBuilding
          key={plot.id}
          plot={plot}
          seed={seed}
          construction={constructionPlots?.get(plot.id)}
        />
      ))}

      {layout.starterPlots
        .filter((plot) => growthPlots?.has(plot.id))
        .map((plot) => (
          <GrowthBeacon key={`growth-${plot.id}`} position={plot.position} />
        ))}
    </group>
  );
}

function StarterBuilding({
  plot,
  seed,
  construction,
}: {
  plot: StarterPlot;
  seed: number;
  construction?: PlotConstruction;
}) {
  const level = plot.buildingLevel ?? 1;
  const build = useMemo(
    () => (detail: DetailLevel) =>
      starterBuildingSpec({
        plotId: plot.id,
        kind: plot.kind,
        level,
        seed,
        detail,
      }),
    [plot.id, plot.kind, level, seed],
  );

  return (
    <LodBuilding position={plot.position} build={build}>
      {construction && (
        <ConstructionDressing
          plotId={plot.id}
          progress={construction.progress}
          width={7}
          depth={6}
          height={4 + level * 1.7}
        />
      )}
    </LodBuilding>
  );
}

function RepositoryBuilding({
  plot,
  seed,
  construction,
}: {
  plot: StarterPlot;
  seed: number;
  construction?: PlotConstruction;
}) {
  const level = plot.buildingLevel ?? 1;
  const name = plot.repositoryName ?? null;
  const build = useMemo(
    () => (detail: DetailLevel) =>
      repositoryBuildingSpec({
        plotId: plot.id,
        level,
        seed,
        detail,
        name,
      }),
    [plot.id, level, seed, name],
  );

  return (
    <LodBuilding position={plot.position} build={build} distances={[0, 55, 140]}>
      {construction && (
        <ConstructionDressing
          plotId={plot.id}
          progress={construction.progress}
          width={5.5}
          depth={5.5}
          height={6 + level * 2}
        />
      )}
    </LodBuilding>
  );
}

/**
 * Scaffolding around an in-progress project.
 *
 * Presentation only — the Construction Engine remains the single mutator of
 * persistent state (docs/SYSTEM_DESIGN.md). This just reads the queue.
 */
function ConstructionDressing({
  plotId,
  progress,
  width,
  depth,
  height,
}: {
  plotId: string;
  progress: number;
  width: number;
  depth: number;
  height: number;
}) {
  const parts = useMemo(
    () =>
      scaffolding({
        rng: rngFor(plotId, "scaffold"),
        width,
        depth,
        height,
        progress,
      }),
    [plotId, width, depth, height, progress],
  );
  return (
    <group>
      <Parts parts={parts} />
      <mesh position={[0, height + 2.2, 0]}>
        <sphereGeometry args={[0.22, 8, 8]} />
        <meshStandardMaterial
          color={CONSTRUCTION_ACCENT}
          emissive={CONSTRUCTION_ACCENT}
          emissiveIntensity={2.4}
        />
      </mesh>
    </group>
  );
}

/** Roundabout island dressing: the town's civic centre and first landmark. */
function TownSquare() {
  return (
    <group position={[0, 0, -20]}>
      {[0, 1, 2, 3].map((i) => {
        const angle = (Math.PI / 2) * i + Math.PI / 4;
        return (
          <group
            key={i}
            position={[Math.cos(angle) * 6.4, 0, Math.sin(angle) * 6.4]}
            rotation={[0, -angle + Math.PI / 2, 0]}
          >
            <mesh castShadow receiveShadow position={[0, 0.45, 0]}>
              <boxGeometry args={[1.1, 0.9, 1.1]} />
              <meshStandardMaterial color="#a49b8c" roughness={0.95} />
            </mesh>
            <mesh castShadow position={[0, 1.35, 0]}>
              <icosahedronGeometry args={[0.72, 0]} />
              <meshStandardMaterial color="#4d7f43" roughness={0.95} flatShading />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function GrowthBeacon({ position }: { position: [number, number, number] }) {
  const ringRef = useRef<THREE.Mesh>(null);
  const beamRef = useRef<THREE.Mesh>(null);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    const pulse = 1 + Math.sin(t * 3) * 0.12;
    if (ringRef.current) {
      ringRef.current.scale.setScalar(pulse);
      const mat = ringRef.current.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 0.7 + Math.sin(t * 3) * 0.35;
    }
    if (beamRef.current) {
      const mat = beamRef.current.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.22 + Math.sin(t * 2.2) * 0.08;
    }
  });

  return (
    <group position={[position[0], 0, position[2]]}>
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.09, 0]}>
        <ringGeometry args={[4.6, 5.4, 40]} />
        <meshStandardMaterial
          color="#ffd166"
          emissive="#ffb347"
          emissiveIntensity={0.8}
          side={THREE.DoubleSide}
          transparent
          opacity={0.9}
        />
      </mesh>
      <mesh ref={beamRef} position={[0, 15, 0]}>
        <cylinderGeometry args={[0.5, 1.4, 30, 12, 1, true]} />
        <meshBasicMaterial
          color="#ffd166"
          transparent
          opacity={0.25}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}
