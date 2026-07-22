import { useFrame, useThree } from "@react-three/fiber";
import type { RapierRigidBody } from "@react-three/rapier";
import { useEffect, useRef } from "react";
import * as THREE from "three";

/**
 * Third-person follow cam with mouse look (orbit).
 * Click the game to lock the pointer, or hold right-mouse to peek.
 */
export function FollowCamera({
  target,
}: {
  target: React.RefObject<RapierRigidBody | null>;
}) {
  const { camera, gl } = useThree();
  const current = useRef(new THREE.Vector3(0, 8, 18));
  const look = useRef(new THREE.Vector3());
  const yaw = useRef(0);
  const pitch = useRef(0.28);
  const zoom = useRef(11);
  const dragging = useRef(false);
  const carYaw = useRef(0);

  useEffect(() => {
    const el = gl.domElement;

    const onMouseDown = (e: MouseEvent) => {
      if (e.button === 2) {
        dragging.current = true;
        e.preventDefault();
      } else if (e.button === 0) {
        // Left click → pointer lock for free look
        if (document.pointerLockElement !== el) {
          void el.requestPointerLock();
        }
      }
    };
    const onMouseUp = (e: MouseEvent) => {
      if (e.button === 2) dragging.current = false;
    };
    const onContextMenu = (e: Event) => e.preventDefault();
    const onMouseMove = (e: MouseEvent) => {
      const locked = document.pointerLockElement === el;
      if (!locked && !dragging.current) return;
      yaw.current -= e.movementX * 0.0022;
      pitch.current = THREE.MathUtils.clamp(
        pitch.current + e.movementY * 0.0018,
        -0.15,
        0.85,
      );
    };
    const onWheel = (e: WheelEvent) => {
      zoom.current = THREE.MathUtils.clamp(
        zoom.current + e.deltaY * 0.008,
        6,
        22,
      );
    };

    el.addEventListener("mousedown", onMouseDown);
    window.addEventListener("mouseup", onMouseUp);
    el.addEventListener("contextmenu", onContextMenu);
    window.addEventListener("mousemove", onMouseMove);
    el.addEventListener("wheel", onWheel, { passive: true });

    return () => {
      el.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      el.removeEventListener("contextmenu", onContextMenu);
      window.removeEventListener("mousemove", onMouseMove);
      el.removeEventListener("wheel", onWheel);
    };
  }, [gl]);

  useFrame((_, dt) => {
    const body = target.current;
    if (!body) return;

    const t = body.translation();
    const r = body.rotation();
    const quat = new THREE.Quaternion(r.x, r.y, r.z, r.w);

    // Car facing yaw (Three.js: -Z forward)
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(quat);
    carYaw.current = Math.atan2(forward.x, forward.z);

    const locked =
      document.pointerLockElement === gl.domElement || dragging.current;

    // When not looking around, gently recenter orbit behind the car
    if (!locked) {
      const blend = 1 - Math.exp(-2.2 * Math.min(dt, 0.05));
      yaw.current = THREE.MathUtils.lerp(yaw.current, 0, blend);
      pitch.current = THREE.MathUtils.lerp(pitch.current, 0.28, blend * 0.6);
    }

    const orbitYaw = carYaw.current + yaw.current;
    const dist = zoom.current;
    const height = 3.2 + Math.sin(pitch.current) * dist * 0.9;
    const flat = Math.cos(pitch.current) * dist;

    const desired = new THREE.Vector3(
      t.x + Math.sin(orbitYaw) * flat,
      t.y + height,
      t.z + Math.cos(orbitYaw) * flat,
    );

    const posBlend = 1 - Math.exp(-7 * Math.min(dt, 0.05));
    current.current.lerp(desired, posBlend);
    camera.position.copy(current.current);

    look.current.set(t.x, t.y + 1.5, t.z);
    camera.lookAt(look.current);
  });

  return null;
}
