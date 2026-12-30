import { MinHeap } from "./heap";
import { outgoing, tracePath } from "./weighted";
import type { RouteResult, WeightedGraph } from "./weighted";

export interface SettleStep {
  node: string;
  distance: number;
}

export interface DijkstraResult extends RouteResult {
  /** Nodes in the order they were settled. */
  steps: SettleStep[];
}

/**
 * Textbook Dijkstra with a binary heap. A node taken off the heap is
 * settled and never looked at again. That is sound only while no weight is
 * negative; with a negative edge this same code can return a wrong answer,
 * which is exactly what The Breaker's third level shows.
 */
export function dijkstra(graph: WeightedGraph, start: string, goal: string): DijkstraResult {
  const best = new Map([[start, 0]]);
  const cameFrom = new Map<string, string>();
  const settled = new Set<string>();
  const steps: SettleStep[] = [];
  const heap = new MinHeap<string>();
  heap.push(start, 0);

  for (let top = heap.pop(); top; top = heap.pop()) {
    const node = top.value;
    if (settled.has(node)) continue; // an older, longer entry for a settled node
    settled.add(node);
    steps.push({ node, distance: top.priority });
    if (node === goal) return { path: tracePath(cameFrom, goal), cost: top.priority, steps };

    for (const { to, weight } of outgoing(graph, node)) {
      if (settled.has(to)) continue;
      const distance = top.priority + weight;
      if (distance < (best.get(to) ?? Infinity)) {
        best.set(to, distance);
        cameFrom.set(to, node);
        heap.push(to, distance);
      }
    }
  }
  return { path: null, cost: Infinity, steps };
}
