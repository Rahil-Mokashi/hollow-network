import { useImperativeHandle, useRef } from "react";
import type { Ref } from "react";
import * as THREE from "three";

export const POOL_SIZE = 6;

export interface PooledLight {
  position: THREE.Vector3;
  color: THREE.Color;
  intensity: number;
}

export interface LightPoolHandle {
  assign: (lights: PooledLight[]) => void;
}

/**
 * A fixed set of point lights that moves to wherever the player is. The
 * count never changes, because adding a light makes Three recompile every
 * lit material. Chambers outside the pool glow through emissive colour.
 */
export function LightPool({ ref, distance = 10 }: { ref: Ref<LightPoolHandle>; distance?: number }) {
  const lights = useRef<(THREE.PointLight | null)[]>([]);
  useImperativeHandle(ref, () => ({
    assign: (wanted) => {
      lights.current.forEach((light, i) => {
        if (!light) return;
        const spec = wanted[i];
        light.intensity = spec ? spec.intensity : 0;
        if (!spec) return;
        light.position.copy(spec.position);
        light.color.copy(spec.color);
      });
    },
  }), []);
  return (
    <>
      {Array.from({ length: POOL_SIZE }, (_, i) => (
        <pointLight key={i} ref={(l) => { lights.current[i] = l; }} intensity={0} distance={distance} decay={2} />
      ))}
    </>
  );
}
