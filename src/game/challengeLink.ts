import { BREAKER_LEVELS, MAX_EDGES, graphProblem } from "../graph/breaker";
import type { BreakerLevel } from "../graph/breaker";
import type { WeightedEdge } from "../graph/weighted";

/*
 * A challenge travels in the URL hash and reads like this:
 *
 *   #breaker=v1.3.AB2_AC5_CD-2
 *
 * version, level, then one item per corridor: from, to, cost. A link is
 * untrusted input, so the whole hash must match a fixed grammar before any
 * of it is used, and the graph must then pass the same check as an edit.
 */
const PREFIX = "#breaker=";
const VERSION = "v1";
const MAX_LENGTH = PREFIX.length + 5 + MAX_EDGES * 6;
const CORRIDOR = /^([A-H])([A-H])(0|-?[1-9]\d?)$/;

export type DecodedLink =
  | { kind: "none" }
  | { kind: "ok"; level: BreakerLevel; edges: WeightedEdge[] }
  | { kind: "bad"; message: string };

export function isChallengeHash(hash: string): boolean {
  return hash.startsWith(PREFIX);
}

export function encodeChallenge(level: BreakerLevel, edges: WeightedEdge[]): string {
  return `${PREFIX}${VERSION}.${level.id}.${edges.map((e) => `${e.a}${e.b}${e.weight}`).join("_")}`;
}

export function decodeChallenge(hash: string): DecodedLink {
  if (!isChallengeHash(hash)) return { kind: "none" };
  const bad = (why: string): DecodedLink => ({ kind: "bad", message: `That challenge link could not be opened: ${why} Here is the first level instead.` });
  if (hash.length > MAX_LENGTH) return bad("it is too long.");

  const parts = hash.slice(PREFIX.length).split(".");
  if (parts.length !== 3) return bad("it is damaged or incomplete.");
  const [version, levelId, body] = parts;
  if (version !== VERSION) return bad("it was made for a different version of the game.");
  const level = BREAKER_LEVELS.find((l) => String(l.id) === levelId);
  if (!level) return bad("it names a level that does not exist.");

  const edges: WeightedEdge[] = [];
  for (const item of body === "" ? [] : body.split("_")) {
    const match = CORRIDOR.exec(item);
    if (!match) return bad("it is damaged or incomplete.");
    edges.push({ a: match[1], b: match[2], weight: Number(match[3]) });
  }
  if (graphProblem(level, edges)) return bad("its network breaks the rules of that level.");
  return { kind: "ok", level, edges };
}
