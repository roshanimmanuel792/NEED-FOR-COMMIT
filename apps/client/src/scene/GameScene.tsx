import type { GeneratedWorldLayout } from "@nfc/world";
import type { VehicleState } from "@nfc/types";
import type { RapierRigidBody } from "@react-three/rapier";
import { Sky } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useRef, type RefObject } from "react";
import * as THREE from "three";
import { StarterTown, type PlotConstruction } from "./StarterTown";
import { Vehicle } from "./Vehicle";
import { FollowCamera } from "./FollowCamera";
import { RemoteVehicles } from "./RemoteVehicles";
import { SKY } from "./world/palette";

export function GameScene({
  layout,
  onVehicleState,
  growthPlots,
  constructionPlots,
}: {
  layout: GeneratedWorldLayout;
  onVehicleState?: (state: VehicleState) => void;
  growthPlots?: Set<string>;
  constructionPlots?: Map<string, PlotConstruction>;
}) {
  const vehicleRef = useRef<RapierRigidBody>(null);

  return (
    <>
      {/* Late golden hour: low warm key, cool sky fill, long shadows. */}
      <Sky
        distance={4000}
        sunPosition={[120, 22, -70]}
        turbidity={7.5}
        rayleigh={2.1}
        mieCoefficient={0.007}
        mieDirectionalG={0.87}
      />
      <SunRig target={vehicleRef} />
      <hemisphereLight args={[SKY.skyFill, SKY.groundBounce, 0.85]} />
      <ambientLight intensity={0.16} color="#ffe4c8" />

      <StarterTown
        layout={layout}
        growthPlots={growthPlots}
        constructionPlots={constructionPlots}
      />
      <Vehicle spawn={layout.spawnPoint} bodyRef={vehicleRef} onState={onVehicleState} />
      <RemoteVehicles />
      <FollowCamera target={vehicleRef} />
    </>
  );
}

/**
 * Key light whose shadow frustum tracks the car.
 *
 * A fixed 110m shadow camera meant shadows simply stopped existing once you
 * drove out of the starter town — the exact moment the world most needed
 * grounding. The frustum now follows the vehicle and is snapped to a 2m grid so
 * the shadow map does not crawl while driving.
 */
function SunRig({ target }: { target: RefObject<RapierRigidBody | null> }) {
  const lightRef = useRef<THREE.DirectionalLight>(null);
  const [sx, sy, sz] = SKY.sunPosition;

  useFrame(() => {
    const body = target.current;
    const light = lightRef.current;
    if (!body || !light) return;
    const t = body.translation();
    const gx = Math.round(t.x / 2) * 2;
    const gz = Math.round(t.z / 2) * 2;
    light.position.set(gx + sx, sy, gz + sz);
    // R3F attaches the child object3D as the light target — move that, not a separate primitive.
    light.target.position.set(gx, 0, gz);
  });

  return (
    <directionalLight
      ref={lightRef}
      castShadow
      position={SKY.sunPosition}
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
    >
      <object3D />
    </directionalLight>
  );
}
