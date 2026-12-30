import { create } from "zustand";

export type QualitySetting = "auto" | "low" | "high";

const STORAGE_KEY = "hollow-network-quality";

interface QualityState {
  setting: QualitySetting;
  /** Set by the frame-rate monitor while the setting is "auto". */
  autoLow: boolean;
  reducedMotion: boolean;
  choose: (setting: QualitySetting) => void;
  setAutoLow: (low: boolean) => void;
}

function loadSetting(): QualitySetting {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw === "low" || raw === "high" ? raw : "auto";
  } catch {
    return "auto";
  }
}

const motionQuery = typeof window !== "undefined" ? window.matchMedia?.("(prefers-reduced-motion: reduce)") : undefined;

export const useQualityStore = create<QualityState>((set) => ({
  setting: loadSetting(),
  autoLow: false,
  reducedMotion: motionQuery?.matches ?? false,
  choose: (setting) => {
    try {
      localStorage.setItem(STORAGE_KEY, setting);
    } catch {
      /* the choice then lasts for this visit only */
    }
    set({ setting, autoLow: false });
  },
  setAutoLow: (autoLow) => set({ autoLow }),
}));

motionQuery?.addEventListener("change", (e) => useQualityStore.setState({ reducedMotion: e.matches }));

export const isLow = (s: Pick<QualityState, "setting" | "autoLow">): boolean =>
  s.setting === "low" || (s.setting === "auto" && s.autoLow);

export const useLowQuality = (): boolean => useQualityStore(isLow);
export const useReducedMotion = (): boolean => useQualityStore((s) => s.reducedMotion);
