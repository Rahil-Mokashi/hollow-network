import { describe, it, expect } from "vitest";
import { MinHeap } from "./heap";
import { dijkstra } from "./dijkstra";
import { bellmanFord, bellmanFordPath, hasNegativeCycle } from "./bellmanFord";
import { astarGraph } from "./flawed";
import { outgoing, pathCost } from "./weighted";
import type { WeightedEdge, WeightedGraph } from "./weighted";
import { seededRandom } from "./random";
import { BREAKER_LEVELS, MAX_EDGES, MAX_NODES, corridorKey, countEdits, graphProblem, judge, mapEstimate, toWeighted, trustedRoute } from "./breaker";
import type { BreakerLevel } from "./breaker";

/** The oracle: tries every simple path. Far too slow to ship, but too simple to be wrong. */
function bruteForce(graph: WeightedGraph, start: string, goal: string): number {
  let best = Infinity;
  const visit = (node: string, seen: Set<string>, cost: number): void => {
    if (node === goal) {
      best = Math.min(best, cost);
      return;
    }
    for (const { to, weight } of outgoing(graph, node)) if (!seen.has(to)) visit(to, new Set(seen).add(to), cost + weight);
  };
  visit(start, new Set([start]), 0);
  return best;
}

/** Tries every simple cycle. Only used on directed graphs. */
function bruteForceNegativeCycle(graph: WeightedGraph): boolean {
  let found = false;
  for (const start of graph.nodes) {
    const visit = (node: string, seen: Set<string>, cost: number): void => {
      for (const { to, weight } of outgoing(graph, node)) {
        if (to === start && cost + weight < 0) found = true;
        if (!seen.has(to)) visit(to, new Set(seen).add(to), cost + weight);
      }
    };
    visit(start, new Set([start]), 0);
  }
  return found;
}

function randomEdges(rand: () => number, nodes: string[], directed: boolean, min: number, max: number, density: number): WeightedEdge[] {
  const list: WeightedEdge[] = [];
  for (const a of nodes) {
    for (const b of nodes) {
      if (a === b || (!directed && a > b) || rand() > density) continue;
      list.push({ a, b, weight: min + Math.floor(rand() * (max - min + 1)) });
    }
  }
  return list;
}

const names = (n: number) => "ABCDEFGH".slice(0, n).split("");

describe("MinHeap", () => {
  it("returns random input in sorted order, ties in insertion order", () => {
    const rand = seededRandom(3);
    for (let trial = 0; trial < 50; trial++) {
      const input = Array.from({ length: Math.floor(rand() * 40) }, (_, i) => ({ i, p: Math.floor(rand() * 10) }));
      const heap = new MinHeap<number>();
      input.forEach(({ i, p }) => heap.push(i, p));
      const out: number[] = [];
      while (heap.size > 0) out.push(heap.pop()!.value);
      expect(out).toEqual([...input].sort((x, y) => x.p - y.p || x.i - y.i).map((x) => x.i));
      expect(heap.pop()).toBeUndefined();
    }
  });
});

describe("trusted algorithms against a brute-force search of every simple path", () => {
  it("Dijkstra: 300 random graphs without negative weights", () => {
    const rand = seededRandom(11);
    for (let trial = 0; trial < 300; trial++) {
      const nodes = names(2 + Math.floor(rand() * 6));
      const directed = trial % 2 === 0;
      const graph = { directed, nodes, edges: randomEdges(rand, nodes, directed, 0, 20, 0.2 + rand() * 0.6) };
      const goal = nodes[nodes.length - 1];
      const run = dijkstra(graph, "A", goal);
      expect(run.cost).toBe(bruteForce(graph, "A", goal));
      if (run.path) expect(pathCost(graph, run.path)).toBe(run.cost);
    }
  });

  it("Bellman-Ford: 300 random directed graphs with negative weights and no negative cycle", () => {
    const rand = seededRandom(12);
    let checked = 0;
    let negative = 0;
    while (checked < 300) {
      const nodes = names(2 + Math.floor(rand() * 6));
      const graph = { directed: true, nodes, edges: randomEdges(rand, nodes, true, -9, 20, 0.2 + rand() * 0.5) };
      expect(hasNegativeCycle(graph)).toBe(bruteForceNegativeCycle(graph));
      if (hasNegativeCycle(graph)) {
        expect(() => bellmanFord(graph, "A")).toThrow();
        continue;
      }
      checked++;
      if (graph.edges.some((e) => e.weight < 0)) negative++;
      const goal = nodes[nodes.length - 1];
      const run = bellmanFordPath(graph, "A", goal);
      expect(run.cost).toBe(bruteForce(graph, "A", goal));
      if (run.path) expect(pathCost(graph, run.path)).toBe(run.cost);
    }
    expect(negative).toBeGreaterThan(100);
  });

  it("BFS: 200 random graphs, counted in hops", () => {
    const rand = seededRandom(13);
    for (let trial = 0; trial < 200; trial++) {
      const nodes = names(2 + Math.floor(rand() * 6));
      const level = { ...BREAKER_LEVELS[0], start: "A", goal: nodes[nodes.length - 1] };
      const graph = { directed: false, nodes, edges: randomEdges(rand, nodes, false, 1, 1, 0.2 + rand() * 0.6) };
      expect(trustedRoute(level, graph).cost).toBe(bruteForce(graph, "A", level.goal));
    }
  });
});

describe("why the flawed algorithms are only sometimes wrong", () => {
  it("A* matches Dijkstra on 200 random graphs whenever the heuristic never overestimates", () => {
    const rand = seededRandom(14);
    for (let trial = 0; trial < 200; trial++) {
      const nodes = names(2 + Math.floor(rand() * 6));
      const goal = nodes[nodes.length - 1];
      const graph = { directed: false, nodes, edges: randomEdges(rand, nodes, false, 1, 20, 0.5) };
      const h = new Map(nodes.map((n) => {
        const left = dijkstra(graph, n, goal).cost;
        return [n, left === Infinity ? 0 : Math.floor(rand() * (left + 1))];
      }));
      expect(astarGraph(graph, "A", goal, (n) => h.get(n)!).cost).toBe(dijkstra(graph, "A", goal).cost);
    }
  });
});

describe.each(BREAKER_LEVELS)("Breaker level $id: $title", (level: BreakerLevel) => {
  it("starts valid, unbroken and inside the size limits", () => {
    expect(level.nodes.length).toBeLessThanOrEqual(MAX_NODES);
    expect(level.edges.length).toBeLessThanOrEqual(MAX_EDGES);
    expect(graphProblem(level, level.edges)).toBeNull();
    expect(judge(level, level.edges).status).toBe("holds");
  });

  it("has a stored solution that is valid, inside the budget, and breaks the claim", () => {
    expect(graphProblem(level, level.solution)).toBeNull();
    expect(countEdits(level, level.edges, level.solution)).toBeLessThanOrEqual(level.budget);
    const verdict = judge(level, level.solution);
    expect(verdict.status).toBe("broken");
    expect(verdict.firstError).toMatch(/^Step \d+: /);
  });

  it("gives a true verdict and a true first wrong step on random graphs", () => {
    const rand = seededRandom(100 + level.id);
    const ids = level.nodes.map((n) => n.id);
    const h = (id: string) => mapEstimate(level, id);
    let broken = 0;
    // Most random graphs with negative weights have a negative cycle and are refused, so that level needs more tries.
    const trials = level.directed ? 4000 : 400;
    for (let trial = 0; trial < trials; trial++) {
      const list = randomEdges(rand, ids, level.directed, level.minWeight, level.maxWeight, 0.25 + rand() * 0.3).slice(0, MAX_EDGES);
      if (graphProblem(level, list)) continue;
      const graph = toWeighted(level, list);
      const truth = bruteForce(graph, level.start, level.goal);
      const verdict = judge(level, list);
      expect(verdict.trustedCost).toBe(truth);
      if (verdict.flawedPath) expect(pathCost(graph, verdict.flawedPath)).toBe(verdict.flawedCost);
      const status = truth === Infinity ? "unreachable" : verdict.flawedCost === truth ? "holds" : "broken";
      expect(verdict.status).toBe(status);
      const at = verdict.trace.findIndex((t) => t.wrong);
      expect(at >= 0).toBe(status === "broken");
      if (status !== "broken") continue;
      broken++;

      if (level.flawed === "dfs" || level.flawed === "greedy") {
        const finish = (i: number) => pathCost(graph, verdict.flawedWalk.slice(0, i + 1)) + bruteForce(graph, verdict.flawedWalk[i], level.goal);
        for (let i = 0; i < at; i++) expect(finish(i)).toBe(truth);
        expect(finish(at)).toBeGreaterThan(truth);
      } else if (level.flawed === "dijkstra") {
        const settled = verdict.trace.map((t) => t.text.match(/^Settle (\w) at (-?\d+)$/)!);
        settled.slice(0, at).forEach(([, id, d]) => expect(Number(d)).toBe(bruteForce(graph, level.start, id)));
        expect(Number(settled[at][2])).toBeGreaterThan(bruteForce(graph, level.start, settled[at][1]));
      } else {
        const [, said, id, left] = verdict.firstError!.match(/estimate said (\d+) was left from (\w)\. In truth only (\d+)/)!;
        expect(Number(said)).toBe(h(id));
        expect(Number(left)).toBe(bruteForce(graph, id, level.goal));
        expect(Number(said)).toBeGreaterThan(Number(left));
      }
    }
    expect(broken).toBeGreaterThan(20);
  });
});

describe("Breaker rules", () => {
  const [one, two, three] = BREAKER_LEVELS;

  it("level 1 is won in one move, and undoing an edit gives the budget back", () => {
    expect(judge(one, [...one.edges, { a: "C", b: "B", weight: 1 }]).status).toBe("broken");
    const repriced = two.edges.map((e, i) => (i === 0 ? { ...e, weight: 9 } : e));
    expect(countEdits(two, two.edges, repriced)).toBe(1);
    expect(countEdits(two, two.edges, [...two.edges].reverse())).toBe(0);
    expect(corridorKey(two, "B", "A")).toBe(corridorKey(two, "A", "B"));
    expect(corridorKey(three, "B", "A")).not.toBe(corridorKey(three, "A", "B"));
  });

  it("refuses a negative cycle, even where the start cannot reach it", () => {
    expect(graphProblem(three, [...three.edges, { a: "D", b: "C", weight: 1 }])).toMatch(/below zero/);
    expect(graphProblem(three, [{ a: "A", b: "E", weight: 1 }, { a: "B", b: "C", weight: -3 }, { a: "C", b: "B", weight: 2 }])).toMatch(/below zero/);
  });

  it("refuses loops onto the same chamber, doubled corridors, unknown chambers and bad costs", () => {
    const add = (e: WeightedEdge) => graphProblem(two, [...two.edges, e]);
    expect(add({ a: "A", b: "A", weight: 1 })).toMatch(/two different/);
    expect(add({ a: "B", b: "A", weight: 1 })).toMatch(/already joined/);
    expect(add({ a: "A", b: "Z", weight: 1 })).toMatch(/does not exist/);
    for (const weight of [0, 21, 1.5, NaN]) expect(add({ a: "A", b: "G", weight })).toMatch(/whole numbers/);
  });
});
