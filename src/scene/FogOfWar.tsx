import { Sparkles } from "@react-three/drei";
import { useGameStore } from "../game/store";
import { useLowQuality, useReducedMotion } from "../game/qualityStore";
import type { Graph } from "../graph/types";

interface FogOfWarProps {
  graph: Graph;
  excludeIds?: Set<string>;
}

/** Drifting dust motes over every chamber the player hasn't revealed yet. */
export function FogOfWar({ graph, excludeIds }: FogOfWarProps) {
  const revealedNodeIds = useGameStore((s) => s.revealedNodeIds);

  const low = useLowQuality();
  const still = useReducedMotion();

  const hiddenNodes = graph
    .nodeIds()
    .filter((id) => !revealedNodeIds.has(id) && !excludeIds?.has(id));
  if (hiddenNodes.length === 0) return null;

  return (
    <>
      {hiddenNodes.map((id) => {
        const node = graph.nodes.get(id)!;
        return (
          <Sparkles
            key={id}
            position={node.position}
            count={low ? 12 : 40}
            scale={4.6}
            size={2.5}
            speed={still ? 0 : 0.25}
            opacity={0.35}
            color="#5a6b78"
          />
        );
      })}
    </>
  );
}
