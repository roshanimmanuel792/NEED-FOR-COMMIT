/**
 * World preview harness.
 *
 * Renders the real scene graph against a synthetic world layout from a fixed
 * camera, so the environment can be inspected without a database, a server or
 * a GitHub login. Used by tools/shoot-world.mjs to take screenshots during the
 * visual QA loop.
 *
 * Not shipped to players: it is a separate Vite entry (preview.html) and the
 * production build only emits index.html.
 */

import { Canvas } from "@react-three/fiber";
import { Physics } from "@react-three/rapier";
import { Suspense, useEffect, useMemo } from "react";
import { createRoot } from "react-dom/client";
import * as THREE from "three";
import { Sky } from "@react-three/drei";
import { generateDistrictRegions, type GeneratedWorldLayout, type StarterPlot } from "@nfc/world";
import { StarterTown, type PlotConstruction } from "./scene/StarterTown";
import { SKY } from "./scene/world/palette";
import "./styles.css";

declare global {
  interface Window {
    __WORLD_READY?: boolean;
  }
}

const params = new URLSearchParams(window.location.search);
const num = (key: string, fallback: number) => {
  const raw = params.get(key);
  const parsed = raw === null ? Number.NaN : Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const CAMERA: [number, number, number] = [num("cx", 16), num("cy", 9), num("cz", 26)];
const TARGET: [number, number, number] = [num("tx", 0), num("ty", 3), num("tz", 0)];
const REPO_COUNT = num("repos", 14);
const LEVEL = num("level", 3);
const SEED = num("seed", 1337);
const BUILDING_LEVELS = params.get("levels");

/** Mirrors packages/world generateStarterLayout + generateRepositoryPlot. */
function syntheticLayout(): GeneratedWorldLayout {
  const starter: StarterPlot[] = [
    { id: "plot-garage", kind: "garage", position: [0, 0, 8] },
    { id: "plot-home", kind: "starter_home", position: [-12, 0, 4] },
    { id: "plot-town-center", kind: "town_center", position: [0, 0, -20] },
    { id: "plot-fuel", kind: "fuel_station", position: [18, 0, 6] },
    { id: "plot-coffee", kind: "coffee_shop", position: [-8, 0, -8] },
    { id: "plot-workshop", kind: "workshop", position: [10, 0, -6] },
  ];

  const levels = BUILDING_LEVELS?.split(",").map(Number) ?? [];
  starter.forEach((plot, index) => {
    plot.buildingLevel = levels[index] ?? LEVEL;
  });

  const repos: StarterPlot[] = [];
  const names = [
    "need-for-commits",
    "atlas-engine",
    "dotfiles",
    "pixel-forge",
    "quiet-http",
    "orbit-ui",
    "lambda-notes",
    "shipyard",
    "tiny-vm",
    "hexmap",
    "cascade",
    "riverbed",
    "mono-lint",
    "sparkplug",
    "nightjar",
    "obsidian-sync",
    "wavelet",
    "coldbrew",
  ];
  for (let slot = 0; slot < REPO_COUNT; slot += 1) {
    const col = slot % 6;
    const row = Math.floor(slot / 6);
    repos.push({
      id: `plot-repo-${1000 + slot}`,
      kind: "repository",
      position: [-34 + col * 13, 0, -56 - row * 13],
      buildingLevel: 1 + ((slot * 3 + row) % 5),
      repositoryName: names[slot % names.length]!,
    });
  }

  return {
    seed: SEED,
    starterPlots: [...starter, ...repos],
    reservedDistricts: [],
    spawnPoint: [0, 0.5, 6.6],
    districtRegions: generateDistrictRegions(SEED),
    unlockedDistricts: (params.get("districts")?.split(",") ??
      ["starter_town", "downtown", "harbor", "industrial"]) as GeneratedWorldLayout["unlockedDistricts"],
    roads: [
      { type: "main", level: num("roadMain", 2) },
      { type: "neighborhood", level: num("roadHood", 2) },
    ],
  };
}

function ReadySignal() {
  useEffect(() => {
    let frames = 0;
    let raf = 0;
    const tick = () => {
      frames += 1;
      if (frames > 30) {
        window.__WORLD_READY = true;
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return null;
}

function Preview() {
  const layout = useMemo(syntheticLayout, []);
  const construction = useMemo(() => {
    const map = new Map<string, PlotConstruction>();
    if (params.get("construction") === "1") {
      map.set("plot-workshop", { progress: 0.45 });
      map.set("plot-repo-1003", { progress: 0.7 });
    }
    return map;
  }, []);

  return (
    <Canvas
      shadows="soft"
      dpr={1}
      camera={{ position: CAMERA, fov: 55, near: 0.5, far: 1400 }}
      gl={{ powerPreference: "high-performance", antialias: true, preserveDrawingBuffer: true }}
      onCreated={({ gl, camera }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
        camera.lookAt(new THREE.Vector3(...TARGET));
      }}
    >
      <color attach="background" args={[SKY.fog]} />
      <fogExp2 attach="fog" args={[SKY.fog, 0.0034]} />
      <Sky
        distance={4000}
        sunPosition={[120, 22, -70]}
        turbidity={7.5}
        rayleigh={2.1}
        mieCoefficient={0.007}
        mieDirectionalG={0.87}
      />
      <directionalLight
        castShadow
        position={[
          TARGET[0] + SKY.sunPosition[0],
          SKY.sunPosition[1],
          TARGET[2] + SKY.sunPosition[2],
        ]}
        intensity={2.6}
        color={SKY.sunColor}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={1}
        shadow-camera-far={260}
        shadow-camera-left={-74}
        shadow-camera-right={74}
        shadow-camera-top={74}
        shadow-camera-bottom={-74}
        shadow-bias={-0.0004}
        shadow-normalBias={0.035}
      />
      <hemisphereLight args={[SKY.skyFill, SKY.groundBounce, 0.85]} />
      <ambientLight intensity={0.16} color="#ffe4c8" />
      <Suspense fallback={null}>
        <Physics gravity={[0, -18, 0]} paused>
          <StarterTown layout={layout} constructionPlots={construction} />
        </Physics>
      </Suspense>
      <ReadySignal />
    </Canvas>
  );
}

createRoot(document.getElementById("root")!).render(<Preview />);
