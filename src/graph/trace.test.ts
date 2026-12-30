import { describe, it, expect } from "vitest";
import { ACTS, ACT3, ACT4, ACT5 } from "../game/levels";
import { bfsShortestPath } from "./bfs";
import { dfsPath } from "./dfs";
import { detectCycle } from "./cycleDetect";
import { compareWalk, traceBfs, traceCycle, traceDfs, traceUnion } from "./trace";
import type { AlgorithmTrace } from "./trace";

const name = (id: string) => id;
const solvable = ACTS.filter((a) => a !== ACT5);

function expectSound(trace: AlgorithmTrace): void {
  expect(trace.steps.length).toBeGreaterThan(0);
  for (const step of trace.steps) expect(trace.code[step.line]).toBeDefined();
}

describe("traces agree with the algorithms they show, on every stage", () => {
  it.each(solvable)("$id: BFS and DFS end on the same route as the tested versions", (act) => {
    const bfs = traceBfs(act.graph, act.startId, act.goalId!, name);
    expect(bfs.route).toEqual(bfsShortestPath(act.graph, act.startId, act.goalId!));
    expectSound(bfs);
    const dfs = traceDfs(act.graph, act.startId, act.goalId!, name);
    expect(dfs.route).toEqual(dfsPath(act.graph, act.startId, act.goalId!));
    expectSound(dfs);
  });

  it.each(solvable)("$id: cycle detection finds the same back edge, in the same order", (act) => {
    const trace = traceCycle(act.graph, act.startId, name);
    const real = detectCycle(act.graph, act.startId);
    expect(trace.backEdge).toEqual(real.backEdge);
    expect(trace.steps[trace.steps.length - 1].marked).toEqual(real.visitOrder);
    expectSound(trace);
  });

  it("Act V: the bridge takes the last two groups to one", () => {
    const trace = traceUnion(ACT5.graph, ACT5.bridge!, name);
    expect(trace.components).toEqual([4, 3, 2, 1]);
    expect(trace.steps[trace.steps.length - 1].line).toBe(4);
    expectSound(trace);
  });

  it("a dead end shows as a pop: Act III backs out of d3", () => {
    const trace = traceDfs(ACT3.graph, "start3", "goal3", name);
    expect(trace.steps.filter((s) => s.line === 3).map((s) => s.note)).toEqual([expect.stringContaining("beyond d3")]);
  });
});

describe("compareWalk", () => {
  it("an optimal walk never splits, whichever of two equal routes it takes", () => {
    expect(compareWalk(ACT4.graph, ["start4", "c1", "c2", "c3", "goal4"], "goal4")).toEqual({ splitAt: null, shortest: 4 });
    expect(compareWalk(ACT4.graph, ["start4", "c1", "c4", "c3", "goal4"], "goal4")).toEqual({ splitAt: null, shortest: 4 });
  });

  it("a detour splits at the first chamber off every shortest route", () => {
    expect(compareWalk(ACTS[1].graph, ["start", "n1", "n3", "goal"], "goal")).toEqual({ splitAt: 1, shortest: 2 });
  });

  it("a rewind splits at the dead end, not at the way back", () => {
    expect(compareWalk(ACT3.graph, ["start3", "d1", "d2", "d3", "d2", "d4", "goal3"], "goal3")).toEqual({ splitAt: 3, shortest: 4 });
  });
});
