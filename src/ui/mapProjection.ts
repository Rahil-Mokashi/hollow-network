import type { Graph } from "../graph/types";

export const MAP_WIDTH = 220;
export const MAP_HEIGHT = 160;

/** Fits a level's chambers into the map drawing, seen from above. */
export function mapProjection(graph: Graph): (id: string) => { x: number; y: number } {
  const all = [...graph.nodes.values()].map((n) => n.position);
  const minX = Math.min(...all.map((p) => p[0])) - 3;
  const maxX = Math.max(...all.map((p) => p[0])) + 3;
  const minZ = Math.min(...all.map((p) => p[2])) - 3;
  const maxZ = Math.max(...all.map((p) => p[2])) + 3;
  return (id) => {
    const [x, , z] = graph.nodes.get(id)!.position;
    return { x: ((x - minX) / (maxX - minX)) * MAP_WIDTH, y: ((z - minZ) / (maxZ - minZ)) * MAP_HEIGHT };
  };
}
