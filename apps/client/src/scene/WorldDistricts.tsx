import { Html } from "@react-three/drei";
import { RigidBody } from "@react-three/rapier";
import type { DistrictType } from "@nfc/types";
import type { DistrictRegion, GeneratedWorldLayout } from "@nfc/world";

const DISPLAY: Record<DistrictType, string> = {
  starter_town: "Starter Town",
  downtown: "Downtown",
  harbor: "Harbor",
  industrial: "Industrial",
  airport: "Airport",
  mountains: "Mountain Highway",
  ai_district: "AI District",
};

export function WorldDistricts({ layout }: { layout: GeneratedWorldLayout }) {
  const unlocked = new Set(
    layout.unlockedDistricts ?? ["starter_town", "downtown"],
  );
  return (
    <group>
      {layout.districtRegions
        .filter((region) => region.type !== "starter_town")
        .map((region) => (
          <District
            key={region.type}
            region={region}
            unlocked={unlocked.has(region.type)}
          />
        ))}
      <Highway position={[0, 0.04, -110]} size={[11, 150]} />
      <Highway position={[-62, 0.041, -105]} size={[125, 10]} />
      <Highway position={[62, 0.041, -105]} size={[125, 10]} />
      <Highway position={[0, 0.042, -205]} size={[11, 95]} />
      <Highway position={[-66, 0.043, -220]} size={[130, 10]} />
      <Highway position={[66, 0.043, -220]} size={[130, 10]} />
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
  unlocked,
}: {
  region: DistrictRegion;
  unlocked: boolean;
}) {
  const [x, , z] = region.center;
  const [width, depth] = region.size;
  // Opaque grounds only — no see-through blocks
  const ground = unlocked ? region.accent : "#3a4650";
  return (
    <group>
      <mesh receiveShadow position={[x, 0.012, z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, depth]} />
        <meshStandardMaterial color={ground} roughness={0.92} />
      </mesh>
      {!unlocked && (
        <mesh receiveShadow position={[x, 0.02, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[width * 0.92, depth * 0.92]} />
          <meshStandardMaterial color="#2a333c" roughness={1} />
        </mesh>
      )}
      <Html
        center
        position={[x, 8, z]}
        distanceFactor={35}
        style={{ pointerEvents: "none" }}
      >
        <div className={`district-label ${unlocked ? "is-open" : ""}`}>
          <span>{unlocked ? "OPEN" : "LOCKED"}</span>
          <strong>{DISPLAY[region.type]}</strong>
        </div>
      </Html>
      {unlocked ? (
        <DistrictProps region={region} />
      ) : (
        <LockedSilhouette region={region} />
      )}
    </group>
  );
}

function LockedSilhouette({ region }: { region: DistrictRegion }) {
  const [x, , z] = region.center;
  return (
    <group>
      {[-18, 0, 18].map((dx, i) => (
        <mesh
          key={dx}
          castShadow
          position={[x + dx, 3 + i, z + (i % 2 ? 10 : -8)]}
        >
          <boxGeometry args={[8, 6 + i * 2, 8]} />
          <meshStandardMaterial color="#4a5560" roughness={0.95} />
        </mesh>
      ))}
    </group>
  );
}

function DistrictProps({ region }: { region: DistrictRegion }) {
  const [x, , z] = region.center;
  if (region.terrain === "coast") {
    return (
      <group>
        <mesh
          receiveShadow
          position={[x - 34, 0.08, z]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[28, 78]} />
          <meshStandardMaterial
            color="#2f7f98"
            metalness={0.35}
            roughness={0.28}
          />
        </mesh>
        {[-24, -4, 16].map((dz, i) => (
          <group key={dz}>
            <mesh castShadow position={[x + 10, 3.2 + i * 0.4, z + dz]}>
              <boxGeometry args={[16, 6.4 + i, 10]} />
              <meshStandardMaterial color="#4d7f84" roughness={0.7} />
            </mesh>
            <mesh position={[x + 10, 5 + i * 0.4, z + dz + 5.1]}>
              <boxGeometry args={[10, 2.2, 0.12]} />
              <meshStandardMaterial
                color="#c8e8ff"
                emissive="#6ab4ff"
                emissiveIntensity={0.15}
              />
            </mesh>
          </group>
        ))}
        {/* Pier */}
        <mesh castShadow position={[x - 22, 0.5, z]}>
          <boxGeometry args={[14, 0.4, 4]} />
          <meshStandardMaterial color="#6b5340" />
        </mesh>
      </group>
    );
  }
  if (region.terrain === "industrial") {
    return (
      <group>
        {[-28, -2, 24].map((dz, i) => (
          <group key={dz}>
            <mesh
              castShadow
              position={[x + (i % 2) * 18 - 8, 5.5, z + dz]}
            >
              <boxGeometry args={[18, 11, 12]} />
              <meshStandardMaterial
                color={i % 2 ? "#8a6448" : "#6a737c"}
                roughness={0.8}
              />
            </mesh>
            <mesh castShadow position={[x + 16, 11, z + dz]}>
              <cylinderGeometry args={[1.8, 2.6, 22, 12]} />
              <meshStandardMaterial color="#5a6068" metalness={0.35} />
            </mesh>
          </group>
        ))}
      </group>
    );
  }
  if (region.terrain === "airport") {
    return (
      <group>
        <mesh
          receiveShadow
          position={[x, 0.06, z]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[110, 20]} />
          <meshStandardMaterial color="#343c46" roughness={0.85} />
        </mesh>
        <mesh position={[x, 0.07, z]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[2, 18]} />
          <meshStandardMaterial color="#e8d998" />
        </mesh>
        <mesh castShadow position={[x, 4.5, z - 26]}>
          <boxGeometry args={[54, 9, 18]} />
          <meshStandardMaterial color="#aeb9c4" metalness={0.4} roughness={0.45} />
        </mesh>
        <mesh position={[x, 6, z - 17]}>
          <boxGeometry args={[40, 3.5, 0.2]} />
          <meshStandardMaterial
            color="#d7ecff"
            emissive="#8ec4ff"
            emissiveIntensity={0.2}
          />
        </mesh>
      </group>
    );
  }
  if (region.terrain === "mountain") {
    return (
      <group>
        {[-34, -10, 16, 38].map((dx, i) => (
          <mesh
            key={dx}
            castShadow
            position={[x + dx, 7 + i * 2.2, z + (i % 2 ? 16 : -12)]}
          >
            <coneGeometry args={[14, 16 + i * 4, 6]} />
            <meshStandardMaterial
              color={i % 2 ? "#617058" : "#748565"}
              roughness={0.95}
            />
          </mesh>
        ))}
      </group>
    );
  }
  if (region.terrain === "future") {
    return (
      <group>
        {[-28, 0, 28].map((dx, i) => (
          <group key={dx}>
            <mesh
              castShadow
              position={[x + dx, 10 + i * 3, z + (i % 2 ? -12 : 10)]}
            >
              <cylinderGeometry args={[6, 9, 20 + i * 7, 6]} />
              <meshStandardMaterial
                color="#6550a0"
                emissive="#6e4bb0"
                emissiveIntensity={0.22}
                metalness={0.55}
                roughness={0.3}
              />
            </mesh>
            <mesh
              position={[x + dx, 14 + i * 3, z + (i % 2 ? -12 : 10)]}
            >
              <torusGeometry args={[7.2, 0.2, 8, 24]} />
              <meshStandardMaterial
                color="#b79cff"
                emissive="#9b7dff"
                emissiveIntensity={0.4}
              />
            </mesh>
          </group>
        ))}
      </group>
    );
  }
  // Downtown — dense varied block grid, deterministic per position
  return <DowntownBlocks x={x} z={z} />;
}

const DOWNTOWN_WALLS = ["#6a90a8", "#5d7f96", "#79808f", "#8a94a2", "#4f6e85", "#67788c"];

function DowntownBlocks({ x, z }: { x: number; z: number }) {
  const towers: Array<{
    dx: number;
    dz: number;
    w: number;
    d: number;
    h: number;
    wall: string;
    setback: boolean;
  }> = [];

  // 4×4 block grid with deterministic variety
  for (let gx = 0; gx < 4; gx++) {
    for (let gz = 0; gz < 4; gz++) {
      const n = ((gx * 73856093) ^ (gz * 19349663)) >>> 0;
      const dx = -30 + gx * 20 + ((n >> 3) % 5) - 2;
      const dz = -26 + gz * 17 + ((n >> 5) % 5) - 2;
      // Skip a couple of cells to make a plaza
      if ((gx === 1 && gz === 2) || (gx === 2 && gz === 1)) continue;
      towers.push({
        dx,
        dz,
        w: 6.5 + (n % 4) * 1.4,
        d: 6.5 + ((n >> 2) % 4) * 1.2,
        h: 8 + (n % 9) * 3.2,
        wall: DOWNTOWN_WALLS[n % DOWNTOWN_WALLS.length]!,
        setback: n % 3 === 0,
      });
    }
  }

  return (
    <group>
      {/* Inner streets */}
      <mesh receiveShadow position={[x, 0.03, z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[7, 76]} />
        <meshStandardMaterial color="#353c48" roughness={0.88} />
      </mesh>
      <mesh
        receiveShadow
        position={[x, 0.03, z - 4]}
        rotation={[-Math.PI / 2, 0, Math.PI / 2]}
      >
        <planeGeometry args={[7, 82]} />
        <meshStandardMaterial color="#353c48" roughness={0.88} />
      </mesh>
      {/* Central plaza */}
      <mesh receiveShadow position={[x - 8, 0.035, z + 6]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[16, 13]} />
        <meshStandardMaterial color="#7d8694" roughness={0.9} />
      </mesh>
      <mesh castShadow position={[x - 8, 1.4, z + 6]}>
        <cylinderGeometry args={[1.1, 1.5, 2.8, 10]} />
        <meshStandardMaterial color="#9fb4c8" metalness={0.4} roughness={0.4} />
      </mesh>

      {towers.map((t, i) => (
        <group key={i}>
          <mesh castShadow position={[x + t.dx, t.h / 2, z + t.dz]}>
            <boxGeometry args={[t.w, t.h, t.d]} />
            <meshStandardMaterial color={t.wall} roughness={0.5} metalness={0.15} />
          </mesh>
          {/* Setback upper floors on some towers */}
          {t.setback && (
            <mesh castShadow position={[x + t.dx, t.h + t.h * 0.2, z + t.dz]}>
              <boxGeometry args={[t.w * 0.62, t.h * 0.4, t.d * 0.62]} />
              <meshStandardMaterial color={t.wall} roughness={0.55} />
            </mesh>
          )}
          {/* Roof trim */}
          <mesh castShadow position={[x + t.dx, t.h + 0.15, z + t.dz]}>
            <boxGeometry args={[t.w + 0.3, 0.3, t.d + 0.3]} />
            <meshStandardMaterial color="#2c3540" roughness={0.8} />
          </mesh>
          {/* Window ribbon */}
          <mesh position={[x + t.dx, t.h * 0.52, z + t.dz + t.d / 2 + 0.06]}>
            <boxGeometry args={[t.w * 0.7, t.h * 0.6, 0.1]} />
            <meshStandardMaterial
              color="#c6e2ff"
              emissive="#6eafff"
              emissiveIntensity={0.18}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function Highway({
  position,
  size,
}: {
  position: [number, number, number];
  size: [number, number];
}) {
  return (
    <group>
      <mesh receiveShadow position={position} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={size} />
        <meshStandardMaterial color="#353c48" roughness={0.88} />
      </mesh>
      <mesh
        receiveShadow
        position={[position[0], position[1] + 0.01, position[2]]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <planeGeometry args={[0.25, size[1] * 0.92]} />
        <meshStandardMaterial color="#d8c98a" />
      </mesh>
    </group>
  );
}

function AccessGate({ region }: { region: DistrictRegion }) {
  const gate: [number, number] =
    region.type === "downtown"
      ? [0, -55]
      : region.type === "harbor"
        ? [-60, -105]
        : region.type === "industrial"
          ? [60, -105]
          : region.type === "airport"
            ? [0, -170]
            : region.type === "mountains"
              ? [65, -220]
              : [-65, -220];
  const horizontal = Math.abs(gate[0]) < 5;
  return (
    <RigidBody
      type="fixed"
      colliders="cuboid"
      position={[gate[0], 1.35, gate[1]]}
    >
      <mesh castShadow>
        <boxGeometry args={horizontal ? [12, 2.7, 1.2] : [1.2, 2.7, 12]} />
        <meshStandardMaterial
          color="#c45d38"
          emissive="#5a2018"
          emissiveIntensity={0.25}
          roughness={0.55}
        />
      </mesh>
      {/* Gate posts */}
      <mesh
        castShadow
        position={horizontal ? [-6.5, 0.8, 0] : [0, 0.8, -6.5]}
      >
        <boxGeometry args={[0.7, 4.2, 0.7]} />
        <meshStandardMaterial color="#3a424c" />
      </mesh>
      <mesh
        castShadow
        position={horizontal ? [6.5, 0.8, 0] : [0, 0.8, 6.5]}
      >
        <boxGeometry args={[0.7, 4.2, 0.7]} />
        <meshStandardMaterial color="#3a424c" />
      </mesh>
      <Html
        center
        position={[0, 2.4, 0]}
        distanceFactor={18}
        style={{ pointerEvents: "none" }}
      >
        <div className="access-gate-label">
          LV {String(gameplayLevel(region.type))} · {DISPLAY[region.type]}
        </div>
      </Html>
    </RigidBody>
  );
}

function gameplayLevel(type: DistrictType) {
  return {
    starter_town: 1,
    downtown: 1,
    harbor: 8,
    industrial: 10,
    airport: 20,
    mountains: 35,
    ai_district: 40,
  }[type];
}
