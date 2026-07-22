import type { GeneratedWorldLayout } from "@nfc/world";
import { RigidBody } from "@react-three/rapier";

const BUILDING_COLORS: Record<string, string> = {
  garage: "#4a6fa5",
  starter_home: "#c4785a",
  town_center: "#5c8a6e",
  fuel_station: "#d4a054",
  coffee_shop: "#8b6b4a",
  workshop: "#6b7280",
};

export function StarterTown({ layout }: { layout: GeneratedWorldLayout }) {
  return (
    <group>
      <RigidBody type="fixed" colliders="cuboid">
        <mesh receiveShadow rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]}>
          <planeGeometry args={[200, 200]} />
          <meshStandardMaterial color="#4f7a4a" />
        </mesh>
      </RigidBody>

      <mesh receiveShadow position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[10, 80]} />
        <meshStandardMaterial color="#3a3f48" />
      </mesh>
      <mesh receiveShadow position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.25, 80]} />
        <meshStandardMaterial color="#d4c48a" />
      </mesh>

      <mesh receiveShadow position={[0, 0.02, -20]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
        <planeGeometry args={[8, 60]} />
        <meshStandardMaterial color="#3a3f48" />
      </mesh>

      {layout.starterPlots.map((plot) => (
        <Building
          key={plot.id}
          kind={plot.kind}
          position={plot.position}
          level={plot.buildingLevel ?? 1}
        />
      ))}

      {TREE_SPOTS.map(([x, z], i) => (
        <Tree key={i} position={[x, 0, z]} />
      ))}
    </group>
  );
}

function Building({
  kind,
  position,
  level,
}: {
  kind: string;
  position: [number, number, number];
  level: number;
}) {
  const color = BUILDING_COLORS[kind] ?? "#7a8494";
  const baseHeight = kind === "town_center" ? 6 : kind === "garage" ? 3.2 : 2.8;
  const height = baseHeight + Math.max(0, level - 1) * 1.6;
  const width = kind === "garage" ? 6 : 4;
  const depth = kind === "garage" ? 5 : 3.5;

  return (
    <RigidBody type="fixed" colliders="cuboid" position={position}>
      <mesh castShadow receiveShadow position={[0, height / 2, 0]}>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial color={color} roughness={0.75} />
      </mesh>
      <mesh castShadow position={[0, height + 0.25, 0]}>
        <boxGeometry args={[width + 0.3, 0.4, depth + 0.3]} />
        <meshStandardMaterial color="#2c3340" />
      </mesh>
      {level > 1 &&
        Array.from({ length: Math.min(level - 1, 4) }).map((_, i) => (
          <mesh
            key={i}
            castShadow
            position={[width * 0.35, 1.2 + i * 1.4, depth * 0.35]}
          >
            <boxGeometry args={[0.35, 0.55, 0.2]} />
            <meshStandardMaterial color="#dce9f5" emissive="#7eb6ff" emissiveIntensity={0.25} />
          </mesh>
        ))}
    </RigidBody>
  );
}

function Tree({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh castShadow position={[0, 0.8, 0]}>
        <cylinderGeometry args={[0.2, 0.28, 1.6, 6]} />
        <meshStandardMaterial color="#5c4030" />
      </mesh>
      <mesh castShadow position={[0, 2.2, 0]}>
        <coneGeometry args={[1.2, 2.4, 7]} />
        <meshStandardMaterial color="#2f6b3a" />
      </mesh>
    </group>
  );
}

const TREE_SPOTS: [number, number][] = [
  [-22, 14],
  [-18, -12],
  [22, 10],
  [16, -18],
  [-28, -4],
  [26, -8],
  [-14, 22],
  [12, 24],
];
