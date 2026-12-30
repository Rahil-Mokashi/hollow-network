import { describe, it, expect } from "vitest";
import { BREAKER_LEVELS, MAX_EDGES } from "../graph/breaker";
import { decodeChallenge, encodeChallenge } from "./challengeLink";

describe("challenge links", () => {
  it.each(BREAKER_LEVELS)("round-trips level $id, start and solution", (level) => {
    for (const edges of [level.edges, level.solution, []]) {
      expect(decodeChallenge(encodeChallenge(level, edges))).toEqual({ kind: "ok", level, edges });
    }
  });

  it("accepts a full-size network with the longest costs", () => {
    const level = BREAKER_LEVELS[1];
    const ids = level.nodes.map((n) => n.id);
    const edges = ids.flatMap((a, i) => ids.slice(i + 1).map((b) => ({ a, b, weight: 20 }))).slice(0, MAX_EDGES);
    expect(edges).toHaveLength(MAX_EDGES);
    expect(decodeChallenge(encodeChallenge(level, edges)).kind).toBe("ok");
  });

  it("leaves other hashes alone", () => {
    expect(decodeChallenge("").kind).toBe("none");
    expect(decodeChallenge("#section").kind).toBe("none");
  });

  it.each([
    ["empty", ""],
    ["missing parts", "v1.1"],
    ["extra parts", "v1.1.AB1.CD1"],
    ["old version", "v0.1.AB1"],
    ["unknown level", "v1.9.AB1"],
    ["prototype key as level", "v1.__proto__.AB1"],
    ["unknown chamber", "v1.1.AZ1"],
    ["chamber not on this level", "v1.1.AH1"],
    ["cost below range", "v1.3.AB-10"],
    ["cost above range", "v1.2.AB21"],
    ["negative cost on a level without them", "v1.2.AB-1"],
    ["cost too long", "v1.2.AB999999"],
    ["not a whole number", "v1.2.AB1.5"],
    ["exponent", "v1.2.AB1e1"],
    ["leading zero", "v1.2.AB07"],
    ["minus zero", "v1.3.AB-0"],
    ["lower case", "v1.1.ab1"],
    ["loop", "v1.1.AA1"],
    ["doubled corridor", "v1.1.AB1_BA1"],
    ["empty item", "v1.1.AB1__CD1"],
    ["negative cycle", "v1.3.AB1_BA-2"],
    ["markup", "v1.1.<img src=x onerror=alert(1)>"],
    ["escaped", "v1.1.%41B1"],
    ["oversized", "v1.1." + "AB1_".repeat(5000)],
  ])("rejects %s without throwing", (_name, body) => {
    const result = decodeChallenge("#breaker=" + body);
    expect(result.kind).toBe("bad");
    // The message is fixed text: nothing from the link is repeated back.
    if (result.kind === "bad") expect(result.message).not.toMatch(/[<%]/);
  });

  it("survives random junk", () => {
    const alphabet = "v1.23AB_-0Z%<\u0000";
    for (let i = 0; i < 2000; i++) {
      const junk = Array.from({ length: i % 40 }, (_, k) => alphabet[(i * 7 + k * k * 13 + k) % alphabet.length]).join("");
      expect(() => decodeChallenge("#breaker=" + junk)).not.toThrow();
    }
  });
});
