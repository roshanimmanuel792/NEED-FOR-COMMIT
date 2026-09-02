/**
 * Generic static InstancedMesh.
 *
 * Matrices are written once on mount rather than every frame — the city is
 * static, so per-frame matrix uploads would be pure waste. Anything that needs
 * per-instance size uses a unit geometry plus non-uniform scale, which keeps
 * the geometry cache to a single entry.
 */

import { useLayoutEffect, useRef } from "react";
import * as THREE from "three";

export interface InstanceTransform {
  position: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
  color?: string;
}

const MATRIX = new THREE.Matrix4();
const QUAT = new THREE.Quaternion();
const EULER = new THREE.Euler();
const POS = new THREE.Vector3();
const SCALE = new THREE.Vector3();
const COLOR = new THREE.Color();

export function StaticInstances({
  geometry,
  material,
  transforms,
  castShadow = false,
  receiveShadow = false,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  transforms: readonly InstanceTransform[];
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    let tinted = false;
    transforms.forEach((transform, index) => {
      POS.set(...transform.position);
      EULER.set(...(transform.rotation ?? [0, 0, 0]));
      QUAT.setFromEuler(EULER);
      SCALE.set(...(transform.scale ?? [1, 1, 1]));
      MATRIX.compose(POS, QUAT, SCALE);
      mesh.setMatrixAt(index, MATRIX);
      if (transform.color) {
        mesh.setColorAt(index, COLOR.set(transform.color));
        tinted = true;
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (tinted && mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [transforms]);

  if (transforms.length === 0) return null;

  return (
    <instancedMesh
      ref={ref}
      dispose={null}
      args={[geometry, material, transforms.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  );
}
