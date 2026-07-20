import { useFrame, useThree } from "@react-three/fiber";
import type { RapierRigidBody } from "@react-three/rapier";
import { useRef } from "react";
import * as THREE from "three";

export function FollowCamera({
  target,
}: {
  target: React.RefObject<RapierRigidBody | null>;
}) {
  const { camera } = useThree();
  const current = useRef(new THREE.Vector3(0, 8, 18));
  const look = useRef(new THREE.Vector3());

  useFrame(() => {
    const body = target.current;
    if (!body) return;

    const t = body.translation();
    const r = body.rotation();
    const quat = new THREE.Quaternion(r.x, r.y, r.z, r.w);
    const back = new THREE.Vector3(0, 0, 1).applyQuaternion(quat);
    const desired = new THREE.Vector3(t.x, t.y, t.z)
      .add(back.multiplyScalar(10))
      .add(new THREE.Vector3(0, 5, 0));

    current.current.lerp(desired, 0.08);
    camera.position.copy(current.current);

    look.current.set(t.x, t.y + 1.2, t.z);
    camera.lookAt(look.current);
  });

  return null;
}
