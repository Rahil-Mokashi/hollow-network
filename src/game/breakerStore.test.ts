import { describe, it, expect, beforeEach } from "vitest";
import { BREAKER_LEVELS } from "../graph/breaker";
import { useBreakerStore } from "./breakerStore";
import { encodeChallenge } from "./challengeLink";

const game = () => useBreakerStore.getState();
const [one, two, three] = BREAKER_LEVELS;

describe("The Breaker store", () => {
  beforeEach(() => game().loadLevel(one));

  it("wins level 1 by picking two chambers", () => {
    game().pick("B");
    expect(game().selectedId).toBe("B");
    game().pick("C");
    expect(game().verdict.status).toBe("broken");
    expect(game().edits).toBe(1);
  });

  it("refuses an edit over the budget, and picking the pair again undoes the first for free", () => {
    game().setCorridor("A", "D", 1);
    game().setCorridor("A", "E", 1);
    expect(game().message).toMatch(/allows 1/);
    expect(game().edges).toHaveLength(one.edges.length + 1);
    game().pick("D");
    game().pick("A");
    expect(game().edits).toBe(0);
    expect(game().message).toBeNull();
  });

  it("puts a cut corridor back at its old cost", () => {
    game().loadLevel(two);
    game().removeCorridor("C", "E");
    expect(game().edits).toBe(1);
    game().pick("E");
    game().pick("C");
    expect(game().edits).toBe(0);
  });

  it("refuses a negative cycle and leaves the graph as it was", () => {
    game().loadLevel(three);
    game().setCorridor("D", "C", 1);
    expect(game().message).toMatch(/below zero/);
    expect(game().edges).toEqual(three.edges);
  });

  it("every stored solution can be reached one edit at a time within the budget", () => {
    for (const level of BREAKER_LEVELS) {
      game().loadLevel(level);
      for (const e of level.solution) {
        if (!level.edges.some((x) => x.a === e.a && x.b === e.b && x.weight === e.weight)) game().setCorridor(e.a, e.b, e.weight);
      }
      expect(game().message).toBeNull();
      expect(game().verdict.status).toBe("broken");
    }
  });

  it("opens a good link, and falls back to level 1 with a message on a bad one", () => {
    game().openLink(encodeChallenge(two, two.solution));
    expect(game().level.id).toBe(2);
    expect(game().arrivedBroken).toBe(true);
    game().openLink("#breaker=v1.2.AB99");
    expect(game().level.id).toBe(1);
    expect(game().edges).toEqual(one.edges);
    expect(game().message).toMatch(/could not be opened/);
  });
});
