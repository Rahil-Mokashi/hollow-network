import { tracePath } from "./weighted";
import type { RouteResult, WeightedEdge, WeightedGraph } from "./weighted";

function arcs(graph: WeightedGraph): WeightedEdge[] {
  return graph.directed ? graph.edges : graph.edges.flatMap((e) => [e, { a: e.b, b: e.a, weight: e.weight }]);
}

/** One pass over every edge. Returns whether any distance got shorter. */
function relaxAll(edges: WeightedEdge[], distance: Map<string, number>, cameFrom?: Map<string, string>): boolean {
  let changed = false;
  for (const { a, b, weight } of edges) {
    const through = (distance.get(a) ?? Infinity) + weight;
    if (through < (distance.get(b) ?? Infinity)) {
      distance.set(b, through);
      cameFrom?.set(b, a);
      changed = true;
    }
  }
  return changed;
}

/** Starts every node at 0, so a negative cycle is found wherever it is, even out of the start's reach. */
export function hasNegativeCycle(graph: WeightedGraph): boolean {
  const edges = arcs(graph);
  const distance = new Map(graph.nodes.map((n) => [n, 0]));
  for (let pass = 0; pass < graph.nodes.length; pass++) {
    if (!relaxAll(edges, distance)) return false;
  }
  return true;
}

/** Shortest distances from `start` with negative weights allowed. Throws if the graph has a negative cycle. */
export function bellmanFord(graph: WeightedGraph, start: string): { distance: Map<string, number>; cameFrom: Map<string, string> } {
  if (hasNegativeCycle(graph)) throw new Error("A negative cycle has no shortest path");
  const edges = arcs(graph);
  const distance = new Map([[start, 0]]);
  const cameFrom = new Map<string, string>();
  for (let pass = 1; pass < graph.nodes.length; pass++) {
    if (!relaxAll(edges, distance, cameFrom)) break;
  }
  return { distance, cameFrom };
}

export function bellmanFordPath(graph: WeightedGraph, start: string, goal: string): RouteResult {
  const { distance, cameFrom } = bellmanFord(graph, start);
  const cost = distance.get(goal);
  return cost === undefined ? { path: null, cost: Infinity } : { path: tracePath(cameFrom, goal), cost };
}
