import type { GeneratedWorldLayout } from "@nfc/world";
import { RigidBody } from "@react-three/rapier";
import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { WorldDistricts } from "./WorldDistricts";

/**
 * Stylized starter town — multi-volume buildings, layered ground, readable streets.
 * Plot positions never move; only mesh composition changes.
 */
export function StarterTown({
  layout,
  growthPlots,
}: {
  layout: GeneratedWorldLayout;
  growthPlots?: Set<string>;
}) {
  return (
    <group>
      <GroundLayers />
      <WorldDistricts layout={layout} />
      <TownRoads />

      {layout.starterPlots.map((plot) => (
        <Building
          key={plot.id}
          id={plot.id}
          kind={plot.kind}
          position={plot.position}
          level={plot.buildingLevel ?? 1}
          repositoryName={plot.repositoryName}
        />
      ))}

      {layout.starterPlots
        .filter((plot) => growthPlots?.has(plot.id))
        .map((plot) => (
          <GrowthBeacon key={`growth-${plot.id}`} position={plot.position} />
        ))}

      {TREE_SPOTS.map(([x, z], i) => (
        <Tree key={i} position={[x, 0, z]} scale={0.85 + (i % 3) * 0.18} />
      ))}

      {LAMP_SPOTS.map(([x, z], i) => (
        <StreetLamp key={`lamp-${i}`} position={[x, 0, z]} />
      ))}

      {PLANTER_SPOTS.map(([x, z], i) => (
        <Planter key={`p-${i}`} position={[x, 0, z]} />
      ))}
    </group>
  );
}

function GroundLayers() {
  return (
    <group>
      <RigidBody type="fixed" colliders="cuboid">
        <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[480, 480]} />
          <meshStandardMaterial color="#4a6e48" roughness={0.96} />
        </mesh>
      </RigidBody>
      {/* Warmer grass near town */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, -8]}>
        <planeGeometry args={[110, 90]} />
        <meshStandardMaterial color="#5a824f" roughness={0.94} />
      </mesh>
      {/* Dirt patches */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[-22, 0.006, 6]}>
        <circleGeometry args={[7, 20]} />
        <meshStandardMaterial color="#6b5a42" roughness={1} />
      </mesh>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[20, 0.006, -14]}>
        <circleGeometry args={[5.5, 18]} />
        <meshStandardMaterial color="#63533d" roughness={1} />
      </mesh>
      {/* Town-center plaza */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -20]}>
        <planeGeometry args={[22, 18]} />
        <meshStandardMaterial color="#8b9098" roughness={0.88} />
      </mesh>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, -20]}>
        <ringGeometry args={[3.2, 4.2, 32]} />
        <meshStandardMaterial color="#a8aeb6" roughness={0.8} />
      </mesh>
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.008, 0]}>
        <ringGeometry args={[200, 245, 64]} />
        <meshStandardMaterial color="#3a5c3e" roughness={1} />
      </mesh>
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
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.08, 0]}>
        <ringGeometry args={[4.6, 5.4, 40]} />
        <meshStandardMaterial
          color="#ffd166"
          emissive="#ffb347"
          emissiveIntensity={0.8}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh ref={beamRef} position={[0, 14, 0]}>
        <cylinderGeometry args={[0.5, 1.4, 28, 16, 1, true]} />
        <meshBasicMaterial
          color="#ffd166"
          transparent
          opacity={0.25}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      <pointLight position={[0, 8, 0]} color="#ffcf6e" intensity={18} distance={26} />
    </group>
  );
}

function TownRoads() {
  return (
    <group>
      <RoadStrip center={[0, 0.03, -10]} size={[12, 100]} />
      <DashedLane zStart={35} zEnd={-55} />
      <EdgeLine center={[-5.6, 0.04, -10]} size={[0.14, 96]} />
      <EdgeLine center={[5.6, 0.04, -10]} size={[0.14, 96]} />
      <RoadStrip center={[0, 0.03, -20]} size={[72, 10]} rotation={Math.PI / 2} />
      {[-4.4, -3.2, -2, -0.8, 0.4, 1.6, 2.8, 4].map((dx) => (
        <mesh
          key={dx}
          receiveShadow
          position={[dx, 0.045, -13.6]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[0.7, 2.4]} />
          <meshStandardMaterial color="#e8ecef" roughness={0.6} />
        </mesh>
      ))}
      <Sidewalk center={[-8, 0.04, -10]} size={[3.2, 90]} />
      <Sidewalk center={[8, 0.04, -10]} size={[3.2, 90]} />
      <Sidewalk center={[0, 0.04, -27]} size={[68, 2.6]} />
      <Sidewalk center={[0, 0.04, -13]} size={[68, 2.6]} />
      <Curb center={[-6.3, 0.1, -10]} size={[0.38, 0.2, 90]} />
      <Curb center={[6.3, 0.1, -10]} size={[0.38, 0.2, 90]} />
      {/* Low plot walls */}
      <mesh castShadow position={[-14, 0.35, -4]}>
        <boxGeometry args={[0.25, 0.7, 18]} />
        <meshStandardMaterial color="#7a8088" roughness={0.85} />
      </mesh>
      <mesh castShadow position={[14, 0.35, -4]}>
        <boxGeometry args={[0.25, 0.7, 18]} />
        <meshStandardMaterial color="#7a8088" roughness={0.85} />
      </mesh>
    </group>
  );
}

function DashedLane({ zStart, zEnd }: { zStart: number; zEnd: number }) {
  const marks: number[] = [];
  for (let z = zStart; z > zEnd; z -= 4.2) marks.push(z);
  return (
    <group>
      {marks.map((z) => (
        <mesh
          key={z}
          receiveShadow
          position={[0, 0.042, z]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[0.28, 1.8]} />
          <meshStandardMaterial color="#e8d9a0" roughness={0.65} />
        </mesh>
      ))}
    </group>
  );
}

function EdgeLine({
  center,
  size,
}: {
  center: [number, number, number];
  size: [number, number];
}) {
  return (
    <mesh receiveShadow position={center} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={size} />
      <meshStandardMaterial color="#d0d4da" roughness={0.7} />
    </mesh>
  );
}

function Curb({
  center,
  size,
}: {
  center: [number, number, number];
  size: [number, number, number];
}) {
  return (
    <mesh castShadow receiveShadow position={center}>
      <boxGeometry args={size} />
      <meshStandardMaterial color="#9aa1ab" roughness={0.85} />
    </mesh>
  );
}

function RoadStrip({
  center,
  size,
  rotation = 0,
}: {
  center: [number, number, number];
  size: [number, number];
  rotation?: number;
}) {
  return (
    <mesh receiveShadow position={center} rotation={[-Math.PI / 2, 0, rotation]}>
      <planeGeometry args={size} />
      <meshStandardMaterial color="#353b46" roughness={0.9} />
    </mesh>
  );
}

function Sidewalk({
  center,
  size,
}: {
  center: [number, number, number];
  size: [number, number];
}) {
  return (
    <mesh receiveShadow position={center} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={size} />
      <meshStandardMaterial color="#8e949e" roughness={0.92} />
    </mesh>
  );
}

function Building({
  id,
  kind,
  position,
  level,
  repositoryName,
}: {
  id: string;
  kind: string;
  position: [number, number, number];
  level: number;
  repositoryName?: string | null;
}) {
  if (kind === "repository") {
    return (
      <RepositoryBuilding
        id={id}
        position={position}
        level={level}
        repositoryName={repositoryName}
      />
    );
  }
  if (kind === "garage") {
    return <StarterGarage position={position} level={level} />;
  }
  return <StarterBuilding kind={kind} position={position} level={level} />;
}

/** Multi-volume kit: podium + body + setback + roof + accents */
function StarterBuilding({
  kind,
  position,
  level,
}: {
  kind: string;
  position: [number, number, number];
  level: number;
}) {
  const palette = STARTER_PALETTE[kind] ?? {
    wall: "#7a8494",
    trim: "#2c3340",
    accent: "#a8b4c4",
  };
  const dims = starterDims(kind, level);
  const setbackH = Math.max(1.2, dims.h * 0.28);
  const mainH = dims.h - setbackH;
  const isShop = kind === "coffee_shop" || kind === "fuel_station";
  const isHome = kind === "starter_home";
  const isTown = kind === "town_center";
  const isWorkshop = kind === "workshop";

  return (
    <group position={position}>
      <RigidBody type="fixed" colliders="cuboid">
        {/* Collision shell */}
        <mesh visible={false} position={[0, dims.h / 2, 0]}>
          <boxGeometry args={[dims.w, dims.h, dims.d]} />
        </mesh>
      </RigidBody>

      {/* Podium */}
      <mesh castShadow receiveShadow position={[0, 0.12, 0]}>
        <boxGeometry args={[dims.w + 0.7, 0.24, dims.d + 0.7]} />
        <meshStandardMaterial color="#6e7580" roughness={0.9} />
      </mesh>

      {/* Main volume */}
      <mesh castShadow receiveShadow position={[0, mainH / 2 + 0.24, 0]}>
        <boxGeometry args={[dims.w, mainH, dims.d]} />
        <meshStandardMaterial color={palette.wall} roughness={0.68} metalness={0.04} />
      </mesh>

      {/* Setback upper floor */}
      <mesh
        castShadow
        receiveShadow
        position={[0, mainH + setbackH / 2 + 0.24, -dims.d * 0.06]}
      >
        <boxGeometry args={[dims.w * 0.78, setbackH, dims.d * 0.78]} />
        <meshStandardMaterial color={palette.wall} roughness={0.7} />
      </mesh>

      {/* Roof slab / parapet */}
      <mesh castShadow position={[0, dims.h + 0.32, -dims.d * 0.06]}>
        <boxGeometry args={[dims.w * 0.86, 0.28, dims.d * 0.86]} />
        <meshStandardMaterial color={palette.trim} roughness={0.78} />
      </mesh>

      {/* Glass ribbon */}
      <mesh position={[0, mainH * 0.52 + 0.24, dims.d / 2 + 0.04]}>
        <boxGeometry args={[dims.w * 0.7, mainH * 0.55, 0.08]} />
        <meshStandardMaterial
          color="#d8ecff"
          emissive="#ffc07a"
          emissiveIntensity={0.28}
          metalness={0.25}
          roughness={0.22}
        />
      </mesh>

      {/* Door */}
      <mesh position={[0, 1.05, dims.d / 2 + 0.05]}>
        <boxGeometry args={[0.9, 1.85, 0.1]} />
        <meshStandardMaterial color="#1a2030" />
      </mesh>

      {isShop && (
        <>
          <mesh castShadow position={[0, 2.35, dims.d / 2 + 0.55]}>
            <boxGeometry args={[dims.w * 0.92, 0.14, 1.2]} />
            <meshStandardMaterial color={palette.accent} roughness={0.5} />
          </mesh>
          <mesh castShadow position={[-1.1, 0.45, dims.d / 2 + 1.1]}>
            <cylinderGeometry args={[0.28, 0.32, 0.55, 10]} />
            <meshStandardMaterial color="#5a4030" />
          </mesh>
          <mesh castShadow position={[1.1, 0.45, dims.d / 2 + 1.1]}>
            <cylinderGeometry args={[0.28, 0.32, 0.55, 10]} />
            <meshStandardMaterial color="#5a4030" />
          </mesh>
        </>
      )}

      {kind === "fuel_station" && (
        <>
          <mesh castShadow position={[0, 3.4, dims.d / 2 + 1.8]}>
            <boxGeometry args={[dims.w + 1.5, 0.18, 3.2]} />
            <meshStandardMaterial color={palette.trim} />
          </mesh>
          {[-1.4, 1.4].map((x) => (
            <mesh key={x} castShadow position={[x, 1.2, dims.d / 2 + 1.6]}>
              <boxGeometry args={[0.55, 2.2, 0.55]} />
              <meshStandardMaterial color="#2a3038" metalness={0.4} />
            </mesh>
          ))}
        </>
      )}

      {isHome && (
        <mesh castShadow position={[0, dims.h + 1.1, 0]} rotation={[0, Math.PI / 4, 0]}>
          <coneGeometry args={[dims.w * 0.62, 2.2, 4]} />
          <meshStandardMaterial color={palette.trim} roughness={0.85} />
        </mesh>
      )}

      {isWorkshop && (
        <mesh castShadow position={[dims.w * 0.35, mainH * 0.55 + 0.24, 0]}>
          <boxGeometry args={[dims.w * 0.35, mainH * 0.85, dims.d * 0.55]} />
          <meshStandardMaterial color={palette.accent} roughness={0.75} />
        </mesh>
      )}

      {isTown && (
        <>
          <mesh castShadow position={[0, dims.h + 2.4, -dims.d * 0.15]}>
            <cylinderGeometry args={[0.55, 0.7, 4.2, 10]} />
            <meshStandardMaterial color={palette.accent} metalness={0.15} roughness={0.55} />
          </mesh>
          <mesh castShadow position={[0, dims.h + 4.7, -dims.d * 0.15]}>
            <sphereGeometry args={[0.55, 12, 12]} />
            <meshStandardMaterial
              color="#ffe0a8"
              emissive="#ffb347"
              emissiveIntensity={0.55}
            />
          </mesh>
          {/* Plaza steps */}
          {[0.2, 0.4, 0.6].map((y, i) => (
            <mesh
              key={i}
              castShadow
              receiveShadow
              position={[0, y, dims.d / 2 + 1.1 + i * 0.35]}
            >
              <boxGeometry args={[dims.w * 0.85 - i * 0.4, 0.22, 0.7]} />
              <meshStandardMaterial color="#7d858f" />
            </mesh>
          ))}
        </>
      )}
    </group>
  );
}

function RepositoryBuilding({
  id,
  position,
  level,
  repositoryName,
}: {
  id: string;
  position: [number, number, number];
  level: number;
  repositoryName?: string | null;
}) {
  const h = hashId(id);
  const style = h % 4;
  const palette = REPO_PALETTES[h % REPO_PALETTES.length]!;

  const width =
    style === 1 ? 7.5 + (h % 3) * 0.6 :
    style === 2 ? 4.2 + (h % 2) * 0.5 :
    style === 3 ? 3.4 :
    3.6 + (h % 3) * 0.4;
  const depth =
    style === 1 ? 5.5 + ((h >> 2) % 3) * 0.5 :
    style === 2 ? 6.2 :
    style === 3 ? 3.4 :
    3.8 + ((h >> 3) % 3) * 0.4;
  const baseH =
    style === 0 ? 7 + (h % 6) * 1.4 :
    style === 1 ? 4.2 + (h % 3) * 0.8 :
    style === 2 ? 5 + (h % 4) * 0.9 :
    6 + (h % 4) * 1.1;
  const height = baseH + Math.max(0, level - 1) * (style === 0 ? 2.2 : 1.5);
  const mid = height * 0.62;
  const top = height - mid;

  return (
    <group position={position}>
      <RigidBody type="fixed" colliders="cuboid">
        <mesh visible={false} position={[0, height / 2, 0]}>
          <boxGeometry args={[width + (style === 3 ? width * 0.7 : 0), height, depth]} />
        </mesh>
      </RigidBody>

      {repositoryName && (
        <RepositoryLabel
          name={repositoryName}
          buildingPosition={position}
          height={height}
        />
      )}

      <mesh castShadow receiveShadow position={[0, 0.15, 0]}>
        <boxGeometry args={[width + 0.8, 0.3, depth + 0.8]} />
        <meshStandardMaterial color="#5c646e" roughness={0.9} />
      </mesh>

      <mesh castShadow receiveShadow position={[0, mid / 2 + 0.3, 0]}>
        <boxGeometry args={[width, mid, depth]} />
        <meshStandardMaterial
          color={palette.wall}
          roughness={0.52}
          metalness={style === 0 ? 0.28 : 0.1}
        />
      </mesh>

      <mesh
        castShadow
        receiveShadow
        position={[0, mid + top / 2 + 0.3, -depth * 0.05]}
      >
        <boxGeometry args={[width * 0.72, top, depth * 0.72]} />
        <meshStandardMaterial color={palette.wall} roughness={0.55} metalness={0.12} />
      </mesh>

      <mesh position={[0, mid * 0.55 + 0.3, depth / 2 + 0.05]}>
        <boxGeometry args={[width * 0.68, mid * 0.62, 0.1]} />
        <meshStandardMaterial
          color="#c8e4ff"
          emissive={palette.glow}
          emissiveIntensity={0.22}
          metalness={0.35}
          roughness={0.18}
        />
      </mesh>

      <mesh castShadow position={[0, height + 0.45, -depth * 0.05]}>
        <boxGeometry args={[width * 0.8, 0.35, depth * 0.8]} />
        <meshStandardMaterial color={palette.trim} />
      </mesh>

      {/* Crown fins */}
      <mesh castShadow position={[0, height + 1.1, -depth * 0.05]}>
        <boxGeometry args={[width * 0.35, 1.1, 0.25]} />
        <meshStandardMaterial color={palette.trim} metalness={0.4} />
      </mesh>

      {style === 3 && (
        <mesh
          castShadow
          receiveShadow
          position={[width * 0.85, height * 0.55, 0]}
        >
          <boxGeometry args={[width * 0.7, height * 0.85, depth * 0.85]} />
          <meshStandardMaterial color={palette.wall} roughness={0.58} />
        </mesh>
      )}

      {style === 0 && height > 12 && (
        <mesh castShadow position={[0, height + 2.2, 0]}>
          <cylinderGeometry args={[0.08, 0.14, 3.2, 8]} />
          <meshStandardMaterial color="#d0d6de" metalness={0.65} />
        </mesh>
      )}

      {style === 1 && (
        <mesh
          castShadow
          receiveShadow
          position={[0, 1.6, depth / 2 + 1.4]}
        >
          <boxGeometry args={[width * 0.9, 3.2, 2.4]} />
          <meshStandardMaterial color={palette.wall} roughness={0.65} />
        </mesh>
      )}
    </group>
  );
}

function RepositoryLabel({
  name,
  buildingPosition,
  height,
}: {
  name: string;
  buildingPosition: [number, number, number];
  height: number;
}) {
  const labelRef = useRef<HTMLDivElement>(null);
  useFrame(({ camera }) => {
    const dx = camera.position.x - buildingPosition[0];
    const dz = camera.position.z - buildingPosition[2];
    if (labelRef.current) {
      labelRef.current.style.display = Math.hypot(dx, dz) < 38 ? "flex" : "none";
    }
  });
  return (
    <Html
      center
      position={[0, height + 1.6, 0]}
      distanceFactor={18}
      style={{ pointerEvents: "none" }}
    >
      <div ref={labelRef} className="repo-label">
        <span>REPOSITORY</span>
        <strong>{name}</strong>
      </div>
    </Html>
  );
}

function StarterGarage({
  position,
  level,
}: {
  position: [number, number, number];
  level: number;
}) {
  const w = 8.4;
  const d = 7;
  const h = 3.9 + Math.max(0, level - 1) * 0.6;
  const wall = "#4a6f9e";
  const trim = "#1e2a3a";
  const backZ = d / 2 - 0.15;
  const openZ = -d / 2 + 0.15;

  return (
    <group position={position}>
      <RigidBody type="fixed" colliders="cuboid">
        <mesh castShadow receiveShadow position={[0, h / 2, backZ]}>
          <boxGeometry args={[w, h, 0.3]} />
          <meshStandardMaterial color={wall} roughness={0.65} />
        </mesh>
        <mesh castShadow receiveShadow position={[-w / 2 + 0.15, h / 2, 0]}>
          <boxGeometry args={[0.3, h, d]} />
          <meshStandardMaterial color={wall} roughness={0.65} />
        </mesh>
        <mesh castShadow receiveShadow position={[w / 2 - 0.15, h / 2, 0]}>
          <boxGeometry args={[0.3, h, d]} />
          <meshStandardMaterial color={wall} roughness={0.65} />
        </mesh>
        <mesh castShadow receiveShadow position={[0, h + 0.18, 0]}>
          <boxGeometry args={[w + 0.6, 0.36, d + 0.6]} />
          <meshStandardMaterial color={trim} roughness={0.75} />
        </mesh>
        <mesh castShadow position={[0, h - 0.45, openZ]}>
          <boxGeometry args={[w, 0.9, 0.3]} />
          <meshStandardMaterial color={wall} roughness={0.65} />
        </mesh>
        <mesh castShadow position={[-w / 2 + 1.6, 0.55, backZ - 0.75]}>
          <boxGeometry args={[2.6, 1.1, 1.1]} />
          <meshStandardMaterial color="#5c5346" roughness={0.85} />
        </mesh>
        {[0.26, 0.72, 1.18].map((y, i) => (
          <mesh key={i} castShadow position={[w / 2 - 1.3, y, backZ - 1.05]}>
            <cylinderGeometry args={[0.52, 0.52, 0.4, 14]} />
            <meshStandardMaterial color="#15181c" roughness={0.9} />
          </mesh>
        ))}
      </RigidBody>

      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, -2]}>
        <planeGeometry args={[w + 2, d + 10]} />
        <meshStandardMaterial color="#6a727e" roughness={0.94} />
      </mesh>
      {/* Bay floor lanes */}
      {[-1.6, 1.6].map((x) => (
        <mesh
          key={x}
          receiveShadow
          rotation={[-Math.PI / 2, 0, 0]}
          position={[x, 0.03, -0.5]}
        >
          <planeGeometry args={[0.12, 5]} />
          <meshStandardMaterial color="#e8d998" />
        </mesh>
      ))}
      <mesh position={[1.2, 1.9, backZ - 0.17]}>
        <boxGeometry args={[2.2, 1.3, 0.06]} />
        <meshStandardMaterial color="#7a4a35" roughness={0.8} />
      </mesh>
      <mesh position={[0, h - 0.2, 0]}>
        <boxGeometry args={[2.8, 0.1, 0.35]} />
        <meshStandardMaterial color="#fff7dd" emissive="#ffedb8" emissiveIntensity={1.15} />
      </mesh>
      <pointLight position={[0, h - 0.6, 0]} color="#ffedb8" intensity={11} distance={14} />
      <mesh castShadow position={[0, h + 0.95, openZ - 0.12]}>
        <boxGeometry args={[3.8, 0.9, 0.2]} />
        <meshStandardMaterial color={trim} />
      </mesh>
      <Html
        position={[0, h + 0.95, openZ - 0.4]}
        center
        distanceFactor={14}
        style={{ pointerEvents: "none" }}
      >
        <div className="garage-sign">HOME GARAGE</div>
      </Html>
      <Html
        position={[0, 1.2, openZ - 0.25]}
        center
        distanceFactor={12}
        style={{ pointerEvents: "none" }}
      >
        <div className="garage-hint">Leave garage · W</div>
      </Html>
    </group>
  );
}

function Tree({
  position,
  scale = 1,
}: {
  position: [number, number, number];
  scale?: number;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh castShadow position={[0, 0.85, 0]}>
        <cylinderGeometry args={[0.16, 0.28, 1.7, 7]} />
        <meshStandardMaterial color="#4a3828" roughness={0.92} />
      </mesh>
      <mesh castShadow position={[0, 2.35, 0]}>
        <icosahedronGeometry args={[1.25, 0]} />
        <meshStandardMaterial color="#2d6a38" roughness={0.88} />
      </mesh>
      <mesh castShadow position={[0.4, 2.9, -0.15]}>
        <icosahedronGeometry args={[0.75, 0]} />
        <meshStandardMaterial color="#3a8548" roughness={0.88} />
      </mesh>
      <mesh castShadow position={[-0.35, 2.7, 0.25]}>
        <icosahedronGeometry args={[0.55, 0]} />
        <meshStandardMaterial color="#255c30" roughness={0.9} />
      </mesh>
    </group>
  );
}

function StreetLamp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh castShadow position={[0, 2.15, 0]}>
        <cylinderGeometry args={[0.07, 0.12, 4.3, 8]} />
        <meshStandardMaterial color="#242a32" metalness={0.45} />
      </mesh>
      <mesh position={[0.65, 4.15, 0]}>
        <boxGeometry args={[1.3, 0.08, 0.08]} />
        <meshStandardMaterial color="#242a32" />
      </mesh>
      <mesh position={[1.15, 3.95, 0]}>
        <sphereGeometry args={[0.2, 10, 10]} />
        <meshStandardMaterial
          color="#fff1c4"
          emissive="#ffc978"
          emissiveIntensity={1.1}
        />
      </mesh>
      <pointLight position={[1.15, 3.7, 0]} color="#ffd9a0" intensity={4} distance={14} />
    </group>
  );
}

function Planter({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh castShadow receiveShadow position={[0, 0.35, 0]}>
        <boxGeometry args={[1.4, 0.7, 1.4]} />
        <meshStandardMaterial color="#6e5748" roughness={0.9} />
      </mesh>
      <mesh castShadow position={[0, 1.1, 0]}>
        <icosahedronGeometry args={[0.55, 0]} />
        <meshStandardMaterial color="#3a7a45" roughness={0.85} />
      </mesh>
    </group>
  );
}

function starterDims(kind: string, level: number) {
  const base =
    kind === "town_center"
      ? { w: 7.4, h: 8.2, d: 6.4 }
      : kind === "fuel_station"
        ? { w: 5.6, h: 3.4, d: 4.6 }
        : kind === "coffee_shop"
          ? { w: 4.9, h: 3.6, d: 4.3 }
          : kind === "workshop"
            ? { w: 5.8, h: 4.0, d: 5.1 }
            : { w: 4.7, h: 3.7, d: 4.1 };
  return {
    w: base.w,
    d: base.d,
    h: base.h + Math.max(0, level - 1) * 1.7,
  };
}

function hashId(id: string): number {
  let hash = 2166136261;
  for (let i = 0; i < id.length; i++) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

const STARTER_PALETTE: Record<
  string,
  { wall: string; trim: string; accent: string }
> = {
  garage: { wall: "#4a6f9e", trim: "#1e2a3a", accent: "#7eb0e8" },
  starter_home: { wall: "#c67a58", trim: "#5a3224", accent: "#e8b892" },
  town_center: { wall: "#568a6a", trim: "#24382c", accent: "#9fd4ae" },
  fuel_station: { wall: "#d09a48", trim: "#5a3c18", accent: "#f0c878" },
  coffee_shop: { wall: "#8a6548", trim: "#3a281c", accent: "#c49a72" },
  workshop: { wall: "#687280", trim: "#2a323c", accent: "#a8b0bc" },
};

const REPO_PALETTES = [
  { wall: "#4f6488", trim: "#243048", glow: "#7eb6ff" },
  { wall: "#3d6d8c", trim: "#1c3344", glow: "#6ec8ff" },
  { wall: "#6a5a48", trim: "#32281e", glow: "#e0b888" },
  { wall: "#4a6d5c", trim: "#20342c", glow: "#7ed9b0" },
  { wall: "#6a5568", trim: "#342430", glow: "#e8a8c8" },
  { wall: "#4e5a72", trim: "#242c3a", glow: "#9eb6ff" },
] as const;

const TREE_SPOTS: [number, number][] = [
  [-22, 14], [-18, -12], [22, 10], [16, -18], [-28, -4], [26, -8],
  [-14, 22], [12, 24], [-32, 18], [30, -22], [-10, 30], [18, 28],
  [-25, -28], [25, -32], [-8, 16], [9, 18], [-30, 8], [32, 4],
];

const LAMP_SPOTS: [number, number][] = [
  [-7, 8], [7, 8], [-7, -8], [7, -8], [-7, -28], [7, -28],
  [-24, -20], [24, -20], [-7, 18], [7, 18], [-7, -40], [7, -40],
];

const PLANTER_SPOTS: [number, number][] = [
  [-10, -16], [10, -16], [-10, -24], [10, -24], [-16, 2], [16, 2],
];
