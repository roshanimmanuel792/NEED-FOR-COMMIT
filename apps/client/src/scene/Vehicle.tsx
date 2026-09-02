import { useFrame } from "@react-three/fiber";
import {
  CuboidCollider,
  RigidBody,
  type RapierRigidBody,
} from "@react-three/rapier";
import { useEffect, useRef, type MutableRefObject } from "react";
import * as THREE from "three";
import type { VehicleState } from "@nfc/types";
import { useVehicleStore } from "../state/vehicleStore";

const FORWARD = new THREE.Vector3();
const RIGHT = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const DESIRED = new THREE.Vector3();

/**
 * Arcade car: velocity steering, not tiny impulses on a heavy body.
 * W/S speed, A/D turn while moving — no stationary spin.
 */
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
  const steerSmooth = useRef(0);
  const setSpeed = useVehicleStore((s) => s.setSpeed);
  const networkTimer = useRef(0);

  useEffect(() => {
    const onDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      if (
        ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "KeyW", "KeyA", "KeyS", "KeyD"].includes(
          e.code,
        )
      ) {
        e.preventDefault();
      }
      mapKey(e.code, true);
    };
    const onUp = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return;
      mapKey(e.code, false);
    };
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

    const clampedDt = Math.min(dt, 1 / 30);
    const linvel = body.linvel();
    const rot = body.rotation();
    const quat = new THREE.Quaternion(rot.x, rot.y, rot.z, rot.w);
    const pos = body.translation();

    FORWARD.set(0, 0, -1).applyQuaternion(quat);
    RIGHT.set(1, 0, 0).applyQuaternion(quat);

    const planarSpeed = Math.hypot(linvel.x, linvel.z);
    setSpeed(planarSpeed);

    const steerTarget =
      (keys.current.left ? 1 : 0) - (keys.current.right ? 1 : 0);
    steerSmooth.current = THREE.MathUtils.damp(
      steerSmooth.current,
      steerTarget,
      14,
      clampedDt,
    );
    const steer = steerSmooth.current;

    const throttle = keys.current.up ? 1 : 0;
    const brake = keys.current.down ? 1 : 0;

    // Height-based ground — avoid raycasting into our own collider
    const grounded = pos.y < spawn[1] + 1.8 && linvel.y < 4;

    if (grounded) {
      const maxSpeed = 26;
      const reverseMax = 10;
      const forwardDot = linvel.x * FORWARD.x + linvel.z * FORWARD.z;

      let targetSpeed = 0;
      if (throttle > 0) {
        targetSpeed = maxSpeed;
      } else if (brake > 0) {
        // Moving forward → brake toward 0; near stop / reversing → reverse
        targetSpeed = forwardDot > 1.5 ? 0 : -reverseMax;
      } else {
        targetSpeed = 0;
      }

      const accel =
        throttle > 0 ? 32 : brake > 0 && targetSpeed < 0 ? 18 : 40;
      const currentAlong = forwardDot;
      const nextAlong = THREE.MathUtils.damp(
        currentAlong,
        targetSpeed,
        accel / 10,
        clampedDt,
      );

      // Lateral grip — kill side slip
      const side = linvel.x * RIGHT.x + linvel.z * RIGHT.z;
      const grip = THREE.MathUtils.damp(side, 0, 18, clampedDt);

      body.setLinvel(
        {
          x: FORWARD.x * nextAlong + RIGHT.x * grip,
          y: linvel.y,
          z: FORWARD.z * nextAlong + RIGHT.z * grip,
        },
        true,
      );

      // Steer only while moving
      const minSteerSpeed = 0.8;
      if (Math.abs(steer) > 0.04 && Math.abs(nextAlong) > minSteerSpeed) {
        const reverse = nextAlong < 0 ? -1 : 1;
        const speedFactor = Math.min(Math.abs(nextAlong) / 10, 1);
        const stability = 1 / (1 + Math.abs(nextAlong) * 0.045);
        const turnRate = steer * reverse * speedFactor * stability * 2.4;
        const yaw = new THREE.Quaternion().setFromAxisAngle(
          UP,
          turnRate * clampedDt,
        );
        const next = quat.clone().multiply(yaw).normalize();
        body.setRotation(
          { x: next.x, y: next.y, z: next.z, w: next.w },
          true,
        );

        // Align velocity to new facing so turns feel planted
        FORWARD.set(0, 0, -1).applyQuaternion(next);
        DESIRED.copy(FORWARD).multiplyScalar(nextAlong);
        body.setLinvel(
          {
            x: DESIRED.x,
            y: linvel.y,
            z: DESIRED.z,
          },
          true,
        );
      }
    }

    // Keep upright
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);

    if (onState) {
      networkTimer.current += clampedDt;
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
          brake,
          throttle,
        });
      }
    }
  });

  return (
    <RigidBody
      ref={localRef}
      colliders={false}
      position={spawn}
      mass={280}
      linearDamping={0.05}
      angularDamping={4}
      enabledRotations={[false, true, false]}
      ccd
      canSleep={false}
    >
      <CuboidCollider args={[0.93, 0.38, 1.86]} position={[0, 0.42, 0]} />
      {/* Chassis */}
      <mesh castShadow position={[0, 0.42, 0]}>
        <boxGeometry args={[1.85, 0.5, 3.7]} />
        <meshStandardMaterial color="#2fd48a" metalness={0.55} roughness={0.28} />
      </mesh>
      {/* Lower trim / skirt */}
      <mesh castShadow position={[0, 0.18, 0]}>
        <boxGeometry args={[1.92, 0.12, 3.75]} />
        <meshStandardMaterial color="#0e161c" metalness={0.4} roughness={0.55} />
      </mesh>
      {/* Cabin */}
      <mesh castShadow position={[0, 0.92, -0.15]}>
        <boxGeometry args={[1.55, 0.48, 1.9]} />
        <meshStandardMaterial color="#121c24" metalness={0.35} roughness={0.22} />
      </mesh>
      {/* Windshield */}
      <mesh position={[0, 0.95, 0.55]}>
        <boxGeometry args={[1.4, 0.28, 0.08]} />
        <meshStandardMaterial
          color="#b8e0ff"
          emissive="#ffb86b"
          emissiveIntensity={0.12}
          metalness={0.2}
          roughness={0.15}
          transparent
          opacity={0.88}
        />
      </mesh>
      {/* Rear glass */}
      <mesh position={[0, 0.95, -1.05]}>
        <boxGeometry args={[1.35, 0.26, 0.06]} />
        <meshStandardMaterial
          color="#8ec4e8"
          metalness={0.25}
          roughness={0.18}
          transparent
          opacity={0.75}
        />
      </mesh>
      {/* Headlights */}
      <mesh position={[-0.62, 0.42, 1.86]}>
        <boxGeometry args={[0.35, 0.16, 0.08]} />
        <meshStandardMaterial
          color="#fff6e0"
          emissive="#ffe8b0"
          emissiveIntensity={0.85}
        />
      </mesh>
      <mesh position={[0.62, 0.42, 1.86]}>
        <boxGeometry args={[0.35, 0.16, 0.08]} />
        <meshStandardMaterial
          color="#fff6e0"
          emissive="#ffe8b0"
          emissiveIntensity={0.85}
        />
      </mesh>
      {/* Taillights */}
      <mesh position={[-0.62, 0.42, -1.86]}>
        <boxGeometry args={[0.38, 0.14, 0.08]} />
        <meshStandardMaterial
          color="#ff4a4a"
          emissive="#ff3030"
          emissiveIntensity={0.55}
        />
      </mesh>
      <mesh position={[0.62, 0.42, -1.86]}>
        <boxGeometry args={[0.38, 0.14, 0.08]} />
        <meshStandardMaterial
          color="#ff4a4a"
          emissive="#ff3030"
          emissiveIntensity={0.55}
        />
      </mesh>
      {/* Wheels + hubs */}
      {[
        [-0.88, 0.28, 1.15],
        [0.88, 0.28, 1.15],
        [-0.88, 0.28, -1.15],
        [0.88, 0.28, -1.15],
      ].map((pos, i) => (
        <group key={i} position={pos as [number, number, number]}>
          <mesh castShadow rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.34, 0.34, 0.3, 16]} />
            <meshStandardMaterial color="#0c1014" roughness={0.9} />
          </mesh>
          <mesh rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.16, 0.16, 0.32, 10]} />
            <meshStandardMaterial color="#8a94a0" metalness={0.65} roughness={0.35} />
          </mesh>
        </group>
      ))}
    </RigidBody>
  );
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}
