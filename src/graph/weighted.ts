export interface WeightedEdge {
  a: string;
  b: string;
  weight: number;
}

/** A small weighted graph as plain data. In an undirected graph every edge works both ways. */
export interface WeightedGraph {
  directed: boolean;
  nodes: string[];
  edges: WeightedEdge[];
}

export interface RouteResult {
  /** null when the goal was not reached. */
  path: string[] | null;
  cost: number;
}

/** Edges that can be walked out of a node, in the graph's node order. */
export function outgoing(graph: WeightedGraph, id: string): { to: string; weight: number }[] {
  const out: { to: string; weight: number }[] = [];
  for (const e of graph.edges) {
    if (e.a === id) out.push({ to: e.b, weight: e.weight });
    else if (!graph.directed && e.b === id) out.push({ to: e.a, weight: e.weight });
  }
  return out.sort((x, y) => graph.nodes.indexOf(x.to) - graph.nodes.indexOf(y.to));
}

export function pathCost(graph: WeightedGraph, path: string[]): number {
  let cost = 0;
  for (let i = 1; i < path.length; i++) {
    const step = outgoing(graph, path[i - 1]).find((o) => o.to === path[i]);
    if (!step) throw new Error(`No corridor from ${path[i - 1]} to ${path[i]}`);
    cost += step.weight;
  }
  return cost;
}

export function tracePath(cameFrom: Map<string, string>, goal: string): string[] {
  const path = [goal];
  for (let at = cameFrom.get(goal); at !== undefined; at = cameFrom.get(at)) path.unshift(at);
  return path;
}
