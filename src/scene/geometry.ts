import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { seededRandom } from "../graph/random";
import type { Ability } from "../game/levels";

/** One silhouette per act, so where you are reads from outline alone. */
export type RockProfile = "boulder" | "strata" | "spire" | "ring" | "split";

export const PROFILE_BY_ABILITY: Record<Ability, RockProfile> = {
  none: "boulder",
  bfsTorch: "strata",
  dfsGrapple: "spire",
  cycleWard: "ring",
  unionFindKey: "split",
};

/**
 * Pushes vertices in and out by a seeded amount. Three's polyhedra repeat a
 * vertex once per face, so vertices that start at the same place must move
 * by the same amount, or the faces tear apart and leave black cracks.
 */
export function jitterVertices(geometry: THREE.BufferGeometry, seed: number, amount: number): void {
  const rand = seededRandom(seed * 97 + 13);
  const position = geometry.attributes.position;
  const vertex = new THREE.Vector3();
  const scaleAt = new Map<string, number>();
  for (let i = 0; i < position.count; i++) {
    vertex.fromBufferAttribute(position, i);
    // Adding 0 turns -0 into 0, which would otherwise make a second key for the same place.
    const key = [vertex.x, vertex.y, vertex.z].map((n) => Math.round(n * 1e4) + 0).join(",");
    let scale = scaleAt.get(key);
    if (scale === undefined) {
      scale = 1 + (rand() - 0.5) * 2 * amount;
      scaleAt.set(key, scale);
    }
    vertex.multiplyScalar(scale);
    position.setXYZ(i, vertex.x, vertex.y, vertex.z);
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
}

function reshape(geometry: THREE.BufferGeometry, move: (v: THREE.Vector3) => void): THREE.BufferGeometry {
  const position = geometry.attributes.position;
  const v = new THREE.Vector3();
  for (let i = 0; i < position.count; i++) {
    move(v.fromBufferAttribute(position, i));
    position.setXYZ(i, v.x, v.y, v.z);
  }
  return geometry;
}

function buildProfile(profile: RockProfile): THREE.BufferGeometry {
  switch (profile) {
    case "boulder":
      return new THREE.IcosahedronGeometry(1, 2);
    case "strata": {
      // Water-worn shelves: a squat stack of discs, wide at the waist.
      const outline = [
        [0, -0.72], [0.55, -0.7], [0.62, -0.5], [0.95, -0.44], [1.02, -0.2],
        [0.84, -0.12], [0.88, 0.04], [1.14, 0.1], [1.1, 0.3], [0.7, 0.38],
        [0.72, 0.52], [0.5, 0.66], [0, 0.72],
      ].map(([x, y]) => new THREE.Vector2(x, y));
      return new THREE.LatheGeometry(outline, 11);
    }
    case "spire":
      return reshape(new THREE.IcosahedronGeometry(1, 2), (v) => {
        const taper = v.y > 0 ? 1 - v.y * 0.62 : 1 + v.y * 0.25;
        v.set(v.x * taper * 0.92, v.y > 0 ? v.y * 1.95 : v.y * 0.95, v.z * taper * 0.92);
      });
    case "ring": {
      const band = new THREE.TorusGeometry(0.92, 0.34, 7, 18).toNonIndexed();
      const heart = new THREE.OctahedronGeometry(0.36, 1);
      return mergeGeometries([band, heart])!;
    }
    case "split": {
      // Two halves of one stone, held apart: the act is about joining two components.
      const half = (side: 1 | -1) =>
        reshape(new THREE.OctahedronGeometry(1, 2), (v) => {
          v.y = side * (Math.max(v.y * side, 0) * 1.1 + 0.24);
        });
      const heart = new THREE.OctahedronGeometry(0.34, 0);
      return mergeGeometries([half(1), half(-1), heart])!;
    }
  }
}

export function rockGeometry(profile: RockProfile, radius: number, seed: number): THREE.BufferGeometry {
  const geometry = buildProfile(profile);
  jitterVertices(geometry, seed, profile === "ring" || profile === "strata" ? 0.05 : 0.09);
  geometry.scale(radius, radius, radius);
  geometry.computeBoundingSphere();
  return geometry;
}

/** A gently sagging curve between two chambers, so corridors read as carved rather than ruled lines. */
export function corridorCurve(from: THREE.Vector3, to: THREE.Vector3): THREE.CatmullRomCurve3 {
  const mid = from.clone().lerp(to, 0.5);
  mid.y -= 0.6 + from.distanceTo(to) * 0.03;
  return new THREE.CatmullRomCurve3([from, mid, to]);
}

export function corridorGeometry(curve: THREE.Curve<THREE.Vector3>, radius: number): THREE.BufferGeometry {
  const geometry = new THREE.TubeGeometry(curve, 24, radius, 8, false);
  // Length in world units along u, so light pulses keep one speed in every corridor.
  const length = curve.getLength();
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * length);
  return geometry;
}
