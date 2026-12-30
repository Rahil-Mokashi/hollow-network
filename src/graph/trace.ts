import type { Graph } from "./types";
import { UnionFind } from "./unionFind";
import { bfsShortestPath } from "./bfs";

export interface TraceStep {
  /** Index into the trace's `code` of the line this step ran. */
  line: number;
  note: string;
  current: string | null;
  /** Chambers marked so far, in order. */
  marked: string[];
  /** The corridor being looked at, if any. */
  edge: [string, string] | null;
}

export interface AlgorithmTrace {
  title: string;
  code: string[];
  steps: TraceStep[];
}

type NameOf = (id: string) => string;

/** Collects steps while the real algorithm runs, so the display can never disagree with the run. */
class Recorder {
  steps: TraceStep[] = [];
  marked: string[] = [];

  add(line: number, note: string, current: string | null, edge: [string, string] | null = null): void {
    this.steps.push({ line, note, current, marked: [...this.marked], edge });
  }
}

export function traceBfs(graph: Graph, start: string, goal: string, name: NameOf): AlgorithmTrace & { route: string[] | null } {
  const code = [
    "mark start, put it in the queue",
    "while the queue is not empty:",
    "  here = take the front of the queue",
    "  if here is the goal: stop",
    "  for each unmarked neighbour of here:",
    "    mark it, note it was reached from here, queue it",
    "follow the notes back from the goal",
  ];
  const rec = new Recorder();
  const from = new Map<string, string>();
  const queue = [start];
  rec.marked.push(start);
  rec.add(0, `The queue holds ${name(start)}.`, start);

  while (queue.length > 0) {
    const here = queue.shift()!;
    rec.add(2, `Take ${name(here)} from the front. ${queue.length} left in the queue.`, here);
    if (here === goal) {
      rec.add(3, `${name(here)} is the goal.`, here);
      const route = [goal];
      while (route[0] !== start) route.unshift(from.get(route[0])!);
      rec.add(6, `The shortest route takes ${route.length - 1} hops.`, goal);
      return { title: "Breadth-first search", code, steps: rec.steps, route };
    }
    for (const next of graph.neighbors(here)) {
      if (rec.marked.includes(next)) continue;
      rec.marked.push(next);
      from.set(next, here);
      queue.push(next);
      rec.add(5, `Mark ${name(next)}, reached from ${name(here)}.`, here, [here, next]);
    }
  }
  return { title: "Breadth-first search", code, steps: rec.steps, route: null };
}

export function traceDfs(graph: Graph, start: string, goal: string, name: NameOf): AlgorithmTrace & { route: string[] | null } {
  const code = [
    "visit(here): mark here, push it on the path",
    "  if here is the goal: stop",
    "  for each unmarked neighbour: visit(neighbour)",
    "  dead end: pop here off the path",
  ];
  const rec = new Recorder();
  const path: string[] = [];
  const visit = (here: string): boolean => {
    rec.marked.push(here);
    path.push(here);
    rec.add(0, `Push ${name(here)}. The path is ${path.length} deep.`, here);
    if (here === goal) {
      rec.add(1, `${name(here)} is the goal.`, here);
      return true;
    }
    for (const next of graph.neighbors(here)) {
      if (rec.marked.includes(next)) continue;
      rec.add(2, `Go on from ${name(here)} to ${name(next)}.`, here, [here, next]);
      if (visit(next)) return true;
    }
    path.pop();
    rec.add(3, `Nothing new beyond ${name(here)}. Pop it and go back.`, path[path.length - 1] ?? null);
    return false;
  };
  const found = visit(start);
  return { title: "Depth-first search", code, steps: rec.steps, route: found ? path : null };
}

export function traceCycle(graph: Graph, start: string, name: NameOf): AlgorithmTrace & { backEdge: [string, string] | null } {
  const code = [
    "walk(here, parent): mark here",
    "  for each neighbour except parent:",
    "    if it is marked: this corridor closes a cycle",
    "    otherwise: walk(neighbour, here)",
    "  nothing left: go back to parent",
  ];
  const rec = new Recorder();
  let backEdge: [string, string] | null = null;
  const walk = (here: string, parent: string | null): boolean => {
    rec.marked.push(here);
    rec.add(0, `Mark ${name(here)}.`, here);
    for (const next of graph.neighbors(here)) {
      if (next === parent) continue;
      if (rec.marked.includes(next)) {
        backEdge = [here, next];
        rec.add(2, `${name(next)} is already marked and is not where we came from. That is a cycle.`, here, backEdge);
        return true;
      }
      rec.add(3, `Walk on from ${name(here)} to ${name(next)}.`, here, [here, next]);
      if (walk(next, here)) return true;
    }
    rec.add(4, `Nothing left at ${name(here)}. Go back.`, parent);
    return false;
  };
  walk(start, null);
  return { title: "Cycle detection", code, steps: rec.steps, backEdge };
}

/** `graph` is the network before the bridge. The bridge is the last corridor offered to union-find. */
export function traceUnion(graph: Graph, bridge: { a: string; b: string }, name: NameOf): AlgorithmTrace & { components: number[] } {
  const code = [
    "every chamber starts in a group of its own",
    "for each corridor (a, b):",
    "  if find(a) and find(b) differ: union their groups",
    "  otherwise: already joined, nothing to do",
    "the Key: if find(pylon) and find(relay) differ, bridge them",
  ];
  const rec = new Recorder();
  const uf = new UnionFind(graph.nodeIds());
  const components = [uf.components().length];
  const groups = (n: number) => `${n} group${n === 1 ? "" : "s"}`;
  rec.add(0, `${groups(components[0])}, one for each chamber.`, null);
  const join = (a: string, b: string, line: number) => {
    const merged = uf.union(a, b);
    components.push(uf.components().length);
    rec.marked = [...new Set([...rec.marked, a, b])];
    rec.add(merged ? line : 3, merged ? `Join ${name(a)} and ${name(b)}. ${groups(components[components.length - 1])} left.` : `${name(a)} and ${name(b)} are already in one group.`, null, [a, b]);
  };
  for (const e of graph.edges) join(e.a, e.b, 2);
  join(bridge.a, bridge.b, 4);
  return { title: "Union-find", code, steps: rec.steps, components };
}

export interface RouteComparison {
  /** Index in the walk of the first chamber that was off every shortest route, or null if none was. */
  splitAt: number | null;
  shortest: number;
}

/**
 * Where a walk first cost more than it had to. Two different routes can both
 * be shortest, so this looks for the first step after which the best
 * possible finish is already longer than the shortest route.
 */
export function compareWalk(graph: Graph, walk: string[], goal: string): RouteComparison {
  const left = (id: string) => (bfsShortestPath(graph, id, goal)?.length ?? Infinity) - 1;
  const shortest = left(walk[0]);
  const at = walk.findIndex((id, i) => i + left(id) > shortest);
  return { splitAt: at === -1 ? null : at, shortest };
}
