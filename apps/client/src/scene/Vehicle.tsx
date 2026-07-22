import { useFrame } from "@react-three/fiber";
import {
  RigidBody,
  type RapierRigidBody,
  useRapier,
} from "@react-three/rapier";
import { useEffect, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import type { VehicleState } from "@nfc/types";
import { useVehicleStore } from "../state/vehicleStore";

const FORWARD = new THREE.Vector3();
const RIGHT = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Arcade-first sedan — docs/VEHICLES.md */
export function Vehicle({
  spawn,
  bodyRef,
  onState,
}: {
  spawn: [number, number, number];
  bodyRef: MutableRefObject<RapierRigidBody | null>;
  onState?: (state: VehicleState) => void;
}) {
  const localRef = useRef<RapierRigidBody>(null);
  const keys = useRef({ up: false, down: false, left: false, right: false });
  const setSpeed = useVehicleStore((s) => s.setSpeed);
  const { rapier, world } = useRapier();
  const networkTimer = useRef(0);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => mapKey(e.code, true);
    const onUp = (e: KeyboardEvent) => mapKey(e.code, false);
    window.addEventListener("keydown", onDown);
    window.addEventListener("keyup", onUp);
    return () => {
      window.removeEventListener("keydown", onDown);
      window.removeEventListener("keyup", onUp);
    };

    function mapKey(code: string, pressed: boolean) {
      if (code === "KeyW" || code === "ArrowUp") keys.current.up = pressed;
      if (code === "KeyS" || code === "ArrowDown") keys.current.down = pressed;
      if (code === "KeyA" || code === "ArrowLeft") keys.current.left = pressed;
      if (code === "KeyD" || code === "ArrowRight") keys.current.right = pressed;
    }
  }, []);

  useFrame((_, dt) => {
    const body = localRef.current;
    if (!body) return;
    bodyRef.current = body;

    const linvel = body.linvel();
    const rot = body.rotation();
    const quat = new THREE.Quaternion(rot.x, rot.y, rot.z, rot.w);

    FORWARD.set(0, 0, -1).applyQuaternion(quat);
    RIGHT.set(1, 0, 0).applyQuaternion(quat);

    const speed = Math.hypot(linvel.x, linvel.z);
    setSpeed(speed);

    const accel = keys.current.up ? 28 : keys.current.down ? -16 : 0;
    const steer = (keys.current.left ? 1 : 0) - (keys.current.right ? 1 : 0);

    if (accel !== 0) {
      body.applyImpulse(
        { x: FORWARD.x * accel * dt * 12, y: 0, z: FORWARD.z * accel * dt * 12 },
        true,
      );
    }

    if (Math.abs(steer) > 0 && speed > 0.5) {
      const turn = steer * Math.min(speed, 18) * dt * 1.8;
      const yaw = new THREE.Quaternion().setFromAxisAngle(UP, turn);
      const next = quat.clone().multiply(yaw).normalize();
      body.setRotation({ x: next.x, y: next.y, z: next.z, w: next.w }, true);
    }

    // Soft ground stick + drag
    const grounded = world.castRay(
      new rapier.Ray(body.translation(), { x: 0, y: -1, z: 0 }),
      1.2,
      true,
    );
    if (grounded) {
      body.applyImpulse(
        { x: -linvel.x * 0.8 * dt, y: 0, z: -linvel.z * 0.8 * dt },
        true,
      );
    }

    // Cap top speed (arcade sedan)
    const maxSpeed = 32;
    if (speed > maxSpeed) {
      const scale = maxSpeed / speed;
      body.setLinvel({ x: linvel.x * scale, y: linvel.y, z: linvel.z * scale }, true);
    }

    if (onState) {
      networkTimer.current += dt;
      if (networkTimer.current >= 0.05) {
        networkTimer.current = 0;
        const t = body.translation();
        const r = body.rotation();
        const v = body.linvel();
        onState({
          position: [t.x, t.y, t.z],
          rotation: [r.x, r.y, r.z, r.w],
          velocity: [v.x, v.y, v.z],
          steering: steer,
          brake: keys.current.down ? 1 : 0,
          throttle: keys.current.up ? 1 : 0,
        });
      }
    }
  });

  return (
    <RigidBody
      ref={localRef}
      colliders="cuboid"
      position={spawn}
      mass={1200}
      linearDamping={0.4}
      angularDamping={1.2}
      enabledRotations={[false, true, false]}
      ccd
    >
      {/* Body */}
      <mesh castShadow position={[0, 0.45, 0]}>
        <boxGeometry args={[1.8, 0.55, 3.6]} />
        <meshStandardMaterial color="#3ecf8e" metalness={0.35} roughness={0.4} />
      </mesh>
      {/* Cabin */}
      <mesh castShadow position={[0, 0.95, -0.2]}>
        <boxGeometry args={[1.5, 0.5, 1.8]} />
        <meshStandardMaterial color="#1a2a32" metalness={0.2} roughness={0.3} />
      </mesh>
      {/* Wheels (visual) */}
      {[
        [-0.85, 0.28, 1.1],
        [0.85, 0.28, 1.1],
        [-0.85, 0.28, -1.1],
        [0.85, 0.28, -1.1],
      ].map((pos, i) => (
        <mesh key={i} castShadow position={pos as [number, number, number]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.32, 0.32, 0.28, 12]} />
          <meshStandardMaterial color="#1a1a1a" />
        </mesh>
      ))}
    </RigidBody>
  );
}
