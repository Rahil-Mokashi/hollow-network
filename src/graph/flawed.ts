import { MinHeap } from "./heap";
import { outgoing, pathCost, tracePath } from "./weighted";
import type { RouteResult, WeightedGraph } from "./weighted";

/** The first path depth-first search finds, trying neighbours in node order. */
export function firstDfsPath(graph: WeightedGraph, start: string, goal: string): RouteResult {
  const visited = new Set<string>();
  const path: string[] = [];
  const visit = (node: string): boolean => {
    visited.add(node);
    path.push(node);
    if (node === goal) return true;
    for (const { to } of outgoing(graph, node)) if (!visited.has(to) && visit(to)) return true;
    path.pop();
    return false;
  };
  return visit(start) ? { path, cost: pathCost(graph, path) } : { path: null, cost: Infinity };
}

export interface GreedyResult extends RouteResult {
  /** Every node stood on, including a walk that got stuck. */
  walk: string[];
}

/**
 * Always walks to the unvisited neighbour with the smallest estimate to the
 * goal, and never turns back. With nowhere new to go, it is stuck.
 */
export function greedyWalk(graph: WeightedGraph, start: string, goal: string, estimate: (id: string) => number): GreedyResult {
  const walk = [start];
  const visited = new Set(walk);
  while (walk[walk.length - 1] !== goal) {
    let next: string | null = null;
    for (const { to } of outgoing(graph, walk[walk.length - 1])) {
      if (!visited.has(to) && (next === null || estimate(to) < estimate(next))) next = to;
    }
    if (next === null) return { path: null, cost: Infinity, walk };
    visited.add(next);
    walk.push(next);
  }
  return { path: walk, cost: pathCost(graph, walk), walk };
}

export interface AStarPop {
  node: string;
  g: number;
  h: number;
  f: number;
}

export interface AStarGraphResult extends RouteResult {
  steps: AStarPop[];
  /** Nodes still waiting when the goal was accepted, with the best g known for each. */
  waiting: Map<string, number>;
}

/**
 * A* on a weighted graph. A node is opened again whenever a shorter way to
 * it turns up, so the answer is optimal whenever the heuristic never
 * overestimates. An overestimate is therefore the only way to break it.
 */
export function astarGraph(graph: WeightedGraph, start: string, goal: string, h: (id: string) => number): AStarGraphResult {
  const g = new Map([[start, 0]]);
  const cameFrom = new Map<string, string>();
  const open = new Set([start]);
  const heap = new MinHeap<{ node: string; g: number }>();
  const steps: AStarPop[] = [];
  heap.push({ node: start, g: 0 }, h(start));

  for (let top = heap.pop(); top; top = heap.pop()) {
    const { node, g: cost } = top.value;
    if (!open.has(node) || cost !== g.get(node)) continue; // replaced by a shorter way in
    open.delete(node);
    steps.push({ node, g: cost, h: h(node), f: top.priority });
    if (node === goal) {
      return { path: tracePath(cameFrom, goal), cost, steps, waiting: new Map([...open].map((id) => [id, g.get(id)!])) };
    }
    for (const { to, weight } of outgoing(graph, node)) {
      const next = cost + weight;
      if (next < (g.get(to) ?? Infinity)) {
        g.set(to, next);
        cameFrom.set(to, node);
        open.add(to);
        heap.push({ node: to, g: next }, next + h(to));
      }
    }
  }
  return { path: null, cost: Infinity, steps, waiting: new Map() };
}
