import type { GeneratedWorldLayout } from "@nfc/world";
import type { RapierRigidBody } from "@react-three/rapier";
import { useRef } from "react";
import { StarterTown } from "./StarterTown";
import { Vehicle } from "./Vehicle";
import { FollowCamera } from "./FollowCamera";

export function GameScene({ layout }: { layout: GeneratedWorldLayout }) {
  const vehicleRef = useRef<RapierRigidBody>(null);

  return (
    <>
      <hemisphereLight args={["#cfe6ff", "#3d4a38", 0.55]} />
      <directionalLight
        castShadow
        position={[30, 40, 10]}
        intensity={1.35}
        shadow-mapSize={[2048, 2048]}
      />
      <ambientLight intensity={0.25} />

      <StarterTown layout={layout} />
      <Vehicle spawn={layout.spawnPoint} bodyRef={vehicleRef} />
      <FollowCamera target={vehicleRef} />
    </>
  );
}
