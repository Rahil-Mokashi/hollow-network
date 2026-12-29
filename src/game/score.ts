export interface RunResult {
  hops: number;
  optimalHops: number;
  timeMs: number;
  rewinds: number;
  dejaVu: number;
}

export interface BestRun extends RunResult {
  grade: string;
}

const STORAGE_KEY = "hollow-network-best-run";

/** Efficiency-based letter grade — how close the run's total hops came to the theoretical optimum. */
export function computeGrade(hops: number, optimalHops: number): string {
  if (hops <= 0) return "C";
  const ratio = optimalHops / hops;
  if (ratio >= 0.95) return "S";
  if (ratio >= 0.85) return "A";
  if (ratio >= 0.7) return "B";
  return "C";
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

/**
 * Reads the stored best run, trusting nothing about its shape. A stored run
 * with fewer hops than the optimum can only have come from skipping stages
 * (older versions saved those), so it is ignored. The grade is recomputed,
 * because older versions graded against an optimum that left out Act V.
 */
export function loadBestRun(optimalHops: number): BestRun | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    if (typeof data !== "object" || data === null) return null;
    const { hops, timeMs, rewinds, dejaVu } = data as Record<string, unknown>;
    if (!isCount(hops) || !isCount(timeMs) || !isCount(rewinds) || !isCount(dejaVu)) return null;
    if (hops < optimalHops) return null;
    return { hops, optimalHops, timeMs, rewinds, dejaVu, grade: computeGrade(hops, optimalHops) };
  } catch {
    return null;
  }
}

function isBetter(a: RunResult, b: BestRun): boolean {
  if (a.hops !== b.hops) return a.hops < b.hops;
  return a.timeMs < b.timeMs;
}

/** Saves the run as the new best if it beats the stored one (fewer hops, then faster time). */
export function saveBestRun(result: RunResult): { best: BestRun; isNewBest: boolean } {
  const candidate: BestRun = { ...result, grade: computeGrade(result.hops, result.optimalHops) };
  const prev = loadBestRun(result.optimalHops);
  if (prev && !isBetter(result, prev)) return { best: prev, isNewBest: false };
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(candidate));
  } catch {
    /* localStorage unavailable — best-run tracking degrades gracefully to session-only */
  }
  return { best: candidate, isNewBest: true };
}

export function formatTime(ms: number): string {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}
