import { Panel } from "./Shell";
import { mapProjection, MAP_HEIGHT, MAP_WIDTH } from "./mapProjection";
import { useGameStore } from "../game/store";

export function Minimap() {
  const graph = useGameStore((s) => s.graph);
  const currentNodeId = useGameStore((s) => s.currentNodeId);
  const revealedNodeIds = useGameStore((s) => s.revealedNodeIds);
  const canTravelTo = useGameStore((s) => s.canTravelTo);

  const at = mapProjection(graph);

  return (
    <Panel title="Network map" className="minimap">
      <svg width="100%" viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} role="img" aria-label="Map of the network">
        {graph.edges.map((edge) => {
          const revealed = revealedNodeIds.has(edge.a) && revealedNodeIds.has(edge.b);
          const pa = at(edge.a);
          const pb = at(edge.b);
          return (
            <line
              key={`${edge.a}-${edge.b}`}
              x1={pa.x}
              y1={pa.y}
              x2={pb.x}
              y2={pb.y}
              stroke={revealed ? "#5fd6c4" : "#2a3a3c"}
              strokeWidth={revealed ? 1.6 : 1}
            />
          );
        })}
        {graph.nodeIds().map((id) => {
          const p = at(id);
          const isCurrent = id === currentNodeId;
          const isRevealed = revealedNodeIds.has(id);
          const isAvailable = !isCurrent && canTravelTo(id);
          const fill = isCurrent ? "#ffb066" : isRevealed ? "#c8894a" : "#2e6f9e";

          if (isCurrent) {
            // Shape cue, not just color: the current chamber is a diamond,
            // not a dot, so "where am I" doesn't depend on color vision.
            const s = 6.5;
            return (
              <polygon
                key={id}
                points={`${p.x},${p.y - s} ${p.x + s},${p.y} ${p.x},${p.y + s} ${p.x - s},${p.y}`}
                fill={fill}
                stroke="#fff3e6"
                strokeWidth={1.5}
              />
            );
          }

          return (
            <g key={id}>
              {isAvailable && (
                <circle cx={p.x} cy={p.y} r={7} fill="none" stroke="#f0ede4" strokeWidth={1} strokeDasharray="2,2" opacity={0.7} />
              )}
              <circle cx={p.x} cy={p.y} r={4} fill={fill} />
            </g>
          );
        })}
      </svg>
    </Panel>
  );
}
