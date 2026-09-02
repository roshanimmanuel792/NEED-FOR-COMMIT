/**
 * Shared geometry cache.
 *
 * The previous scene allocated a fresh BufferGeometry for every single mesh
 * (~400 in the starter town alone). Everything here is keyed and reused so the
 * whole city draws from a small pool.
 *
 * facadeBox() additionally bakes texture tiling into the UVs. Materials are
 * shared city-wide, so per-material `map.repeat` is not available to us — the
 * geometry has to carry the repeat instead. The upside is that window scale
 * stays physically consistent on every wall regardless of building size.
 */

import * as THREE from "three";

const cache = new Map<string, THREE.BufferGeometry>();

function remember<T extends THREE.BufferGeometry>(key: string, build: () => T): T {
  const existing = cache.get(key);
  if (existing) return existing as T;
  const geometry = build();
  geometry.addEventListener("dispose", () => cache.delete(key));
  cache.set(key, geometry);
  return geometry;
}

const r = (value: number) => Math.round(value * 1000) / 1000;

/** BoxGeometry face order is +x, -x, +y, -y, +z, -z with 4 verts each. */
function scaleBoxUvs(
  geometry: THREE.BoxGeometry,
  perFace: Array<[number, number]>,
) {
  const uv = geometry.attributes.uv as THREE.BufferAttribute;
  for (let face = 0; face < 6; face += 1) {
    const [su, sv] = perFace[face]!;
    for (let vertex = 0; vertex < 4; vertex += 1) {
      const index = face * 4 + vertex;
      uv.setXY(index, uv.getX(index) * su, uv.getY(index) * sv);
    }
  }
  uv.needsUpdate = true;
}

/** Box whose UVs tile a facade texture at a fixed world size. */
export function facadeBox(
  width: number,
  height: number,
  depth: number,
  tileWidth: number,
  tileHeight: number,
): THREE.BoxGeometry {
  const key = `facade:${r(width)}:${r(height)}:${r(depth)}:${r(tileWidth)}:${r(tileHeight)}`;
  return remember(key, () => {
    const geometry = new THREE.BoxGeometry(width, height, depth);
    const u = (size: number) => Math.max(0.25, size / tileWidth);
    const v = (size: number) => Math.max(0.25, size / tileHeight);
    scaleBoxUvs(geometry, [
      [u(depth), v(height)],
      [u(depth), v(height)],
      [u(width), v(depth)],
      [u(width), v(depth)],
      [u(width), v(height)],
      [u(width), v(height)],
    ]);
    return geometry;
  });
}

/** Box with uniform world-space tiling, for concrete/metal/roof volumes. */
export function surfaceBox(
  width: number,
  height: number,
  depth: number,
  tile: number,
): THREE.BoxGeometry {
  return facadeBox(width, height, depth, tile, tile);
}

export function box(
  width: number,
  height: number,
  depth: number,
): THREE.BoxGeometry {
  const key = `box:${r(width)}:${r(height)}:${r(depth)}`;
  return remember(key, () => new THREE.BoxGeometry(width, height, depth));
}

/** Ground quad laid flat, with tiling baked in. */
export function groundPlane(
  width: number,
  depth: number,
  tile: number,
): THREE.PlaneGeometry {
  const key = `ground:${r(width)}:${r(depth)}:${r(tile)}`;
  return remember(key, () => {
    const geometry = new THREE.PlaneGeometry(width, depth);
    const uv = geometry.attributes.uv as THREE.BufferAttribute;
    const su = Math.max(0.5, width / tile);
    const sv = Math.max(0.5, depth / tile);
    for (let i = 0; i < uv.count; i += 1) {
      uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv);
    }
    uv.needsUpdate = true;
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  });
}

/** Flat disc laid in the XZ plane, for plazas and roundabout islands. */
export function groundDisc(
  radius: number,
  segments = 48,
  tile = 6,
): THREE.CircleGeometry {
  const key = `disc:${r(radius)}:${segments}:${r(tile)}`;
  return remember(key, () => {
    const geometry = new THREE.CircleGeometry(radius, segments);
    const uv = geometry.attributes.uv as THREE.BufferAttribute;
    const scale = Math.max(0.5, (radius * 2) / tile);
    for (let i = 0; i < uv.count; i += 1) {
      uv.setXY(i, uv.getX(i) * scale, uv.getY(i) * scale);
    }
    uv.needsUpdate = true;
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  });
}

/** Flat annulus laid in the XZ plane, used for the roundabout carriageway. */
export function groundRing(
  inner: number,
  outer: number,
  segments = 64,
): THREE.RingGeometry {
  const key = `ring:${r(inner)}:${r(outer)}:${segments}`;
  return remember(key, () => {
    const geometry = new THREE.RingGeometry(inner, outer, segments);
    geometry.rotateX(-Math.PI / 2);
    return geometry;
  });
}

export function cylinder(
  radiusTop: number,
  radiusBottom: number,
  height: number,
  segments = 12,
  openEnded = false,
): THREE.CylinderGeometry {
  const key = `cyl:${r(radiusTop)}:${r(radiusBottom)}:${r(height)}:${segments}:${openEnded}`;
  return remember(
    key,
    () =>
      new THREE.CylinderGeometry(
        radiusTop,
        radiusBottom,
        height,
        segments,
        1,
        openEnded,
      ),
  );
}

export function cone(
  radius: number,
  height: number,
  segments = 8,
): THREE.ConeGeometry {
  const key = `cone:${r(radius)}:${r(height)}:${segments}`;
  return remember(key, () => new THREE.ConeGeometry(radius, height, segments));
}

export function sphere(radius: number, segments = 12): THREE.SphereGeometry {
  const key = `sphere:${r(radius)}:${segments}`;
  return remember(
    key,
    () => new THREE.SphereGeometry(radius, segments, Math.max(6, segments / 2)),
  );
}

export function icosahedron(radius: number, detail = 0): THREE.IcosahedronGeometry {
  const key = `ico:${r(radius)}:${detail}`;
  return remember(key, () => new THREE.IcosahedronGeometry(radius, detail));
}

export function torus(
  radius: number,
  tube: number,
  radialSegments = 8,
  tubularSegments = 24,
): THREE.TorusGeometry {
  const key = `torus:${r(radius)}:${r(tube)}:${radialSegments}:${tubularSegments}`;
  return remember(
    key,
    () => new THREE.TorusGeometry(radius, tube, radialSegments, tubularSegments),
  );
}

/** Simple quad used for decals such as lane markings and glow cards. */
export function quad(width: number, height: number): THREE.PlaneGeometry {
  const key = `quad:${r(width)}:${r(height)}`;
  return remember(key, () => new THREE.PlaneGeometry(width, height));
}

/**
 * Quad with UV repeats baked in, so a whole dashed centre line is one mesh
 * instead of one mesh per dash.
 */
export function quadTiled(
  width: number,
  height: number,
  repeatU: number,
  repeatV: number,
): THREE.PlaneGeometry {
  const key = `quadT:${r(width)}:${r(height)}:${r(repeatU)}:${r(repeatV)}`;
  return remember(key, () => {
    const geometry = new THREE.PlaneGeometry(width, height);
    const uv = geometry.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < uv.count; i += 1) {
      uv.setXY(i, uv.getX(i) * repeatU, uv.getY(i) * repeatV);
    }
    uv.needsUpdate = true;
    return geometry;
  });
}

export function geometryCacheSize(): number {
  return cache.size;
}
