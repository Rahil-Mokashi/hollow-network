import { describe, it, expect } from "vitest";
import { Graph } from "./types";
import { detectCycle, edgeKey, wardStart, wardStep } from "./cycleDetect";
import { seededRandom } from "./random";

function walk(nodes: string[]): boolean[] {
  let state = wardStart(nodes[0]);
  return nodes.slice(1).map((to) => {
    const step = wardStep(state, to);
    state = step.state;
    return step.dejaVu;
  });
}

describe("Cycle Ward walk rule", () => {
  it("never counts retracing, however far back", () => {
    expect(walk(["s", "a", "b", "c", "b", "a", "s"])).toEqual(Array(6).fill(false));
  });

  it("does not count walking the same branch again after backing out of it", () => {
    expect(walk(["s", "a", "s", "a", "b"])).toEqual([false, false, false, false]);
  });

  it("counts the step that closes a ring, and stepping back off it again does not", () => {
    expect(walk(["s", "a", "b", "c", "a", "c"])).toEqual([false, false, false, true, false]);
  });

  it("counts every further lap of the ring", () => {
    expect(walk(["a", "b", "c", "a", "b", "c", "a"])).toEqual([false, false, true, true, true, true]);
  });

  it("counts closing a ring from the other side after backing out", () => {
    expect(walk(["a", "b", "c", "b", "a", "d", "c"])).toEqual([false, false, false, false, false, true]);
  });

  it("agrees with detectCycle on random walks: silent on trees, and fires exactly when a new corridor closes a cycle", () => {
    const rand = seededRandom(7);
    for (let trial = 0; trial < 300; trial++) {
      const n = 3 + Math.floor(rand() * 5);
      const graph = new Graph();
      for (let i = 0; i < n; i++) graph.addNode({ id: `n${i}`, position: [0, 0, 0] });
      for (let i = 1; i < n; i++) graph.addEdge(`n${i}`, `n${Math.floor(rand() * i)}`);
      for (let extra = 0; extra < trial % 3; extra++) {
        const a = `n${Math.floor(rand() * n)}`;
        const b = `n${Math.floor(rand() * n)}`;
        if (a !== b && !graph.hasEdge(a, b)) graph.addEdge(a, b);
      }

      let at = "n0";
      let state = wardStart(at);
      const walked = new Graph();
      walked.addNode({ id: at, position: [0, 0, 0] });
      const seen = new Set<string>();
      for (let step = 0; step < 25; step++) {
        const options = graph.neighbors(at);
        const to = options[Math.floor(rand() * options.length)];
        const key = edgeKey(at, to);
        const closesNewCycle = !seen.has(key) && walked.nodes.has(to);
        if (!seen.has(key)) {
          seen.add(key);
          if (!walked.nodes.has(to)) walked.addNode({ id: to, position: [0, 0, 0] });
          walked.addEdge(at, to);
        }
        const result = wardStep(state, to);
        if (closesNewCycle) expect(result.dejaVu).toBe(true);
        if (result.dejaVu) expect(detectCycle(walked, "n0").hasCycle).toBe(true);
        state = result.state;
        at = to;
      }
    }
  });
});
