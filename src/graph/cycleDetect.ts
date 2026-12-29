import { Graph } from "./types";
import type { CycleResult } from "./types";

/**
 * Detects a cycle in an undirected graph via DFS, tracking each node's
 * parent so the edge back to the node you just came from doesn't count as
 * a cycle. The first true back-edge found (to an already-visited,
 * non-parent node) is what triggers the Cycle Ward's déjà-vu tint.
 */
export function detectCycle(graph: Graph, startId: string): CycleResult {
  const visited = new Set<string>();
  const parent = new Map<string, string>();
  const visitOrder: string[] = [];

  function walk(nodeId: string, parentId: string | null): CycleResult | null {
    visited.add(nodeId);
    visitOrder.push(nodeId);
    if (parentId) parent.set(nodeId, parentId);

    for (const neighbor of graph.neighbors(nodeId)) {
      if (neighbor === parentId) continue;
      if (visited.has(neighbor)) {
        return {
          hasCycle: true,
          closingNode: neighbor,
          backEdge: [nodeId, neighbor],
          visitOrder: [...visitOrder],
        };
      }
      const found = walk(neighbor, nodeId);
      if (found) return found;
    }
    return null;
  }

  const result = walk(startId, null);
  return (
    result ?? {
      hasCycle: false,
      closingNode: null,
      backEdge: null,
      visitOrder: [...visitOrder],
    }
  );
}

/** Order-independent name for an undirected edge. */
export function edgeKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

/** What the Cycle Ward remembers about the current loop attempt. */
export interface WardState {
  visited: Set<string>;
  /** The walk with every retraced step cancelled out. Its second-last entry is the walk's parent. */
  trail: string[];
  walkedEdges: Set<string>;
}

export function wardStart(startId: string): WardState {
  return { visited: new Set([startId]), trail: [startId], walkedEdges: new Set() };
}

/**
 * One move of the Cycle Ward, applying the same rule as detectCycle one
 * step at a time: stepping back to the walk's parent is only retracing, so
 * it never counts. Any other move into a visited chamber counts when it
 * closes a cycle, meaning the chamber is still on the current trail or it
 * was reached through a corridor not walked before.
 */
export function wardStep(state: WardState, to: string): { state: WardState; dejaVu: boolean } {
  const { visited, trail, walkedEdges } = state;
  const from = trail[trail.length - 1];
  if (trail.length >= 2 && trail[trail.length - 2] === to) {
    return { state: { visited, trail: trail.slice(0, -1), walkedEdges }, dejaVu: false };
  }
  const key = edgeKey(from, to);
  const dejaVu = visited.has(to) && (trail.includes(to) || !walkedEdges.has(key));
  return {
    state: {
      visited: new Set(visited).add(to),
      trail: [...trail, to],
      walkedEdges: new Set(walkedEdges).add(key),
    },
    dejaVu,
  };
}
