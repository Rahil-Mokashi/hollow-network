import { AudioToggle } from "./AudioToggle";
import { QualityToggle } from "./QualityToggle";
import { useGameStore, TOTAL_OPTIMAL_HOPS } from "../game/store";
import { loadBestRun, formatTime } from "../game/score";

export function TitleScreen() {
  const startRun = useGameStore((s) => s.startRun);
  const enterBreaker = useGameStore((s) => s.enterBreaker);
  const best = loadBestRun(TOTAL_OPTIMAL_HOPS);

  return (
    <div className="title-screen">
      <div className="title-scrim" />
      <div className="title-content">
        <div className="title-eyebrow">A 3D game built entirely out of graph algorithms</div>
        <h1 className="title-heading">THE HOLLOW NETWORK</h1>
        <p className="title-tagline">
          Every chamber is a node. Every corridor is an edge. Every ability you earn is a real,
          tested algorithm running underneath you — not a visual approximation of one.
        </p>
        <div className="title-algos">
          <span>Breadth-first search</span>
          <span>Depth-first search</span>
          <span>Cycle detection</span>
          <span>Union-find</span>
        </div>
        <div className="title-actions">
          <button className="title-start-btn" onClick={startRun}>
            Enter the Network
          </button>
          <button className="title-breaker-btn" onClick={enterBreaker}>
            The Breaker
            <small>Beat an algorithm by building its counterexample</small>
          </button>
        </div>
        {best && (
          <div className="title-best">
            Best run: <strong>{best.grade}</strong> rank · {best.hops} hops · {formatTime(best.timeMs)}
          </div>
        )}
      </div>
      <div className="panel system-bar">
        <QualityToggle />
        <AudioToggle />
      </div>
    </div>
  );
}
