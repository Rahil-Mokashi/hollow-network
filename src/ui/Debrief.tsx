import { useEffect, useMemo, useState } from "react";
import { useGameStore } from "../game/store";
import { chamberName } from "../game/exits";
import type { LevelDef } from "../game/levels";
import type { Graph } from "../graph/types";
import { bfsShortestPath } from "../graph/bfs";
import { compareWalk, traceBfs, traceCycle, traceDfs, traceUnion } from "../graph/trace";
import type { AlgorithmTrace } from "../graph/trace";
import { mapProjection, MAP_HEIGHT, MAP_WIDTH } from "./mapProjection";

const STEP_MS = 900;

function traceFor(level: LevelDef, name: (id: string) => string): AlgorithmTrace {
  const { graph, startId } = level;
  const goal = level.goalId!;
  if (level.ability === "dfsGrapple") return traceDfs(graph, startId, goal, name);
  if (level.ability === "cycleWard") return traceCycle(graph, startId, name);
  if (level.ability === "unionFindKey") return traceUnion(graph, level.bridge!, name);
  return traceBfs(graph, startId, goal, name);
}

function RouteMap({ graph, walk, route, trace, index }: { graph: Graph; walk: string[]; route: string[]; trace: AlgorithmTrace; index: number }) {
  const at = mapProjection(graph);
  const step = trace.steps[index];
  // Each route sits a little to one side of the corridor, so both stay visible where they agree.
  const lines = (path: string[], side: number, className: string) =>
    path.slice(1).map((to, i) => {
      const from = path[i];
      if (!graph.hasEdge(from, to)) return null; // the Ward sent the player back to the entrance
      const [a, b] = [at(from), at(to)];
      const [p, q] = from < to ? [a, b] : [b, a];
      const length = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const dx = (-(q.y - p.y) / length) * side;
      const dy = ((q.x - p.x) / length) * side;
      return <line key={i} className={className} x1={a.x + dx} y1={a.y + dy} x2={b.x + dx} y2={b.y + dy} />;
    });

  return (
    <svg className="route-map" viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`} role="img" aria-label="Your route and the shortest route on the map">
      {graph.edges.map((e) => (
        <line key={e.a + e.b} className="route-corridor" x1={at(e.a).x} y1={at(e.a).y} x2={at(e.b).x} y2={at(e.b).y} />
      ))}
      {lines(route, 2.2, "route-best")}
      {lines(walk, -2.2, "route-yours")}
      {step.edge && <line className="route-looking" x1={at(step.edge[0]).x} y1={at(step.edge[0]).y} x2={at(step.edge[1]).x} y2={at(step.edge[1]).y} />}
      {graph.nodeIds().map((id) => {
        const p = at(id);
        const marked = step.marked.includes(id);
        return (
          <g key={id}>
            <circle cx={p.x} cy={p.y} r={4.2} className={marked ? "route-marked" : "route-unmarked"} />
            {step.current === id && <rect x={p.x - 7} y={p.y - 7} width={14} height={14} className="route-current" />}
          </g>
        );
      })}
    </svg>
  );
}

function hops(n: number): string {
  return `${n} hop${n === 1 ? "" : "s"}`;
}

/** After a stage: where the player's walk stopped being optimal, and the stage's algorithm one step at a time. */
export function Debrief() {
  const level = useGameStore((s) => s.level);
  const graph = useGameStore((s) => s.graph);
  const walk = useGameStore((s) => s.walk);
  const hopsTaken = useGameStore((s) => s.hopsTaken);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  const { trace, route, split } = useMemo(() => {
    const name = (id: string) => chamberName(level.graph, id);
    return {
      trace: traceFor(level, name),
      route: bfsShortestPath(graph, level.startId, level.goalId!)!,
      split: compareWalk(graph, walk, level.goalId!),
    };
  }, [level, graph, walk]);
  const last = trace.steps.length - 1;

  useEffect(() => {
    if (!playing) return;
    if (index >= last) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => setIndex(index + 1), STEP_MS);
    return () => clearTimeout(timer);
  }, [playing, index, last]);

  const go = (to: number) => {
    setPlaying(false);
    setIndex(Math.min(Math.max(to, 0), last));
  };

  const name = (id: string) => chamberName(graph, id);
  const summary =
    split.splitAt === null
      ? `Your route was a shortest one: ${hops(hopsTaken)}.`
      : `You left the shortest route at hop ${split.splitAt}, going from ${name(walk[split.splitAt - 1])} to ${name(walk[split.splitAt])}. It cost ${hops(hopsTaken - split.shortest)} more in the end.`;

  return (
    <div className="debrief">
      <p className="debrief-summary">{summary}</p>
      <div className="debrief-grid">
        <div>
          <RouteMap graph={graph} walk={walk} route={route} trace={trace} index={index} />
          <p className="route-key">
            <span className="key-yours">Your route</span>
            <span className="key-best">Shortest route</span>
            <span className="key-current">Algorithm is here</span>
          </p>
        </div>
        <div>
          <h3>{trace.title}</h3>
          <ol className="pseudocode">
            {trace.code.map((line, i) => (
              <li key={i} aria-current={trace.steps[index].line === i ? "step" : undefined}>{line}</li>
            ))}
          </ol>
        </div>
      </div>
      <p className="debrief-note" aria-live={playing ? "off" : "polite"}>
        Step {index + 1} of {trace.steps.length}. {trace.steps[index].note}
      </p>
      <div className="debrief-controls">
        <button onClick={() => go(index - 1)} disabled={index === 0}>Back</button>
        <button
          onClick={() => {
            if (index >= last) setIndex(0);
            setPlaying(!playing);
          }}
        >
          {playing ? "Pause" : "Play"}
        </button>
        <button onClick={() => go(index + 1)} disabled={index >= last}>Forward</button>
        <input type="range" min={0} max={last} value={index} onChange={(e) => go(Number(e.target.value))} aria-label="Step" />
      </div>
    </div>
  );
}
