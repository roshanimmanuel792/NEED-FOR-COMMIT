import type { GeneratedWorldLayout } from "@nfc/world";
import type { VehicleState } from "@nfc/types";
import type { RapierRigidBody } from "@react-three/rapier";
import { Sky } from "@react-three/drei";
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
      {/* Warm dusk atmosphere — stylized indie-racer city */}
      <Sky
        sunPosition={[80, 18, -40]}
        turbidity={6}
        rayleigh={1.4}
        mieCoefficient={0.006}
        mieDirectionalG={0.85}
        inclination={0.48}
        azimuth={0.28}
      />
      <hemisphereLight args={["#ffd7a8", "#3d4a3a", 0.55]} />
      <directionalLight
        castShadow
        position={[55, 28, -25]}
        intensity={1.85}
        color="#ffc88a"
        shadow-mapSize={[2048, 2048]}
        shadow-camera-far={160}
        shadow-camera-left={-55}
        shadow-camera-right={55}
        shadow-camera-top={55}
        shadow-camera-bottom={-55}
        shadow-bias={-0.00025}
      />
      <ambientLight intensity={0.22} color="#ffe8d0" />
      <pointLight position={[0, 12, -20]} color="#ffb86b" intensity={12} distance={70} />

      <StarterTown layout={layout} growthPlots={growthPlots} />
      <Vehicle spawn={layout.spawnPoint} bodyRef={vehicleRef} onState={onVehicleState} />
      <RemoteVehicles />
      <FollowCamera target={vehicleRef} />
    </>
  );
}
