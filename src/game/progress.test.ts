import { describe, it, expect, beforeEach } from "vitest";
import { loadProgress, saveProgress } from "./progress";
import { useGameStore, ACTS } from "./store";

const KEY = "hollow-network-progress";
const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  globalThis.localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  } as Storage;
});

describe("campaign progress", () => {
  it("remembers the furthest stage and never goes backwards", () => {
    expect(loadProgress()).toBe(0);
    saveProgress(3);
    saveProgress(1);
    expect(loadProgress()).toBe(3);
  });

  it.each(["not json", "null", "7", "[]", '{"furthest":3}', '{"version":1,"furthest":8}', '{"version":1,"furthest":-1}', '{"version":1,"furthest":2.5}', '{"version":1,"furthest":"3"}'])(
    "falls back to a new game on %s",
    (raw) => {
      store.set(KEY, raw);
      expect(loadProgress()).toBe(0);
    }
  );

  it("is saved when a stage is reached, and starting there is a practice run", () => {
    useGameStore.getState().startRun();
    expect(useGameStore.getState().runPractice).toBe(false);
    useGameStore.getState().advanceToLevel(ACTS[1]);
    expect(loadProgress()).toBe(1);
    useGameStore.getState().startRun(1);
    expect(useGameStore.getState().level).toBe(ACTS[1]);
    expect(useGameStore.getState().runPractice).toBe(true);
    useGameStore.getState().startRun(0);
    expect(useGameStore.getState().runPractice).toBe(false);
  });
});
