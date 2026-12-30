import { create } from "zustand";
import { BREAKER_LEVELS, corridorKey, countEdits, graphProblem, judge } from "../graph/breaker";
import type { BreakerLevel, Verdict } from "../graph/breaker";
import type { WeightedEdge } from "../graph/weighted";
import { decodeChallenge } from "./challengeLink";
import { playCommit, playDejaVu, playFanfare, playRewind } from "../audio/sound";

interface BreakerState {
  level: BreakerLevel;
  /** The graph this attempt began with: the level's own, or the one from a challenge link. */
  startEdges: WeightedEdge[];
  edges: WeightedEdge[];
  edits: number;
  verdict: Verdict;
  /** True when the graph came from a link and was already broken, so there is nothing left to solve. */
  arrivedBroken: boolean;
  /** Why the last edit or link was refused. */
  message: string | null;
  /** Levels beaten this visit. */
  solved: number[];
  selectedId: string | null;

  loadLevel: (level: BreakerLevel, edges?: WeightedEdge[]) => void;
  setCorridor: (a: string, b: string, weight: number) => void;
  removeCorridor: (a: string, b: string) => void;
  /** Two clicks on chambers: join them, or cut the corridor that already joins them. */
  pick: (id: string) => void;
  reset: () => void;
  openLink: (hash: string) => void;
}

function fresh(level: BreakerLevel, edges: WeightedEdge[]) {
  const verdict = judge(level, edges);
  return { level, startEdges: edges, edges, edits: 0, verdict, arrivedBroken: verdict.status === "broken", message: null, selectedId: null };
}

export const useBreakerStore = create<BreakerState>((set, get) => {
  function tryEdges(next: WeightedEdge[]): void {
    const { level, startEdges, verdict: before, arrivedBroken, solved } = get();
    const problem = graphProblem(level, next);
    const edits = countEdits(level, startEdges, next);
    if (problem ?? edits > level.budget) {
      playRewind();
      set({
        selectedId: null,
        message: problem ?? `That would be ${edits} changes, and this level allows ${level.budget}. Undo one first: putting a corridor back is free.`,
      });
      return;
    }
    const verdict = judge(level, next);
    if (verdict.status === "broken" && !arrivedBroken && !solved.includes(level.id)) set({ solved: [...solved, level.id] });
    if (verdict.status === "broken" && before.status !== "broken") playFanfare();
    else if (verdict.status === "unreachable") playDejaVu();
    else playCommit();
    set({ edges: next, edits, verdict, message: null, selectedId: null });
  }

  return {
    ...fresh(BREAKER_LEVELS[0], BREAKER_LEVELS[0].edges),
    solved: [],

    loadLevel: (level, edges = level.edges) => set(fresh(level, edges)),

    setCorridor: (a, b, weight) => {
      const { level, edges } = get();
      const key = corridorKey(level, a, b);
      const exists = edges.some((e) => corridorKey(level, e.a, e.b) === key);
      tryEdges(exists ? edges.map((e) => (corridorKey(level, e.a, e.b) === key ? { ...e, weight } : e)) : [...edges, { a, b, weight }]);
    },

    removeCorridor: (a, b) => {
      const { level, edges } = get();
      const key = corridorKey(level, a, b);
      tryEdges(edges.filter((e) => corridorKey(level, e.a, e.b) !== key));
    },

    pick: (id) => {
      const { selectedId, level, edges, startEdges } = get();
      if (selectedId === null) return set({ selectedId: id, message: null });
      if (selectedId === id) return set({ selectedId: null });
      const key = corridorKey(level, selectedId, id);
      if (edges.some((e) => corridorKey(level, e.a, e.b) === key)) return get().removeCorridor(selectedId, id);
      // A corridor cut by mistake comes back at its old cost.
      const original = startEdges.find((e) => corridorKey(level, e.a, e.b) === key);
      get().setCorridor(selectedId, id, original?.weight ?? 1);
    },

    reset: () => {
      const { level, startEdges } = get();
      set(fresh(level, startEdges));
    },

    openLink: (hash) => {
      const link = decodeChallenge(hash);
      if (link.kind === "ok") set(fresh(link.level, link.edges));
      if (link.kind === "bad") set({ ...fresh(BREAKER_LEVELS[0], BREAKER_LEVELS[0].edges), message: link.message });
    },
  };
});
