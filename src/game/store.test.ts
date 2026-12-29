import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { Graph } from "../graph/types";
import { useGameStore, TOTAL_OPTIMAL_HOPS } from "./store";
import { computeGrade } from "./score";
import { ACT2, ACT2B, ACT3, ACT3B, ACT4, ACT4B, ACT5 } from "./levels";
import type { LevelDef } from "./levels";

// A minimal, deliberately unforgiving DFS level: one edge, zero rewind
// charges. The only legal move is the forced descent into the dead end,
// after which there is nothing left to do but fail — this exercises the
// generalized stuck-detection path that no shipped act naturally reaches
// (every real level keeps at least one spare rewind charge by design).
function buildStrandedTestLevel(): LevelDef {
  const g = new Graph();
  g.addNode({ id: "start", position: [0, 0, 0] });
  g.addNode({ id: "deadend", position: [-2, 0, -2] });
  g.addNode({ id: "goal", position: [5, 0, 5] }); // unreachable from this component on purpose
  g.addEdge("start", "deadend");

  return {
    id: "test-stranded",
    title: "Test",
    graph: g,
    startId: "start",
    goalId: "goal",
    ability: "dfsGrapple",
    rewindCharges: 0,
    briefing: "",
  };
}

describe("stuck-detection (DFS Grapple, no legal move remaining)", () => {
  beforeEach(() => {
    useGameStore.getState().loadLevel(buildStrandedTestLevel());
  });

  it("is not stuck at the start (a forward move exists)", () => {
    expect(useGameStore.getState().failed).toBe(false);
  });

  it("fires failed/'stuck' the moment the forced dead-end leaves no legal move", () => {
    const { beginTravel, finishTravel } = useGameStore.getState();
    beginTravel("deadend"); // the only move: commits into the dead end
    finishTravel(); // simulates the travel animation completing

    const state = useGameStore.getState();
    expect(state.currentNodeId).toBe("deadend");
    expect(state.failed).toBe(true);
    expect(state.failReason).toBe("stuck");
  });

  it("Retry (restartLevel) clears the stuck state and returns to the start", () => {
    const { beginTravel, finishTravel, restartLevel } = useGameStore.getState();
    beginTravel("deadend");
    finishTravel();
    expect(useGameStore.getState().failed).toBe(true);

    restartLevel();
    const state = useGameStore.getState();
    expect(state.failed).toBe(false);
    expect(state.currentNodeId).toBe("start");
  });

  it("does not misfire stuck-detection for abilities other than dfsGrapple", () => {
    // Same shape, but BFS Torch — canTravelTo always allows re-treading
    // revealed ground for non-dfsGrapple abilities, so "only one neighbor"
    // should never be misread as a dead end.
    const g = new Graph();
    g.addNode({ id: "s2", position: [0, 0, 0] });
    g.addNode({ id: "e2", position: [-2, 0, -2] });
    g.addEdge("s2", "e2");
    const level: LevelDef = {
      id: "test-bfs-single-edge",
      title: "Test",
      graph: g,
      startId: "s2",
      goalId: null,
      ability: "bfsTorch",
      briefing: "",
    };
    useGameStore.getState().loadLevel(level);
    // Simulate the Torch having already revealed e2, without depending on
    // the ability's real setTimeout — that timing is covered elsewhere.
    useGameStore.setState({ revealedNodeIds: new Set(["s2", "e2"]) });
    const { beginTravel, finishTravel } = useGameStore.getState();
    beginTravel("e2");
    finishTravel();
    expect(useGameStore.getState().currentNodeId).toBe("e2");
    expect(useGameStore.getState().failed).toBe(false);
  });
});

/** Plays moves exactly as the scene does: start a travel, then finish it. */
function hop(...ids: string[]): void {
  for (const id of ids) {
    const before = useGameStore.getState().hopsTaken;
    useGameStore.getState().beginTravel(id);
    useGameStore.getState().finishTravel();
    expect(useGameStore.getState().hopsTaken, `move to ${id} should be legal`).toBe(before + 1);
  }
}

function fireTorch(): void {
  useGameStore.getState().triggerAbility();
  vi.advanceTimersByTime(500);
}

function playActFive(): void {
  hop("pylon");
  useGameStore.getState().triggerAbility();
  expect(useGameStore.getState().bridgeActive).toBe(true);
  hop("relay", "goal5");
  expect(useGameStore.getState().wonFinale).toBe(true);
}

describe("campaign rules", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    useGameStore.getState().startRun();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("a perfect run is 29 hops against an optimum of 29", () => {
    const s = useGameStore.getState();
    hop("d", "portal");
    s.advanceToLevel(ACT2);
    fireTorch();
    hop("n2");
    fireTorch();
    hop("goal");
    s.advanceToLevel(ACT2B);
    for (const id of ["p1", "p3", "goal2b"]) {
      fireTorch();
      hop(id);
    }
    s.advanceToLevel(ACT3);
    hop("d1", "d2", "d4", "goal3");
    s.advanceToLevel(ACT3B);
    hop("f1", "f2", "f4", "f5", "f7", "goal3b");
    s.advanceToLevel(ACT4);
    hop("c1", "c2", "c3", "goal4");
    s.advanceToLevel(ACT4B);
    hop("g1", "g2", "g3", "g4", "goal4b");
    s.advanceToLevel(ACT5);
    playActFive();

    const end = useGameStore.getState();
    expect(end.runHops).toBe(29);
    expect(end.runDejaVu).toBe(0);
    expect(end.runPractice).toBe(false);
    expect(TOTAL_OPTIMAL_HOPS).toBe(29);
    expect(computeGrade(end.runHops, TOTAL_OPTIMAL_HOPS)).toBe("S");
  });

  it("skipping any stage marks the run as practice, and a new run clears the mark", () => {
    for (let i = 0; i < 8; i++) useGameStore.getState().skipLevel();
    expect(useGameStore.getState().wonFinale).toBe(true);
    expect(useGameStore.getState().runPractice).toBe(true);
    useGameStore.getState().startRun();
    expect(useGameStore.getState().runPractice).toBe(false);
  });

  it("Act V can be won twice in a row with the Key", () => {
    useGameStore.getState().loadLevel(ACT5);
    playActFive();
    useGameStore.getState().loadLevel(ACT5);
    expect(useGameStore.getState().graph.hasEdge("pylon", "relay")).toBe(false);
    playActFive();
    expect(ACT5.graph.hasEdge("pylon", "relay")).toBe(false);
  });

  it("Act V: the island cannot be entered before the Key is used", () => {
    useGameStore.getState().loadLevel(ACT5);
    hop("pylon");
    expect(useGameStore.getState().canTravelTo("relay")).toBe(false);
  });

  it("Act III: stepping into the first chamber and back does not strand the player", () => {
    useGameStore.getState().loadLevel(ACT3);
    hop("d1", "start3");
    expect(useGameStore.getState().failed).toBe(false);
    expect(useGameStore.getState().rewindCharges).toBe(2);
    hop("d1", "d2", "d4", "goal3");
    expect(useGameStore.getState().won).toBe(true);
  });

  it("Act III: no reachable position with a charge left is stranded, and zero charges can be", () => {
    for (const level of [ACT3, ACT3B]) {
      let stranded = 0;
      const explore = (moves: string[]): void => {
        useGameStore.getState().loadLevel(level);
        hop(...moves);
        const s = useGameStore.getState();
        if (s.failed) {
          stranded++;
          expect(s.rewindCharges, `${level.id}: ${moves.join(" ")}`).toBe(0);
          return;
        }
        if (s.won) return;
        const options = s.graph.neighbors(s.currentNodeId).filter((id) => s.canTravelTo(id));
        for (const id of options) explore([...moves, id]);
      };
      explore([]);
      expect(stranded).toBeGreaterThan(0);
    }
  });

  it("Act IV: retracing a step is not déjà vu, closing the ring is, and three losses send the player back", () => {
    useGameStore.getState().loadLevel(ACT4);
    hop("c1", "start4", "c1", "c2", "c1");
    expect(useGameStore.getState().loopRepeats).toBe(0);
    hop("c2", "c3", "c4", "c1");
    expect(useGameStore.getState().loopRepeats).toBe(1);
    hop("c2", "c3");
    expect(useGameStore.getState().currentNodeId).toBe("start4");
    expect(useGameStore.getState().loopRepeats).toBe(0);
    expect(useGameStore.getState().runDejaVu).toBe(3);
  });

  it("a Torch fired just before leaving a stage reveals nothing on the next one", () => {
    useGameStore.getState().loadLevel(ACT2);
    useGameStore.getState().triggerAbility();
    vi.advanceTimersByTime(200);
    useGameStore.getState().loadLevel(ACT3);
    vi.advanceTimersByTime(1000);
    expect([...useGameStore.getState().revealedNodeIds]).toEqual(["start3"]);
  });
});
