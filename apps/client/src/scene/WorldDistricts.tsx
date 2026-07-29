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
      {[-22, -8, 6, 20].map((dx, i) => {
        const h = 5 + i * 2.4;
        return (
          <group key={dx}>
            <mesh castShadow position={[x + dx, h / 2, z + (i % 2 ? 12 : -10)]}>
              <boxGeometry args={[7, h, 7]} />
              <meshStandardMaterial color="#4a5560" roughness={0.95} />
            </mesh>
            <mesh position={[x + dx, h + 0.6, z + (i % 2 ? 12 : -10)]}>
              <boxGeometry args={[5, 1.2, 5]} />
              <meshStandardMaterial color="#3a424c" />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function DistrictProps({ region }: { region: DistrictRegion }) {
  const [x, , z] = region.center;
  if (region.terrain === "coast") return <HarborDistrict x={x} z={z} />;
  if (region.terrain === "industrial") return <IndustrialDistrict x={x} z={z} />;
  if (region.terrain === "airport") return <AirportDistrict x={x} z={z} />;
  if (region.terrain === "mountain") return <MountainDistrict x={x} z={z} />;
  if (region.terrain === "future") return <AiDistrict x={x} z={z} />;
  return <DowntownBlocks x={x} z={z} />;
}

function HarborDistrict({ x, z }: { x: number; z: number }) {
  return (
    <group>
      <mesh receiveShadow position={[x - 34, 0.06, z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[30, 82]} />
        <meshStandardMaterial color="#2a7a92" metalness={0.4} roughness={0.25} />
      </mesh>
      {/* Quay wall */}
      <mesh castShadow position={[x - 18, 0.7, z]}>
        <boxGeometry args={[2.2, 1.4, 80]} />
        <meshStandardMaterial color="#6a6258" roughness={0.9} />
      </mesh>
      {[-28, -8, 12, 30].map((dz, i) => (
        <group key={dz}>
          <mesh castShadow position={[x + 8, 2.8 + i * 0.3, z + dz]}>
            <boxGeometry args={[14, 5.6 + i * 0.6, 9]} />
            <meshStandardMaterial color={i % 2 ? "#4d7f84" : "#5a7078"} roughness={0.7} />
          </mesh>
          <mesh position={[x + 8, 4.2 + i * 0.3, z + dz + 4.6]}>
            <boxGeometry args={[9, 2, 0.12]} />
            <meshStandardMaterial
              color="#c8e8ff"
              emissive="#ffb86b"
              emissiveIntensity={0.2}
            />
          </mesh>
          {/* Crane */}
          <mesh castShadow position={[x - 8, 7, z + dz]}>
            <cylinderGeometry args={[0.35, 0.5, 14, 8]} />
            <meshStandardMaterial color="#c45d38" metalness={0.35} />
          </mesh>
          <mesh castShadow position={[x - 14, 13.5, z + dz]}>
            <boxGeometry args={[12, 0.4, 0.4]} />
            <meshStandardMaterial color="#c45d38" metalness={0.35} />
          </mesh>
        </group>
      ))}
      <mesh castShadow position={[x - 24, 0.55, z]}>
        <boxGeometry args={[16, 0.45, 5]} />
        <meshStandardMaterial color="#6b5340" />
      </mesh>
    </group>
  );
}

function IndustrialDistrict({ x, z }: { x: number; z: number }) {
  return (
    <group>
      {[-30, -8, 14, 34].map((dz, i) => (
        <group key={dz}>
          <mesh castShadow position={[x + (i % 2) * 16 - 8, 4.5, z + dz]}>
            <boxGeometry args={[16, 9, 11]} />
            <meshStandardMaterial
              color={i % 2 ? "#8a6448" : "#6a737c"}
              roughness={0.82}
            />
          </mesh>
          <mesh castShadow position={[x + (i % 2) * 16 - 8, 9.3, z + dz]}>
            <boxGeometry args={[17, 0.5, 12]} />
            <meshStandardMaterial color="#4a5058" />
          </mesh>
          <mesh castShadow position={[x + 14, 10, z + dz]}>
            <cylinderGeometry args={[1.6, 2.4, 20, 12]} />
            <meshStandardMaterial color="#5a6068" metalness={0.4} />
          </mesh>
          <mesh castShadow position={[x - 16, 3.2, z + dz + 8]}>
            <cylinderGeometry args={[2.8, 2.8, 5.5, 14]} />
            <meshStandardMaterial color="#7a6a50" metalness={0.25} roughness={0.6} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

function AirportDistrict({ x, z }: { x: number; z: number }) {
  return (
    <group>
      <mesh receiveShadow position={[x, 0.06, z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[120, 22]} />
        <meshStandardMaterial color="#343c46" roughness={0.85} />
      </mesh>
      <mesh position={[x, 0.07, z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.2, 20]} />
        <meshStandardMaterial color="#e8d998" />
      </mesh>
      {[-40, -20, 0, 20, 40].map((dx) => (
        <mesh
          key={dx}
          receiveShadow
          position={[x + dx, 0.075, z]}
          rotation={[-Math.PI / 2, 0, 0]}
        >
          <planeGeometry args={[3.5, 1.2]} />
          <meshStandardMaterial color="#e8eef4" />
        </mesh>
      ))}
      <mesh castShadow position={[x, 4.8, z - 26]}>
        <boxGeometry args={[56, 9.6, 18]} />
        <meshStandardMaterial color="#aeb9c4" metalness={0.35} roughness={0.45} />
      </mesh>
      <mesh position={[x, 6.2, z - 16.9]}>
        <boxGeometry args={[42, 4, 0.25]} />
        <meshStandardMaterial
          color="#d7ecff"
          emissive="#ffc07a"
          emissiveIntensity={0.25}
        />
      </mesh>
      <mesh castShadow position={[x + 28, 2.2, z - 10]}>
        <boxGeometry args={[12, 4.4, 8]} />
        <meshStandardMaterial color="#8a94a0" />
      </mesh>
    </group>
  );
}

function MountainDistrict({ x, z }: { x: number; z: number }) {
  return (
    <group>
      {[-38, -14, 10, 34, 48].map((dx, i) => (
        <mesh
          key={dx}
          castShadow
          position={[x + dx, 8 + i * 1.8, z + (i % 2 ? 14 : -12)]}
        >
          <coneGeometry args={[12 + (i % 3), 16 + i * 3.5, 6]} />
          <meshStandardMaterial
            color={i % 2 ? "#617058" : "#748565"}
            roughness={0.95}
          />
        </mesh>
      ))}
      {/* Snow caps */}
      {[10, 34].map((dx, i) => (
        <mesh
          key={`snow-${dx}`}
          position={[x + dx, 18 + i * 2, z + (i % 2 ? 14 : -12)]}
        >
          <coneGeometry args={[4.5, 5, 6]} />
          <meshStandardMaterial color="#e8eef2" roughness={0.8} />
        </mesh>
      ))}
    </group>
  );
}

function AiDistrict({ x, z }: { x: number; z: number }) {
  return (
    <group>
      {[-30, -5, 22].map((dx, i) => (
        <group key={dx}>
          <mesh
            castShadow
            position={[x + dx, 11 + i * 2.5, z + (i % 2 ? -12 : 10)]}
          >
            <cylinderGeometry args={[5.5, 8.5, 22 + i * 6, 6]} />
            <meshStandardMaterial
              color="#5a6a88"
              emissive="#3a4a68"
              emissiveIntensity={0.18}
              metalness={0.55}
              roughness={0.28}
            />
          </mesh>
          <mesh position={[x + dx, 15 + i * 2.5, z + (i % 2 ? -12 : 10)]}>
            <torusGeometry args={[6.8, 0.18, 8, 24]} />
            <meshStandardMaterial
              color="#9eb6ff"
              emissive="#6e8cff"
              emissiveIntensity={0.35}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

const DOWNTOWN_WALLS = [
  "#6a90a8", "#5d7f96", "#79808f", "#8a94a2", "#4f6e85", "#67788c", "#7a8fa0",
];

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

  for (let gx = 0; gx < 5; gx++) {
    for (let gz = 0; gz < 4; gz++) {
      const n = ((gx * 73856093) ^ (gz * 19349663)) >>> 0;
      if ((gx === 2 && gz === 1) || (gx === 1 && gz === 2)) continue;
      towers.push({
        dx: -36 + gx * 18 + ((n >> 3) % 4) - 1.5,
        dz: -28 + gz * 16 + ((n >> 5) % 4) - 1.5,
        w: 6.2 + (n % 4) * 1.3,
        d: 6.2 + ((n >> 2) % 4) * 1.1,
        h: 9 + (n % 10) * 2.8,
        wall: DOWNTOWN_WALLS[n % DOWNTOWN_WALLS.length]!,
        setback: n % 3 !== 1,
      });
    }
  }

  return (
    <group>
      <mesh receiveShadow position={[x, 0.03, z]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[8, 78]} />
        <meshStandardMaterial color="#353c48" roughness={0.88} />
      </mesh>
      <mesh
        receiveShadow
        position={[x, 0.03, z - 2]}
        rotation={[-Math.PI / 2, 0, Math.PI / 2]}
      >
        <planeGeometry args={[8, 88]} />
        <meshStandardMaterial color="#353c48" roughness={0.88} />
      </mesh>
      <mesh receiveShadow position={[x - 6, 0.035, z + 4]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[18, 14]} />
        <meshStandardMaterial color="#7d8694" roughness={0.9} />
      </mesh>
      <mesh castShadow position={[x - 6, 1.6, z + 4]}>
        <cylinderGeometry args={[1.2, 1.7, 3.2, 10]} />
        <meshStandardMaterial color="#9fb4c8" metalness={0.45} roughness={0.4} />
      </mesh>

      {towers.map((t, i) => (
        <group key={i}>
          <mesh castShadow position={[x + t.dx, t.h * 0.55, z + t.dz]}>
            <boxGeometry args={[t.w, t.h * 0.55 * 2, t.d]} />
            <meshStandardMaterial color={t.wall} roughness={0.48} metalness={0.18} />
          </mesh>
          {t.setback && (
            <mesh castShadow position={[x + t.dx, t.h + t.h * 0.18, z + t.dz]}>
              <boxGeometry args={[t.w * 0.62, t.h * 0.36, t.d * 0.62]} />
              <meshStandardMaterial color={t.wall} roughness={0.52} />
            </mesh>
          )}
          <mesh castShadow position={[x + t.dx, t.h + 0.2, z + t.dz]}>
            <boxGeometry args={[t.w + 0.35, 0.35, t.d + 0.35]} />
            <meshStandardMaterial color="#2c3540" />
          </mesh>
          <mesh position={[x + t.dx, t.h * 0.5, z + t.dz + t.d / 2 + 0.06]}>
            <boxGeometry args={[t.w * 0.68, t.h * 0.55, 0.1]} />
            <meshStandardMaterial
              color="#c6e2ff"
              emissive="#ffb86b"
              emissiveIntensity={0.22}
            />
          </mesh>
          {/* Crown */}
          <mesh castShadow position={[x + t.dx, t.h + (t.setback ? t.h * 0.4 : 0.9), z + t.dz]}>
            <boxGeometry args={[t.w * 0.28, 1.4, 0.22]} />
            <meshStandardMaterial color="#2c3540" metalness={0.35} />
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
        <planeGeometry args={[0.28, size[1] * 0.92]} />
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
      <mesh castShadow position={horizontal ? [-6.5, 0.8, 0] : [0, 0.8, -6.5]}>
        <boxGeometry args={[0.7, 4.2, 0.7]} />
        <meshStandardMaterial color="#3a424c" />
      </mesh>
      <mesh castShadow position={horizontal ? [6.5, 0.8, 0] : [0, 0.8, 6.5]}>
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
