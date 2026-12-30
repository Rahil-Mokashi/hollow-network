import * as THREE from "three";
import type { Ability } from "../game/levels";

export const AMBER_BRIGHT = new THREE.Color("#ffb066");
export const AMBER = new THREE.Color("#c8894a");
export const TEAL = new THREE.Color("#5fd6c4");
export const COLD_BLUE = new THREE.Color("#2e6f9e");
export const PALE_DISTANT = new THREE.Color("#7fb8c9");
export const VIOLET = new THREE.Color("#b48cff");
export const CORRIDOR_DIM = new THREE.Color("#2a3a3c");
export const RING_NEUTRAL = new THREE.Color("#f0ede4");

/** Each act's air: background and fog, sky light, and the lines on the cavern floor. */
export const ATMOSPHERE: Record<Ability, { air: string; sky: string; floor: string }> = {
  none: { air: "#080a0c", sky: "#6d8a8c", floor: "#3f6a66" },
  bfsTorch: { air: "#060a11", sky: "#5a83a8", floor: "#2f6288" },
  dfsGrapple: { air: "#0d0907", sky: "#9a7a5c", floor: "#7a4f2c" },
  cycleWard: { air: "#0a0810", sky: "#8371a8", floor: "#5b478a" },
  unionFindKey: { air: "#070b0b", sky: "#7d9a90", floor: "#7a6a3a" },
};
