import { describe, it, expect, beforeEach } from "vitest";
import { computeGrade, loadBestRun, saveBestRun } from "./score";
import { TOTAL_OPTIMAL_HOPS } from "./store";

const KEY = "hollow-network-best-run";
const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  } as Storage;
});

const run = (hops: number, timeMs = 60_000) => ({
  hops,
  optimalHops: TOTAL_OPTIMAL_HOPS,
  timeMs,
  rewinds: 0,
  dejaVu: 0,
});

describe("best run storage", () => {
  it("counts Act V in the campaign optimum, so a perfect run is 29/29 and rank S", () => {
    expect(TOTAL_OPTIMAL_HOPS).toBe(29);
    expect(computeGrade(29, TOTAL_OPTIMAL_HOPS)).toBe("S");
  });

  it("keeps an honest score saved by the previous version, regraded against the true optimum", () => {
    store.set(KEY, JSON.stringify({ hops: 29, optimalHops: 26, timeMs: 81_000, rewinds: 1, dejaVu: 2, grade: "A" }));
    expect(loadBestRun(29)).toEqual({ hops: 29, optimalHops: 29, timeMs: 81_000, rewinds: 1, dejaVu: 2, grade: "S" });
  });

  it("ignores a stored best that only stage skipping could have produced", () => {
    store.set(KEY, JSON.stringify({ ...run(0), grade: "C" }));
    expect(loadBestRun(29)).toBeNull();
    expect(saveBestRun(run(40)).isNewBest).toBe(true);
    expect(loadBestRun(29)?.hops).toBe(40);
  });

  it.each(["not json", "null", "[]", "42", '{"hops":"30"}', '{"hops":30}', '{"hops":30,"timeMs":-1,"rewinds":0,"dejaVu":0}'])(
    "ignores malformed data: %s",
    (raw) => {
      store.set(KEY, raw);
      expect(loadBestRun(29)).toBeNull();
    }
  );

  it("replaces the best only for fewer hops, or equal hops in less time", () => {
    expect(saveBestRun(run(31)).isNewBest).toBe(true);
    expect(saveBestRun(run(33)).isNewBest).toBe(false);
    expect(saveBestRun(run(31, 90_000)).isNewBest).toBe(false);
    expect(saveBestRun(run(31, 50_000)).isNewBest).toBe(true);
    expect(saveBestRun(run(30, 99_000)).best.hops).toBe(30);
  });
});
