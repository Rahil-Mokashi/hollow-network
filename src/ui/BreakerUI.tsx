import { useState } from "react";
import { Shell, Panel } from "./Shell";
import { useBreakerStore } from "../game/breakerStore";
import { useGameStore } from "../game/store";
import { encodeChallenge } from "../game/challengeLink";
import { BREAKER_LEVELS, corridorKey } from "../graph/breaker";
import type { BreakerLevel, Verdict } from "../graph/breaker";

function costText(level: BreakerLevel, cost: number): string {
  if (cost === Infinity) return "no route";
  return level.weighted ? `cost ${cost}` : `${cost} hop${cost === 1 ? "" : "s"}`;
}

function Answer({ kind, name, path, cost, level }: { kind: "flawed" | "trusted"; name: string; path: string[] | null; cost: number; level: BreakerLevel }) {
  return (
    <div className={`answer answer-${kind}`}>
      <div className="answer-name">{name}</div>
      <div className="answer-path">{path ? path.join(" → ") : "Never arrives"}</div>
      <div className="answer-cost">{costText(level, cost)}</div>
    </div>
  );
}

function verdictText(level: BreakerLevel, verdict: Verdict, arrivedBroken: boolean): string {
  if (verdict.status === "unreachable") return `No route joins ${level.start} to ${level.goal}, so there is nothing to compare. Both must be joined.`;
  if (verdict.status === "holds") return `The claim holds here: both answers are ${costText(level, verdict.trustedCost)}.`;
  return arrivedBroken ? "This network already breaks the claim. Follow the steps to see how." : "You broke it. The two answers differ.";
}

function CorridorEditor() {
  const level = useBreakerStore((s) => s.level);
  const edges = useBreakerStore((s) => s.edges);
  const startEdges = useBreakerStore((s) => s.startEdges);
  const setCorridor = useBreakerStore((s) => s.setCorridor);
  const removeCorridor = useBreakerStore((s) => s.removeCorridor);
  const ids = level.nodes.map((n) => n.id);
  const [from, setFrom] = useState(ids[0]);
  const [to, setTo] = useState(ids[1]);
  const [cost, setCost] = useState(1);
  const arrow = level.directed ? "→" : "–";
  const original = new Map(startEdges.map((e) => [corridorKey(level, e.a, e.b), e.weight]));
  const range = Array.from({ length: level.maxWeight - level.minWeight + 1 }, (_, i) => level.minWeight + i);
  const chamberOptions = ids.map((id) => <option key={id}>{id}</option>);
  const costOptions = range.map((w) => <option key={w}>{w}</option>);

  return (
    <Panel title="Corridors" className="corridor-editor">
      <form
        className="corridor-add"
        onSubmit={(e) => {
          e.preventDefault();
          setCorridor(from, to, level.weighted ? cost : 1);
        }}
      >
        <select aria-label="New corridor from" value={from} onChange={(e) => setFrom(e.target.value)}>{chamberOptions}</select>
        <span aria-hidden="true">{arrow}</span>
        <select aria-label="New corridor to" value={to} onChange={(e) => setTo(e.target.value)}>{chamberOptions}</select>
        {level.weighted && (
          <select aria-label="New corridor cost" value={cost} onChange={(e) => setCost(Number(e.target.value))}>{costOptions}</select>
        )}
        <button type="submit">Add</button>
      </form>
      <ul className="corridor-list">
        {edges.map((e) => {
          const key = corridorKey(level, e.a, e.b);
          const name = `${e.a} ${arrow} ${e.b}`;
          return (
            <li key={key} className={original.get(key) !== e.weight ? "corridor-changed" : ""}>
              <span>{name}</span>
              {level.weighted && (
                <select aria-label={`Cost of ${name}`} value={e.weight} onChange={(ev) => setCorridor(e.a, e.b, Number(ev.target.value))}>{costOptions}</select>
              )}
              <button aria-label={`Remove ${name}`} onClick={() => removeCorridor(e.a, e.b)}>Remove</button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

export function BreakerUI() {
  const { level, edges, edits, verdict, message, arrivedBroken, solved, selectedId } = useBreakerStore();
  const loadLevel = useBreakerStore((s) => s.loadLevel);
  const reset = useBreakerStore((s) => s.reset);
  const returnToTitle = useGameStore((s) => s.returnToTitle);
  const [hintFor, setHintFor] = useState<number | null>(null);
  const [link, setLink] = useState<{ url: string; copied: boolean } | null>(null);
  const broken = verdict.status === "broken";
  const next = BREAKER_LEVELS.find((l) => l.id === level.id + 1);

  async function copyLink() {
    const url = window.location.origin + window.location.pathname + encodeChallenge(level, edges);
    try {
      await navigator.clipboard.writeText(url);
      setLink({ url, copied: true });
    } catch {
      setLink({ url, copied: false });
    }
  }

  return (
    <Shell
      left={
        <>
          <Panel title="The Breaker" className="stage-panel" tuckAway={false}>
            <div className="breaker-tabs" role="group" aria-label="Level">
              {BREAKER_LEVELS.map((l) => (
                <button key={l.id} aria-pressed={l.id === level.id} aria-label={`Level ${l.id}: ${l.title}${solved.includes(l.id) ? ", solved" : ""}`} onClick={() => { loadLevel(l); setLink(null); }}>
                  {l.id}{solved.includes(l.id) ? " ✓" : ""}
                </button>
              ))}
            </div>
            <p className="claim">“{level.claim}”</p>
            <p className="briefing">Prove it wrong. {level.rule}</p>
            <p className="hop-counter">
              <span className="hop-value">{edits}</span> of {level.budget} change{level.budget === 1 ? "" : "s"} used
            </p>
            {hintFor === level.id ? (
              <p className="breaker-hint">{level.hint}</p>
            ) : (
              <button className="skip-btn" onClick={() => setHintFor(level.id)}>Show a hint</button>
            )}
          </Panel>
          <CorridorEditor key={level.id} />
        </>
      }
      right={
        <>
          <Panel title="Verdict" className={"verdict" + (broken ? " verdict-broken" : "")} tuckAway={false}>
            <div role="status">
              {message && <p className="breaker-message">{message}</p>}
              <p className="verdict-text">{verdictText(level, verdict, arrivedBroken)}</p>
            </div>
            <Answer kind="flawed" name={level.flawedName} path={verdict.flawedPath} cost={verdict.flawedCost} level={level} />
            <Answer kind="trusted" name={`${level.trustedName} (trusted)`} path={verdict.trustedPath} cost={verdict.trustedCost} level={level} />
            {verdict.firstError && <p className="first-error">{verdict.firstError}</p>}
            {broken && <p className="briefing">{level.lesson}</p>}
          </Panel>
          <Panel title={`${level.flawedName}, step by step`} className="algo-trace">
            <ol className="run-steps">
              {verdict.trace.map((line, i) => (
                <li key={i} className={line.wrong ? "run-step-wrong" : ""}>
                  {line.text}
                  {line.wrong && <strong> ✗ first wrong step</strong>}
                </li>
              ))}
            </ol>
          </Panel>
        </>
      }
      bottom={
        <>
          {!broken && (
            <p className="pick-hint">
              {selectedId ? `${selectedId} chosen. Now choose the chamber to join it to or cut it from.` : "Click two chambers to join them, or to cut the corridor between them."}
            </p>
          )}
          <button className="continue-btn continue-btn-secondary" onClick={reset} disabled={edits === 0}>Reset</button>
          <button className="continue-btn continue-btn-secondary" onClick={copyLink}>{link?.copied ? "Link copied" : "Copy challenge link"}</button>
          {link && !link.copied && <input className="link-field" readOnly value={link.url} aria-label="Challenge link" onFocus={(e) => e.target.select()} />}
          {broken && next && <button className="continue-btn" onClick={() => { loadLevel(next); setLink(null); }}>Next claim →</button>}
          <button className="continue-btn continue-btn-secondary" onClick={returnToTitle}>Return to Title</button>
        </>
      }
    />
  );
}
