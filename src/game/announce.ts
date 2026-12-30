import type { GameState } from "./store";
import { chamberName, listExits } from "./exits";

function exitsText(s: GameState): string {
  const exits = listExits(s);
  if (exits.length === 0) return s.level.ability === "bfsTorch" ? "Nothing is lit yet. Press E to fire the Torch." : "No way out.";
  return `Ways out: ${exits.map((e, i) => `${i + 1}, ${e.name}`).join("; ")}.`;
}

/** One spoken line for a state change, or null when nothing worth saying happened. */
export function announce(before: GameState | null, now: GameState): string | null {
  const here = chamberName(now.graph, now.currentNodeId);
  if (!before || before.level !== now.level || (before.hopsTaken > 0 && now.hopsTaken === 0)) {
    return `${now.level.title}. ${now.level.briefing} You are in ${here}. ${exitsText(now)}`;
  }
  if (now.failed && !before.failed) {
    return now.failReason === "budget" ? "Out of moves. You can retry." : "Stranded: no charges and no way forward. You can retry.";
  }
  if (now.won && !before.won) {
    return now.wonFinale ? "The two networks are one. The campaign is complete." : `You reached ${here} in ${now.hopsTaken} hops. The fewest possible is ${now.optimalHops}.`;
  }
  if (now.bridgeActive && !before.bridgeActive) return `The Key joined the two networks. ${exitsText(now)}`;
  if (now.hopsTaken !== before.hopsTaken) {
    const loop = now.dejaVuAt !== before.dejaVuAt ? "Déjà vu: you closed a loop. " : "";
    const sentBack = loop && now.loopRepeats === 0 ? "You lost the thread and are back at the entrance. " : "";
    return `${loop}${sentBack}You are in ${here}. ${exitsText(now)}`;
  }
  if (now.revealedNodeIds.size > before.revealedNodeIds.size) return `The Torch lights every neighbour. ${exitsText(now)}`;
  return null;
}
