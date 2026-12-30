import { useEffect, useState } from "react";
import { Shell, Panel } from "./Shell";
import { ChamberNav } from "./ChamberNav";
import { LiveRegion } from "./LiveRegion";
import { Minimap } from "./Minimap";
import { AlgorithmTrace } from "./AlgorithmTrace";
import { FieldNotes } from "./FieldNotes";
import { Debrief } from "./Debrief";
import { useGameStore, ACTS, nextActAfter, TOTAL_OPTIMAL_HOPS } from "../game/store";
import { saveBestRun, computeGrade, formatTime, type BestRun } from "../game/score";

const ABILITY_LABEL: Record<string, string> = {
  bfsTorch: "BFS Torch",
  unionFindKey: "Union-Find Key",
};

function FinaleSummary() {
  const runHops = useGameStore((s) => s.runHops);
  const runStartAt = useGameStore((s) => s.runStartAt);
  const runRewinds = useGameStore((s) => s.runRewinds);
  const runDejaVu = useGameStore((s) => s.runDejaVu);
  const returnToTitle = useGameStore((s) => s.returnToTitle);
  const enterMaze = useGameStore((s) => s.enterMaze);
  const enterArchive = useGameStore((s) => s.enterArchive);
  const enterSort = useGameStore((s) => s.enterSort);
  const enterBreaker = useGameStore((s) => s.enterBreaker);

  const runPractice = useGameStore((s) => s.runPractice);
  // Skipping Act V ends the campaign without a walk to look back on.
  const walkedToGoal = useGameStore((s) => s.walk[s.walk.length - 1] === s.level.goalId);
  const [timeMs] = useState(() => (runStartAt ? Date.now() - runStartAt : 0));
  const [saved, setSaved] = useState<{ best: BestRun; isNewBest: boolean } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (runPractice) return;
    const outcome = saveBestRun({ hops: runHops, optimalHops: TOTAL_OPTIMAL_HOPS, timeMs, rewinds: runRewinds, dejaVu: runDejaVu });
    // StrictMode runs this twice in development; the first answer is the true one.
    setSaved((prev) => prev ?? outcome);
    // Intentionally runs once, at the moment the finale mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const grade = computeGrade(runHops, TOTAL_OPTIMAL_HOPS);

  function copyResults() {
    const rank = runPractice ? "Practice run" : `Rank ${grade}`;
    const text = `The Hollow Network — ${rank} · ${runHops}/${TOTAL_OPTIMAL_HOPS} hops · ${formatTime(timeMs)} · ${runRewinds} rewinds · ${runDejaVu} déjà vu`;
    navigator.clipboard?.writeText(text).then(
      () => setCopied(true),
      () => {}
    );
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="panel finale-banner" role="dialog" aria-label="Campaign complete">
      <div className="finale-title">The Hollow Network — Complete</div>
      <div className="finale-body">
        Two networks, once separate, now one. Every chamber you crossed was a real
        algorithm running underneath you.
      </div>

      <div className="finale-grade">
        {runPractice ? (
          <span className="practice-badge">Practice run — no grade</span>
        ) : (
          <span className="grade-letter">{grade}</span>
        )}
        {saved?.isNewBest && <span className="new-best-badge">New Best</span>}
      </div>
      {runPractice && (
        <p className="finale-note">This run did not play every stage from the start, so it is not graded and your best run is unchanged.</p>
      )}
      {saved && !saved.isNewBest && (
        <p className="finale-note">
          Your best run: rank {saved.best.grade}, {saved.best.hops} hops in {formatTime(saved.best.timeMs)}
        </p>
      )}

      <div className="finale-stats">
        <div>
          <span className="stat-value">
            {runHops}/{TOTAL_OPTIMAL_HOPS}
          </span>
          <span className="stat-label">hops / optimal</span>
        </div>
        <div>
          <span className="stat-value">{formatTime(timeMs)}</span>
          <span className="stat-label">time</span>
        </div>
        <div>
          <span className="stat-value">{runRewinds}</span>
          <span className="stat-label">rewinds</span>
        </div>
        <div>
          <span className="stat-value">{runDejaVu}</span>
          <span className="stat-label">déjà vu</span>
        </div>
      </div>

      {walkedToGoal && <DebriefToggle />}

      <ul className="finale-list">
        <li>Breadth-first search — the Torch</li>
        <li>Depth-first search — the Grapple</li>
        <li>Cycle detection — the Ward</li>
        <li>Union-find — the Key</li>
      </ul>

      <div className="finale-actions">
        <button className="continue-btn" onClick={copyResults} autoFocus>
          {copied ? "Copied" : "Copy Results"}
        </button>
        <button className="continue-btn continue-btn-secondary" onClick={returnToTitle}>
          Play again
        </button>
      </div>

      <div className="bonus-trial-row">
        <button className="maze-trial-btn breaker-trial-btn" onClick={enterBreaker}>
          The Breaker: beat the algorithms →
        </button>
        <button className="maze-trial-btn" onClick={enterMaze}>
          Bonus Trial: The Maze (A*) →
        </button>
        <button className="maze-trial-btn archive-trial-btn" onClick={enterArchive}>
          Bonus Trial: The Archive (BST) →
        </button>
        <button className="maze-trial-btn sort-trial-btn" onClick={enterSort}>
          Bonus Trial: SortCraft →
        </button>
      </div>
    </div>
  );
}

export function HUD() {
  const level = useGameStore((s) => s.level);
  const hopsTaken = useGameStore((s) => s.hopsTaken);
  const optimalHops = useGameStore((s) => s.optimalHops);
  const won = useGameStore((s) => s.won);
  const wonFinale = useGameStore((s) => s.wonFinale);
  const triggerAbility = useGameStore((s) => s.triggerAbility);
  const advanceToLevel = useGameStore((s) => s.advanceToLevel);
  const restartLevel = useGameStore((s) => s.restartLevel);
  const travelAnim = useGameStore((s) => s.travelAnim);
  const rewindCharges = useGameStore((s) => s.rewindCharges);
  const loopRepeats = useGameStore((s) => s.loopRepeats);
  const currentNodeId = useGameStore((s) => s.currentNodeId);
  const failed = useGameStore((s) => s.failed);
  const failReason = useGameStore((s) => s.failReason);
  const skipLevel = useGameStore((s) => s.skipLevel);
  const bridgeActive = useGameStore((s) => s.bridgeActive);
  const runPractice = useGameStore((s) => s.runPractice);

  const showAbilityButton = level.ability === "bfsTorch" || level.ability === "unionFindKey";
  const unionReady = level.ability === "unionFindKey" && level.bridge && currentNodeId === level.bridge.a && !bridgeActive;
  const next = nextActAfter(level.id);

  const stageIndex = ACTS.findIndex((a) => a.id === level.id);

  const left = (
    <>
      <Panel title={level.title} className="stage-panel" tuckAway={false}>
        <p className="briefing">{level.briefing}</p>
        {optimalHops !== null && (
          <p className="hop-counter">
            <span className="hop-value">{hopsTaken}</span> hops taken, {optimalHops} is the fewest possible
            {level.moveBudget && (
              <span className={"budget-remaining" + (level.moveBudget - hopsTaken <= 2 ? " budget-low" : "")}>
                {" "}· {Math.max(level.moveBudget - hopsTaken, 0)} left before failure
              </span>
            )}
          </p>
        )}
        {level.ability === "dfsGrapple" && <Lanterns label="Rewind charges" lit={rewindCharges} total={level.rewindCharges ?? 0} />}
        {level.ability === "cycleWard" && <Lanterns label="Loops lost" lit={loopRepeats} total={level.loopFailThreshold ?? 3} warn />}
        {runPractice && <p className="practice-note">Practice run: not graded, because it did not play every stage.</p>}
        <div className="stage-footer">
          <div className="act-pips" role="img" aria-label={`Stage ${stageIndex + 1} of ${ACTS.length}`}>
            {ACTS.map((act, i) => (
              <span key={act.id} className={"pip" + (i === stageIndex ? " pip-current" : i < stageIndex ? " pip-done" : "")} title={act.title} />
            ))}
          </div>
          {!won && !failed && (
            <button className="skip-btn" onClick={skipLevel}>
              Skip stage →
            </button>
          )}
        </div>
      </Panel>
      {!won && !failed && <ChamberNav />}
    </>
  );

  const right = (
    <>
      <Minimap />
      <AlgorithmTrace />
      <FieldNotes />
    </>
  );

  const bottom = showAbilityButton && !won && !failed && (
    <button className="ability-btn" onClick={triggerAbility} disabled={!!travelAnim || (level.ability === "unionFindKey" && !unionReady)}>
      <kbd>E</kbd> {ABILITY_LABEL[level.ability]}
      {level.ability === "unionFindKey" && !unionReady ? (bridgeActive ? " (used)" : " (reach the Pylon)") : ""}
    </button>
  );

  let center = null;
  if (wonFinale) center = <FinaleSummary />;
  else if (failed) {
    center = (
      <div className="panel fail-banner" role="dialog" aria-label="Stage failed">
        <div className="fail-title">{failReason === "budget" ? "Out of moves" : "Stranded"}</div>
        <div className="fail-body">
          {failReason === "budget"
            ? `You ran out of moves before reaching the goal. The shortest route is only ${optimalHops} hops.`
            : "No legal move remains. Every rewind charge is spent and this chamber is a dead end."}
        </div>
        <button className="continue-btn fail-retry-btn" onClick={restartLevel} autoFocus>
          Retry
        </button>
      </div>
    );
  } else if (won) {
    center = (
      <div className="panel win-banner" role="dialog" aria-label="Stage complete">
        <div className="win-title">Chamber reached</div>
        <div className="win-body">
          You reached the goal in {hopsTaken} hop{hopsTaken === 1 ? "" : "s"}. The fewest possible is {optimalHops}.
        </div>
        <button className="continue-btn" onClick={() => (next ? advanceToLevel(next) : restartLevel())} autoFocus>
          {next ? `Continue to ${next.title}` : "Replay"}
        </button>
        <DebriefToggle />
      </div>
    );
  }

  return (
    <>
      <LiveRegion />
      <Shell left={left} right={right} center={center} bottom={bottom} />
    </>
  );
}

function DebriefToggle() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className="debrief-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Hide the debrief" : "Debrief: your route against the algorithm"}
      </button>
      {open && <Debrief />}
    </>
  );
}

function Lanterns({ label, lit, total, warn = false }: { label: string; lit: number; total: number; warn?: boolean }) {
  return (
    <div className="lantern-strip" role="img" aria-label={`${label}: ${lit} of ${total}`}>
      <span>{label}</span>
      <div className="lanterns">
        {Array.from({ length: total }, (_, i) => (
          <span key={i} className={"lantern" + (warn ? " lantern-warn" : "") + (i < lit ? " lantern-lit" : "")} />
        ))}
      </div>
    </div>
  );
}
