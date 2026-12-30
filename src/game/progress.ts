import { ACTS } from "./levels";

const STORAGE_KEY = "hollow-network-progress";

/** Index of the furthest stage reached, or 0 when nothing usable is stored. */
export function loadProgress(): number {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (typeof data !== "object" || data === null) return 0;
    const { version, furthest } = data as Record<string, unknown>;
    const valid = version === 1 && typeof furthest === "number" && Number.isInteger(furthest) && furthest >= 0 && furthest < ACTS.length;
    return valid ? furthest : 0;
  } catch {
    return 0;
  }
}

export function saveProgress(stage: number): void {
  if (stage <= loadProgress()) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: 1, furthest: stage }));
  } catch {
    /* storage unavailable: progress lasts for this visit only */
  }
}
