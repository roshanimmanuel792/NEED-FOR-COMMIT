import type { GeneratedWorldLayout } from "@nfc/world";
import type { VehicleState } from "@nfc/types";
import type { RapierRigidBody } from "@react-three/rapier";
import { useRef } from "react";
import { StarterTown } from "./StarterTown";
import { Vehicle } from "./Vehicle";
import { FollowCamera } from "./FollowCamera";
import { RemoteVehicles } from "./RemoteVehicles";

export function GameScene({
  layout,
  onVehicleState,
  growthPlots,
}: {
  layout: GeneratedWorldLayout;
  onVehicleState?: (state: VehicleState) => void;
  growthPlots?: Set<string>;
}) {
  const vehicleRef = useRef<RapierRigidBody>(null);

  return (
    <>
      <hemisphereLight args={["#d7ebff", "#4a5d42", 0.65]} />
      <directionalLight
        castShadow
        position={[42, 55, 18]}
        intensity={1.55}
        shadow-mapSize={[2048, 2048]}
        shadow-camera-far={220}
        shadow-camera-left={-80}
        shadow-camera-right={80}
        shadow-camera-top={80}
        shadow-camera-bottom={-80}
        shadow-bias={-0.0002}
      />
      <ambientLight intensity={0.32} />

      <StarterTown layout={layout} growthPlots={growthPlots} />
      <Vehicle spawn={layout.spawnPoint} bodyRef={vehicleRef} onState={onVehicleState} />
      <RemoteVehicles />
      <FollowCamera target={vehicleRef} />
    </>
  );
}
