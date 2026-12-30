import { lazy, Suspense, useEffect, useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { Scene } from "./scene/Scene";
import { TitleBackdrop } from "./scene/TitleBackdrop";
import { HUD } from "./ui/HUD";
import { Minimap } from "./ui/Minimap";
import { FieldNotes } from "./ui/FieldNotes";
import { AlgorithmTrace } from "./ui/AlgorithmTrace";
import { TitleScreen } from "./ui/TitleScreen";
import { MazeUI } from "./ui/MazeUI";
import { ArchiveUI } from "./ui/ArchiveUI";
import { SortUI } from "./ui/SortUI";
import { AudioToggle } from "./ui/AudioToggle";
import { QualityToggle } from "./ui/QualityToggle";
import { useQualityStore, useLowQuality, useReducedMotion } from "./game/qualityStore";
import { useGameStore } from "./game/store";
import { setAmbientProfile } from "./audio/sound";
import type { AmbientProfile } from "./audio/sound";
import type { Ability } from "./game/levels";
import "./App.css";

// Loaded only when needed: most visits never open every trial, and Low never needs the effects.
const MazeScene = lazy(() => import("./scene/MazeScene"));
const ArchiveScene = lazy(() => import("./scene/ArchiveScene"));
const SortScene = lazy(() => import("./scene/SortScene"));
const Effects = lazy(() => import("./scene/Effects"));

const CAMERA_BY_SCREEN: Record<string, { position: [number, number, number]; fov: number }> = {
  title: { position: [0, 9, 11], fov: 45 },
  playing: { position: [0, 9, 11], fov: 45 },
  maze: { position: [0, 24, 20], fov: 50 },
  archive: { position: [0, 12, 16], fov: 48 },
  sort: { position: [0, 9, 14], fov: 48 },
};

const ABILITY_TO_PROFILE: Record<Ability, AmbientProfile> = {
  none: "entrance",
  bfsTorch: "bfs",
  dfsGrapple: "dfs",
  cycleWard: "cycle",
  unionFindKey: "unionfind",
};

function resolveAmbientProfile(screen: string, ability: Ability): AmbientProfile {
  if (screen === "playing") return ABILITY_TO_PROFILE[ability];
  if (screen === "maze" || screen === "archive" || screen === "sort") return screen;
  return "title";
}

function App() {
  const screen = useGameStore((s) => s.screen);
  const level = useGameStore((s) => s.level);
  const triggerAbility = useGameStore((s) => s.triggerAbility);
  const dejaVuAt = useGameStore((s) => s.dejaVuAt);
  const setting = useQualityStore((s) => s.setting);
  const setAutoLow = useQualityStore((s) => s.setAutoLow);
  const low = useLowQuality();
  const still = useReducedMotion();
  const [dejaVuFlash, setDejaVuFlash] = useState(false);

  useEffect(() => {
    if (screen !== "playing") return;
    function onKeyDown(e: KeyboardEvent) {
      if ((e.key === "e" || e.key === "E") && level.ability !== "none" && level.ability !== "dfsGrapple" && level.ability !== "cycleWard") {
        triggerAbility();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [screen, level, triggerAbility]);

  useEffect(() => {
    if (dejaVuAt === null) return;
    setDejaVuFlash(true);
    const timer = setTimeout(() => setDejaVuFlash(false), 900);
    return () => clearTimeout(timer);
  }, [dejaVuAt]);

  useEffect(() => {
    setAmbientProfile(resolveAmbientProfile(screen, level.ability));
  }, [screen, level.ability]);

  return (
    <div className="app-root">
      <Canvas key={screen} camera={CAMERA_BY_SCREEN[screen]} dpr={low ? 1 : [1, 2]} flat aria-hidden="true">
        {setting === "auto" && (
          <PerformanceMonitor
            flipflops={2}
            onDecline={() => setAutoLow(true)}
            onIncline={() => setAutoLow(false)}
            onFallback={() => setAutoLow(true)}
          />
        )}
        {screen === "title" && <TitleBackdrop />}
        {screen === "playing" && <Scene />}
        <Suspense fallback={null}>
          {screen === "maze" && <MazeScene />}
          {screen === "archive" && <ArchiveScene />}
          {screen === "sort" && <SortScene />}
        </Suspense>
        <Suspense fallback={null}>{!low && <Effects aberration={dejaVuFlash && !still} />}</Suspense>
      </Canvas>

      {screen === "playing" && !still && <div className={"deja-vu-overlay" + (dejaVuFlash ? " deja-vu-active" : "")} />}

      {screen === "title" && <TitleScreen />}

      {screen === "playing" && (
        <div className="ui-layer">
          <HUD />
          <div className="side-panels">
            <Minimap />
            <AlgorithmTrace />
            <FieldNotes />
          </div>
          <div className="panel controls-hint">
            Click a lit chamber to travel · <span className="ability-key">E</span> to use an ability
          </div>
        </div>
      )}

      {screen === "maze" && <MazeUI />}
      {screen === "archive" && <ArchiveUI />}
      {screen === "sort" && <SortUI />}

      <div className="panel system-bar">
        <QualityToggle />
        <AudioToggle />
      </div>
    </div>
  );
}

export default App;
