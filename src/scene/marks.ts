import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** "You are here": a heavy ring in three arcs with a pointer above. */
export function currentMark(radius: number): THREE.BufferGeometry {
  const arcs = [0, 1, 2].map((i) => {
    const arc = new THREE.TorusGeometry(radius, 0.075, 8, 18, Math.PI * 0.5);
    arc.rotateZ((i * Math.PI * 2) / 3);
    arc.rotateX(Math.PI / 2);
    return arc;
  });
  return mergeGeometries(arcs)!;
}

/** "You can go here": a thin ring of twelve dashes. */
export function reachableMark(radius: number): THREE.BufferGeometry {
  const dashes = Array.from({ length: 12 }, (_, i) => {
    const dash = new THREE.TorusGeometry(radius, 0.045, 5, 4, Math.PI / 11);
    dash.rotateZ((i * Math.PI) / 6);
    dash.rotateX(Math.PI / 2);
    return dash;
  });
  return mergeGeometries(dashes)!;
}
