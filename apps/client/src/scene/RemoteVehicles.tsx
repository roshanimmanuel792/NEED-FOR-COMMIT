import { useFrame } from "@react-three/fiber";
import { Html } from "@react-three/drei";
import { useRef } from "react";
import * as THREE from "three";
import { useMultiplayerStore } from "../state/multiplayerStore";

/** Simple remote car — presentation only, no local physics authority */
export function RemoteVehicles() {
  const groupRef = useRef<THREE.Group>(null);
  // Subscribe so React remounts when players join/leave
  const remotes = useMultiplayerStore((s) => s.remotes);
  const entries = Object.values(remotes);

  useFrame(() => {
    const latest = useMultiplayerStore.getState().remotes;
    const root = groupRef.current;
    if (!root) return;
    for (const child of root.children) {
      const id = child.name;
      const remote = latest[id];
      if (!remote?.state) {
        child.visible = false;
        continue;
      }
      child.visible = true;
      child.position.set(
        remote.state.position[0],
        remote.state.position[1],
        remote.state.position[2],
      );
      child.quaternion.set(
        remote.state.rotation[0],
        remote.state.rotation[1],
        remote.state.rotation[2],
        remote.state.rotation[3],
      );
    }
  });

  return (
    <group ref={groupRef}>
      {entries.map((remote) => (
        <group key={remote.playerId} name={remote.playerId} visible={Boolean(remote.state)}>
          <Html
            center
            position={[0, 2.05, 0]}
            distanceFactor={14}
            style={{ pointerEvents: "none" }}
          >
            <div className="player-nametag">
              <span className="player-nametag__dot" />
              {remote.displayName}
            </div>
          </Html>
          <mesh castShadow position={[0, 0.45, 0]}>
            <boxGeometry args={[1.8, 0.55, 3.6]} />
            <meshStandardMaterial color="#f0a05a" metalness={0.3} roughness={0.45} />
          </mesh>
          <mesh castShadow position={[0, 0.95, -0.2]}>
            <boxGeometry args={[1.5, 0.5, 1.8]} />
            <meshStandardMaterial color="#1a2a32" />
          </mesh>
        </group>
      ))}
    </group>
  );
}
