import * as THREE from "three";
import { createRockMaterial } from "./materials";
import { seededRandom } from "../graph/random";

/** Many rocks, one draw call. Each has its own place, turn, seam pattern and glow. */
export class InstancedRocks extends THREE.InstancedMesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  private glow: THREE.InstancedBufferAttribute;
  private turns: THREE.Quaternion[] = [];

  /** Takes ownership of `geometry`: one geometry per field, because the instance attributes live on it. */
  constructor(geometry: THREE.BufferGeometry, count: number, seed = 1, turn = true) {
    super(geometry, createRockMaterial(), count);
    const rand = seededRandom(seed * 31 + 7);
    const seeds = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      seeds[i] = rand() * 10;
      this.turns.push(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn ? rand() * Math.PI * 2 : 0));
    }
    this.glow = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
    geometry.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
    geometry.setAttribute("aGlow", this.glow);
    this.frustumCulled = false;
  }

  place(i: number, position: THREE.Vector3, scale: THREE.Vector3): void {
    this.setMatrixAt(i, new THREE.Matrix4().compose(position, this.turns[i], scale));
    this.instanceMatrix.needsUpdate = true;
    this.boundingSphere = null; // recomputed by the next raycast
  }

  setGlow(i: number, color: THREE.Color, intensity: number): void {
    this.glow.setXYZ(i, color.r * intensity, color.g * intensity, color.b * intensity);
    this.glow.needsUpdate = true;
  }

  free(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.dispose();
  }
}
