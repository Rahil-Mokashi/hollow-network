import { useMemo } from "react";
import { Atmosphere } from "./Atmosphere";
import { NetworkField } from "./NetworkField";
import { FogOfWar } from "./FogOfWar";
import { CameraRig } from "./CameraRig";
import { ATMOSPHERE } from "./palette";
import { useGameStore } from "../game/store";

export function Scene() {
  const level = useGameStore((s) => s.level);
  const graph = useGameStore((s) => s.graph);
  const island = useMemo(() => new Set(level.clusterBIds ?? []), [level]);

  return (
    <>
      <Atmosphere {...ATMOSPHERE[level.ability]} fog={[17, 46]} />
      <CameraRig />
      <NetworkField key={level.id} level={level} />
      <FogOfWar graph={graph} excludeIds={island} />
    </>
  );
}
