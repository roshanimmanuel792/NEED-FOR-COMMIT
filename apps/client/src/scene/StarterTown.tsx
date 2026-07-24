import type { GeneratedWorldLayout } from "@nfc/world";
import { RigidBody } from "@react-three/rapier";
import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { WorldDistricts } from "./WorldDistricts";

export function StarterTown({
  layout,
  growthPlots,
}: {
  layout: GeneratedWorldLayout;
  growthPlots?: Set<string>;
}) {
  return (
    <group>
      {/* Solid ground — never transparent */}
      <RigidBody type="fixed" colliders="cuboid">
        <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[480, 480]} />
          <meshStandardMaterial color="#4a7a52" roughness={0.95} />
        </mesh>
      </RigidBody>

      {/* Soft edge ring so the world doesn't feel clipped */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <ringGeometry args={[200, 240, 64]} />
        <meshStandardMaterial color="#3f6a48" roughness={1} />
      </mesh>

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
        <Tree key={i} position={[x, 0, z]} scale={0.85 + (i % 3) * 0.15} />
      ))}

      {LAMP_SPOTS.map(([x, z], i) => (
        <StreetLamp key={`lamp-${i}`} position={[x, 0, z]} />
      ))}
    </group>
  );
}

/** Pulsing marker over a freshly upgraded building — "this just grew" */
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
      {/* Main N/S avenue */}
      <RoadStrip center={[0, 0.03, -10]} size={[12, 100]} />
      <LaneMark center={[0, 0.04, -10]} size={[0.22, 96]} />
      {/* Road edge lines */}
      <EdgeLine center={[-5.6, 0.04, -10]} size={[0.14, 96]} />
      <EdgeLine center={[5.6, 0.04, -10]} size={[0.14, 96]} />
      {/* Cross street */}
      <RoadStrip center={[0, 0.03, -20]} size={[72, 10]} rotation={Math.PI / 2} />
      {/* Crosswalk where the streets meet */}
      {[-4.4, -3.2, -2, -0.8, 0.4, 1.6, 2.8, 4].map((dx) => (
        <mesh
          key={dx}
          receiveShadow
          position={[dx, 0.045, -13.6]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[0.7, 2.4]} />
          <meshStandardMaterial color="#dfe5ea" roughness={0.65} />
        </mesh>
      ))}
      {/* Sidewalks */}
      <Sidewalk center={[-8, 0.035, -10]} size={[3.2, 90]} />
      <Sidewalk center={[8, 0.035, -10]} size={[3.2, 90]} />
      <Sidewalk center={[0, 0.035, -27]} size={[68, 2.6]} />
      <Sidewalk center={[0, 0.035, -13]} size={[68, 2.6]} />
      {/* Raised curbs between road and sidewalk (visual, no collider) */}
      <Curb center={[-6.3, 0.09, -10]} size={[0.35, 0.18, 90]} />
      <Curb center={[6.3, 0.09, -10]} size={[0.35, 0.18, 90]} />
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
      <meshStandardMaterial color="#c9cdd4" roughness={0.7} />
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
    <mesh
      receiveShadow
      position={center}
      rotation={[-Math.PI / 2, 0, rotation]}
    >
      <planeGeometry args={size} />
      <meshStandardMaterial color="#3a404c" roughness={0.88} />
    </mesh>
  );
}

function LaneMark({
  center,
  size,
}: {
  center: [number, number, number];
  size: [number, number];
}) {
  return (
    <mesh receiveShadow position={center} rotation={[-Math.PI / 2, 0, 0]}>
      <planeGeometry args={size} />
      <meshStandardMaterial color="#e6d59a" roughness={0.7} />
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
      <meshStandardMaterial color="#8a909a" roughness={0.92} />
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

  const palette = STARTER_PALETTE[kind] ?? {
    wall: "#7a8494",
    trim: "#2c3340",
    accent: "#a8b4c4",
  };
  const dims = starterDims(kind, level);

  return (
    <RigidBody type="fixed" colliders="cuboid" position={position}>
      {/* Main volume */}
      <mesh castShadow receiveShadow position={[0, dims.h / 2, 0]}>
        <boxGeometry args={[dims.w, dims.h, dims.d]} />
        <meshStandardMaterial color={palette.wall} roughness={0.72} metalness={0.05} />
      </mesh>
      {/* Roof cap */}
      <mesh castShadow position={[0, dims.h + 0.18, 0]}>
        <boxGeometry args={[dims.w + 0.35, 0.35, dims.d + 0.35]} />
        <meshStandardMaterial color={palette.trim} roughness={0.8} />
      </mesh>
      {/* Front canopy / awning for shops */}
      {(kind === "coffee_shop" || kind === "fuel_station" || kind === "garage") && (
        <mesh castShadow position={[0, 2.1, dims.d / 2 + 0.35]}>
          <boxGeometry args={[dims.w * 0.9, 0.12, 1.1]} />
          <meshStandardMaterial color={palette.accent} roughness={0.55} />
        </mesh>
      )}
      {/* Door */}
      <mesh position={[0, 0.95, dims.d / 2 + 0.02]}>
        <boxGeometry args={[0.85, 1.7, 0.08]} />
        <meshStandardMaterial color="#1e2430" />
      </mesh>
      {/* Windows */}
      {windowSlots(dims, level).map((slot, i) => (
        <mesh key={i} position={slot.pos} castShadow>
          <boxGeometry args={slot.size} />
          <meshStandardMaterial
            color="#cfe6ff"
            emissive="#6ea8ff"
            emissiveIntensity={0.22}
            roughness={0.25}
            metalness={0.15}
          />
        </mesh>
      ))}
      {/* Corner pillar accent for town center */}
      {kind === "town_center" && (
        <>
          <mesh castShadow position={[-dims.w / 2 + 0.25, dims.h / 2 + 0.8, -dims.d / 2 + 0.25]}>
            <boxGeometry args={[0.45, dims.h + 1.6, 0.45]} />
            <meshStandardMaterial color={palette.accent} metalness={0.2} roughness={0.5} />
          </mesh>
          <mesh castShadow position={[dims.w / 2 - 0.25, dims.h / 2 + 0.8, -dims.d / 2 + 0.25]}>
            <boxGeometry args={[0.45, dims.h + 1.6, 0.45]} />
            <meshStandardMaterial color={palette.accent} metalness={0.2} roughness={0.5} />
          </mesh>
        </>
      )}
    </RigidBody>
  );
}

/** One repo → one building, but footprint/height vary by stable plot identity + level */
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
  const style = h % 4; // 0 tower, 1 wide campus, 2 lab, 3 twin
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

  return (
    <RigidBody type="fixed" colliders="cuboid" position={position}>
      {repositoryName && (
        <RepositoryLabel
          name={repositoryName}
          buildingPosition={position}
          height={height}
        />
      )}
      <mesh castShadow receiveShadow position={[0, height / 2, 0]}>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial
          color={palette.wall}
          roughness={0.55}
          metalness={style === 0 ? 0.25 : 0.08}
        />
      </mesh>
      {/* Glass ribbon */}
      <mesh position={[0, height * 0.55, depth / 2 + 0.03]}>
        <boxGeometry args={[width * 0.72, height * 0.55, 0.08]} />
        <meshStandardMaterial
          color="#b8d8ff"
          emissive={palette.glow}
          emissiveIntensity={0.18}
          metalness={0.3}
          roughness={0.2}
        />
      </mesh>
      <mesh castShadow position={[0, height + 0.2, 0]}>
        <boxGeometry args={[width + 0.3, 0.35, depth + 0.3]} />
        <meshStandardMaterial color={palette.trim} />
      </mesh>
      {/* Twin tower for style 3 */}
      {style === 3 && (
        <mesh castShadow receiveShadow position={[width * 0.85, height * 0.7, 0]}>
          <boxGeometry args={[width * 0.7, height * 0.7, depth * 0.85]} />
          <meshStandardMaterial color={palette.wall} roughness={0.6} />
        </mesh>
      )}
      {/* Antenna for tall towers */}
      {style === 0 && height > 12 && (
        <mesh castShadow position={[0, height + 1.4, 0]}>
          <cylinderGeometry args={[0.08, 0.12, 2.4, 8]} />
          <meshStandardMaterial color="#d0d6de" metalness={0.6} />
        </mesh>
      )}
      {/* Floor bands */}
      {Array.from({ length: Math.min(Math.floor(height / 3), 6) }).map((_, i) => (
        <mesh
          key={i}
          position={[width / 2 + 0.02, 1.4 + i * 2.6, 0]}
        >
          <boxGeometry args={[0.06, 0.9, depth * 0.7]} />
          <meshStandardMaterial
            color="#dcefff"
            emissive="#7eb6ff"
            emissiveIntensity={0.2}
          />
        </mesh>
      ))}
    </RigidBody>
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
      position={[0, height + 1.2, 0]}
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

/**
 * The player's garage — a drive-in home base, not a box.
 * Bay opens toward town (-Z). Car spawns inside facing out — "leaving the garage".
 */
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
  const wall = "#4f74a8";
  const trim = "#243248";
  // Opening faces town (-Z); back wall is +Z
  const backZ = d / 2 - 0.15;
  const openZ = -d / 2 + 0.15;

  return (
    <group position={position}>
      <RigidBody type="fixed" colliders="cuboid">
        {/* Back wall (+Z) */}
        <mesh castShadow receiveShadow position={[0, h / 2, backZ]}>
          <boxGeometry args={[w, h, 0.3]} />
          <meshStandardMaterial color={wall} roughness={0.7} />
        </mesh>
        {/* Side walls */}
        <mesh castShadow receiveShadow position={[-w / 2 + 0.15, h / 2, 0]}>
          <boxGeometry args={[0.3, h, d]} />
          <meshStandardMaterial color={wall} roughness={0.7} />
        </mesh>
        <mesh castShadow receiveShadow position={[w / 2 - 0.15, h / 2, 0]}>
          <boxGeometry args={[0.3, h, d]} />
          <meshStandardMaterial color={wall} roughness={0.7} />
        </mesh>
        {/* Roof */}
        <mesh castShadow receiveShadow position={[0, h + 0.15, 0]}>
          <boxGeometry args={[w + 0.5, 0.3, d + 0.5]} />
          <meshStandardMaterial color={trim} roughness={0.8} />
        </mesh>
        {/* Header above the bay opening (-Z) */}
        <mesh castShadow position={[0, h - 0.45, openZ]}>
          <boxGeometry args={[w, 0.9, 0.3]} />
          <meshStandardMaterial color={wall} roughness={0.7} />
        </mesh>
        {/* Workbench along the back wall */}
        <mesh castShadow position={[-w / 2 + 1.6, 0.55, backZ - 0.75]}>
          <boxGeometry args={[2.6, 1.1, 1.1]} />
          <meshStandardMaterial color="#5c5346" roughness={0.85} />
        </mesh>
        {/* Tire stack */}
        {[0.26, 0.72, 1.18].map((y, i) => (
          <mesh key={i} castShadow position={[w / 2 - 1.3, y, backZ - 1.05]}>
            <cylinderGeometry args={[0.52, 0.52, 0.4, 14]} />
            <meshStandardMaterial color="#15181c" roughness={0.9} />
          </mesh>
        ))}
      </RigidBody>

      {/* Concrete apron rolling out toward town */}
      <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, -2]}>
        <planeGeometry args={[w + 1, d + 8]} />
        <meshStandardMaterial color="#6d7480" roughness={0.95} />
      </mesh>
      {/* Tool board on the back wall */}
      <mesh position={[1.2, 1.9, backZ - 0.17]}>
        <boxGeometry args={[2.2, 1.3, 0.06]} />
        <meshStandardMaterial color="#7a4a35" roughness={0.8} />
      </mesh>
      {/* Interior ceiling strip light */}
      <mesh position={[0, h - 0.2, 0]}>
        <boxGeometry args={[2.6, 0.08, 0.3]} />
        <meshStandardMaterial
          color="#fff7dd"
          emissive="#ffedb8"
          emissiveIntensity={1.1}
        />
      </mesh>
      <pointLight position={[0, h - 0.6, 0]} color="#ffedb8" intensity={9} distance={12} />
      {/* Sign above the bay (facing town) */}
      <mesh castShadow position={[0, h + 0.85, openZ - 0.1]}>
        <boxGeometry args={[3.6, 0.85, 0.18]} />
        <meshStandardMaterial color={trim} roughness={0.6} />
      </mesh>
      <mesh position={[0, h + 0.85, openZ - 0.2]}>
        <boxGeometry args={[3.3, 0.55, 0.02]} />
        <meshStandardMaterial
          color="#9ed7ff"
          emissive="#4aa3ff"
          emissiveIntensity={0.6}
        />
      </mesh>
      <Html
        position={[0, h + 0.85, openZ - 0.35]}
        center
        distanceFactor={14}
        style={{ pointerEvents: "none" }}
      >
        <div className="garage-sign">HOME GARAGE</div>
      </Html>
      {/* Future hook: park / swap cars here */}
      <Html
        position={[0, 1.2, openZ - 0.2]}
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
      <mesh castShadow position={[0, 0.75, 0]}>
        <cylinderGeometry args={[0.18, 0.26, 1.5, 7]} />
        <meshStandardMaterial color="#5a4030" roughness={0.9} />
      </mesh>
      <mesh castShadow position={[0, 2.1, 0]}>
        <icosahedronGeometry args={[1.15, 0]} />
        <meshStandardMaterial color="#2f6e3c" roughness={0.85} />
      </mesh>
      <mesh castShadow position={[0.35, 2.55, -0.2]}>
        <icosahedronGeometry args={[0.7, 0]} />
        <meshStandardMaterial color="#3a8350" roughness={0.85} />
      </mesh>
    </group>
  );
}

function StreetLamp({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh castShadow position={[0, 2, 0]}>
        <cylinderGeometry args={[0.08, 0.12, 4, 8]} />
        <meshStandardMaterial color="#2a3038" metalness={0.4} />
      </mesh>
      <mesh position={[0.55, 3.9, 0]}>
        <boxGeometry args={[1.1, 0.08, 0.08]} />
        <meshStandardMaterial color="#2a3038" />
      </mesh>
      <mesh position={[1.0, 3.7, 0]}>
        <sphereGeometry args={[0.18, 10, 10]} />
        <meshStandardMaterial
          color="#fff2c8"
          emissive="#ffd27a"
          emissiveIntensity={0.85}
        />
      </mesh>
    </group>
  );
}

function starterDims(kind: string, level: number) {
  const base =
    kind === "town_center"
      ? { w: 7.2, h: 7.5, d: 6.2 }
      : kind === "garage"
        ? { w: 7.5, h: 3.6, d: 6 }
        : kind === "fuel_station"
          ? { w: 5.5, h: 3.2, d: 4.5 }
          : kind === "coffee_shop"
            ? { w: 4.8, h: 3.4, d: 4.2 }
            : kind === "workshop"
              ? { w: 5.6, h: 3.8, d: 5 }
              : { w: 4.6, h: 3.5, d: 4 };
  return {
    w: base.w,
    d: base.d,
    h: base.h + Math.max(0, level - 1) * 1.7,
  };
}

function windowSlots(
  dims: { w: number; h: number; d: number },
  level: number,
) {
  const floors = Math.min(1 + level, 5);
  const slots: Array<{ pos: [number, number, number]; size: [number, number, number] }> = [];
  for (let f = 0; f < floors; f++) {
    const y = 1.5 + f * 1.7;
    if (y > dims.h - 0.6) break;
    slots.push({
      pos: [-dims.w * 0.22, y, dims.d / 2 + 0.03],
      size: [0.7, 0.85, 0.08],
    });
    slots.push({
      pos: [dims.w * 0.22, y, dims.d / 2 + 0.03],
      size: [0.7, 0.85, 0.08],
    });
  }
  return slots;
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
  garage: { wall: "#4f74a8", trim: "#243248", accent: "#7eb0e8" },
  starter_home: { wall: "#c98462", trim: "#5a3428", accent: "#e8b892" },
  town_center: { wall: "#5d9370", trim: "#2a4032", accent: "#9fd4ae" },
  fuel_station: { wall: "#d4a054", trim: "#5a4020", accent: "#f0c878" },
  coffee_shop: { wall: "#8f6b4d", trim: "#3a2a1e", accent: "#c49a72" },
  workshop: { wall: "#6e7784", trim: "#2c323c", accent: "#a8b0bc" },
};

const REPO_PALETTES = [
  { wall: "#5b4f9a", trim: "#2a2448", glow: "#9b7dff" },
  { wall: "#3d6d8c", trim: "#1c3344", glow: "#6ec8ff" },
  { wall: "#6a5a48", trim: "#32281e", glow: "#e0b888" },
  { wall: "#4a6d5c", trim: "#20342c", glow: "#7ed9b0" },
  { wall: "#7a4e6a", trim: "#3a2434", glow: "#e89bc8" },
  { wall: "#4e5a72", trim: "#242c3a", glow: "#9eb6ff" },
] as const;

const TREE_SPOTS: [number, number][] = [
  [-22, 14],
  [-18, -12],
  [22, 10],
  [16, -18],
  [-28, -4],
  [26, -8],
  [-14, 22],
  [12, 24],
  [-32, 18],
  [30, -22],
  [-10, 30],
  [18, 28],
];

const LAMP_SPOTS: [number, number][] = [
  [-7, 8],
  [7, 8],
  [-7, -8],
  [7, -8],
  [-7, -28],
  [7, -28],
  [-24, -20],
  [24, -20],
];
