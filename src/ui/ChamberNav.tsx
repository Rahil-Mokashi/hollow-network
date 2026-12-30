import { useEffect } from "react";
import { useShallow } from "zustand/react/shallow";
import { useGameStore } from "../game/store";
import { listExits } from "../game/exits";
import { isForControl } from "./keys";
import { Panel } from "./Shell";

/** The same moves as clicking a chamber, as real buttons with number keys. */
export function ChamberNav() {
  const view = useGameStore(
    useShallow((s) => ({
      graph: s.graph,
      currentNodeId: s.currentNodeId,
      revealedNodeIds: s.revealedNodeIds,
      canTravelTo: s.canTravelTo,
      travelling: s.travelAnim !== null,
      dfsPath: s.dfsPath,
      rewindCharges: s.rewindCharges,
    }))
  );
  const level = useGameStore((s) => s.level);
  const beginTravel = useGameStore((s) => s.beginTravel);
  const exits = listExits(view);

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (isForControl(e) || e.repeat || !/^[1-9]$/.test(e.key)) return;
      const s = useGameStore.getState();
      const exit = listExits(s)[Number(e.key) - 1];
      if (exit) s.beginTravel(exit.id);
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  return (
    <Panel title="Ways out" className="chamber-nav" tuckAway={false}>
      {view.travelling && <p className="nav-empty">Travelling…</p>}
      {!view.travelling && exits.length === 0 && (
        <p className="nav-empty">{level.ability === "bfsTorch" ? "Nothing is lit yet. Fire the Torch." : "No way out from here."}</p>
      )}
      <ol>
        {exits.map((exit, i) => (
          <li key={exit.id}>
            <button className={exit.visited ? "" : "nav-unlit"} onClick={() => beginTravel(exit.id)} aria-keyshortcuts={String(i + 1)}>
              <kbd>{i + 1}</kbd>
              <span>
                {exit.name}
                {level.ability === "dfsGrapple" && exit.visited ? " (costs 1 charge)" : ""}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
