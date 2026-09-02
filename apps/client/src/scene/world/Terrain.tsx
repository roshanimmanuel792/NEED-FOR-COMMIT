/**
 * Ground, horizon and atmosphere.
 *
 * The previous scene was a single 480m green plane with a hard visible edge and
 * a cuboid collider derived from a zero-thickness plane. This replaces it with
 * a layered ground (open country -> developed land -> plaza surfaces), a proper
 * slab collider, and a distant skyline ring so the horizon reads as a city
 * rather than as the end of the level.
 */

import { useThree } from "@react-three/fiber";
import { CuboidCollider, RigidBody } from "@react-three/rapier";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { box, groundDisc, groundPlane } from "./geometry";
import { StaticInstances, type InstanceTransform } from "./Instanced";
import { solid, surfaceMaterial } from "./materials";
import { NEUTRAL, SKY } from "./palette";
import { mulberry32, range } from "./rng";

const WORLD_EXTENT = 1100;

export function Terrain({ seed }: { seed: number }) {
  const skyline = useMemo(() => buildSkyline(seed), [seed]);

  return (
    <group>
      <SkyEnvironment />

      {/* Physics floor: a real slab, not an inferred plane. */}
      <RigidBody type="fixed" colliders={false} position={[0, -1, -120]}>
        <CuboidCollider args={[WORLD_EXTENT / 2, 1, WORLD_EXTENT / 2]} />
      </RigidBody>

      {/* Open country to the horizon. */}
      <mesh
        dispose={null}
        receiveShadow
        position={[0, 0, -120]}
        geometry={groundPlane(WORLD_EXTENT, WORLD_EXTENT, 14)}
        material={surfaceMaterial({ kind: "grass", color: NEUTRAL.grassDark })}
      />

      {/* Developed land: a warmer, drier tone under the built-up area. */}
      <mesh
        dispose={null}
        receiveShadow
        position={[0, 0.004, -110]}
        geometry={groundPlane(320, 420, 14)}
        material={surfaceMaterial({ kind: "grass", color: NEUTRAL.grassLight })}
      />

      {/* Town common around the starter plots. */}
      <mesh
        dispose={null}
        receiveShadow
        position={[0, 0.008, -10]}
        geometry={groundDisc(78, 48, 12)}
        material={surfaceMaterial({ kind: "grass", color: "#87975c" })}
      />

      {/* Worn ground where the town meets the fields. */}
      <mesh
        dispose={null}
        receiveShadow
        position={[-30, 0.006, 22]}
        geometry={groundDisc(13, 24, 10)}
        material={surfaceMaterial({ kind: "dirt", color: "#9c8a6c" })}
      />
      <mesh
        dispose={null}
        receiveShadow
        position={[30, 0.006, -34]}
        geometry={groundDisc(10, 22, 10)}
        material={surfaceMaterial({ kind: "dirt", color: "#94836a" })}
      />

      <Skyline blocks={skyline} />
    </group>
  );
}

/**
 * Image-based lighting from a generated sky gradient.
 *
 * Every metallic or glazed surface in the city needs something to reflect.
 * Without an environment map three.js gives metals no diffuse term at all, so
 * window glass, steel and vehicle paint all render as near-black holes — which
 * is precisely what the first render pass showed.
 *
 * A 64x32 float equirect run through PMREMGenerator costs one texture and a
 * few milliseconds at load, versus a multi-megabyte HDRI fetch. It is
 * deterministic and needs no network, so every player gets identical lighting.
 */
function SkyEnvironment() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);

  useEffect(() => {
    const width = 64;
    const height = 32;
    const data = new Float32Array(width * height * 4);
    const zenith = new THREE.Color("#5c8fd6").convertSRGBToLinear();
    const horizon = new THREE.Color("#e8c39a").convertSRGBToLinear();
    const ground = new THREE.Color("#4a4438").convertSRGBToLinear();
    const sun = new THREE.Color("#fff0d8").convertSRGBToLinear();
    const sunDir = new THREE.Vector3(...SKY.sunPosition).normalize();
    const colour = new THREE.Color();
    const dir = new THREE.Vector3();

    for (let y = 0; y < height; y += 1) {
      // v=0 is straight up in equirect space.
      const phi = (y / (height - 1)) * Math.PI;
      const up = Math.cos(phi);
      for (let x = 0; x < width; x += 1) {
        const theta = (x / width) * Math.PI * 2;
        if (up >= 0) {
          colour.copy(horizon).lerp(zenith, Math.pow(up, 0.55));
        } else {
          colour.copy(horizon).lerp(ground, Math.pow(-up, 0.4));
        }

        // Warm lobe around the sun so reflective surfaces get a highlight.
        dir.set(Math.sin(phi) * Math.cos(theta), up, Math.sin(phi) * Math.sin(theta));
        const facing = dir.dot(sunDir);
        if (facing > 0.72) {
          colour.lerp(sun, Math.min(1, (facing - 0.72) / 0.28) * 0.85);
        }

        const index = (y * width + x) * 4;
        data[index] = colour.r;
        data[index + 1] = colour.g;
        data[index + 2] = colour.b;
        data[index + 3] = 1;
      }
    }

    const equirect = new THREE.DataTexture(
      data,
      width,
      height,
      THREE.RGBAFormat,
      THREE.FloatType,
    );
    equirect.mapping = THREE.EquirectangularReflectionMapping;
    equirect.needsUpdate = true;

    const pmrem = new THREE.PMREMGenerator(gl);
    const target = pmrem.fromEquirectangular(equirect);
    scene.environment = target.texture;
    scene.environmentIntensity = 0.7;

    equirect.dispose();
    pmrem.dispose();

    return () => {
      scene.environment = null;
      scene.environmentIntensity = 1;
      target.dispose();
    };
    // ponytail: gl/scene are stable for the canvas lifetime — deps were re-firing setup/cleanup.
  }, []);

  return null;
}

interface SkylineBlock {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

/**
 * Background silhouette ring.
 *
 * Instanced blocks sitting near the fog far plane, with shadows off. Two draw
 * calls for the whole horizon, and it is the cheapest way to stop a driving
 * game reading as a diorama on a table.
 *
 * The blocks are clustered into a handful of distant centres rather than spread
 * evenly around a ring. Even spacing plus even heights is what makes a
 * background skyline read as a bar chart; real cities have dense cores that
 * fall away to low sprawl, and the eye picks that up immediately.
 */
function buildSkyline(seed: number): SkylineBlock[] {
  const rng = mulberry32(seed ^ 0x5ca1ab1e);
  const blocks: SkylineBlock[] = [];

  const clusters = 7;
  for (let c = 0; c < clusters; c += 1) {
    const angle = (Math.PI * 2 * c) / clusters + range(rng, -0.24, 0.24);
    const radius = range(rng, 330, 470);
    const cx = Math.cos(angle) * radius;
    const cz = -110 + Math.sin(angle) * radius;
    // One cluster in three is a downtown core; the rest are low sprawl.
    const core = rng() < 0.34;
    const peak = core ? range(rng, 78, 122) : range(rng, 26, 46);
    const spread = core ? range(rng, 52, 78) : range(rng, 80, 130);
    const count = core ? 22 : 16;

    for (let i = 0; i < count; i += 1) {
      // Bias toward the centre so density falls off with distance from it.
      const t = Math.pow(rng(), 1.7);
      const local = range(rng, 0, Math.PI * 2);
      const dist = t * spread;
      const falloff = 1 - t * 0.72;
      blocks.push({
        x: cx + Math.cos(local) * dist,
        z: cz + Math.sin(local) * dist * 0.8,
        w: range(rng, 9, core ? 22 : 34),
        d: range(rng, 9, core ? 22 : 30),
        h: Math.max(12, peak * falloff * range(rng, 0.55, 1)),
      });
    }
  }

  // A few isolated outliers stop the clusters reading as discrete blobs.
  for (let i = 0; i < 24; i += 1) {
    const angle = range(rng, 0, Math.PI * 2);
    const radius = range(rng, 300, 520);
    blocks.push({
      x: Math.cos(angle) * radius,
      z: -110 + Math.sin(angle) * radius,
      w: range(rng, 10, 20),
      d: range(rng, 10, 20),
      h: range(rng, 14, 34),
    });
  }

  return blocks;
}

function Skyline({ blocks }: { blocks: SkylineBlock[] }) {
  const { towers, caps } = useMemo(() => {
    const towerList: InstanceTransform[] = [];
    const capList: InstanceTransform[] = [];
    blocks.forEach((block, index) => {
      towerList.push({
        position: [block.x, block.h / 2, block.z],
        scale: [block.w, block.h, block.d],
        // A slight yaw breaks up the grid-aligned edges that give instanced
        // boxes away as instanced boxes.
        rotation: [0, ((index * 37) % 24) * 0.026, 0],
      });
      // Only tall blocks get a crown. Capping everything was what made the
      // horizon read as one repeated object.
      if (block.h > 40 && index % 3 === 0) {
        capList.push({
          position: [block.x, block.h + 1.6, block.z],
          scale: [block.w * 0.42, 3.2, block.d * 0.42],
          rotation: [0, ((index * 37) % 24) * 0.026, 0],
        });
      }
    });
    return { towers: towerList, caps: capList };
  }, [blocks]);

  const unit = box(1, 1, 1);
  return (
    <group>
      <StaticInstances
        geometry={unit}
        material={solid({ color: "#8d93a6", roughness: 1 })}
        transforms={towers}
      />
      <StaticInstances
        geometry={unit}
        material={solid({ color: "#767c90", roughness: 1 })}
        transforms={caps}
      />
    </group>
  );
}

export const FOG = SKY;
