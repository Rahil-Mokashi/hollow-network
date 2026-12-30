import { bfsShortestPath } from "./bfs";
import { dijkstra } from "./dijkstra";
import { bellmanFord, bellmanFordPath, hasNegativeCycle } from "./bellmanFord";
import { astarGraph, firstDfsPath, greedyWalk } from "./flawed";
import type { GreedyResult } from "./flawed";
import { Graph } from "./types";
import { pathCost } from "./weighted";
import type { WeightedEdge, WeightedGraph } from "./weighted";

export const MAX_NODES = 8;
export const MAX_EDGES = 16;

export type FlawedAlgorithm = "dfs" | "greedy" | "dijkstra" | "astar";

export interface BreakerNode {
  id: string;
  x: number;
  z: number;
}

export interface BreakerLevel {
  id: number;
  title: string;
  claim: string;
  flawed: FlawedAlgorithm;
  flawedName: string;
  trustedName: string;
  /** What the flawed algorithm does, in the terms the player needs to beat it. */
  rule: string;
  hint: string;
  /** Said once the claim is broken: the assumption that was missing. */
  lesson: string;
  directed: boolean;
  weighted: boolean;
  minWeight: number;
  maxWeight: number;
  nodes: BreakerNode[];
  start: string;
  goal: string;
  edges: WeightedEdge[];
  /** How many corridors may differ from the starting graph. */
  budget: number;
  solution: WeightedEdge[];
}

const edge = (text: string): WeightedEdge => ({ a: text[0], b: text[1], weight: Number(text.slice(2)) });
const edges = (text: string): WeightedEdge[] => text.split(" ").map(edge);

export const BREAKER_LEVELS: BreakerLevel[] = [
  {
    id: 1,
    title: "The First Way Through",
    claim: "The first path depth-first search finds is the shortest.",
    flawed: "dfs",
    flawedName: "Depth-first search",
    trustedName: "Breadth-first search",
    rule: "DFS tries neighbours in alphabetical order and goes as deep as it can before turning back. Every corridor counts as one hop.",
    hint: "From A, DFS always steps into B first. Give B a tempting way onward that comes before F in the alphabet.",
    lesson: "DFS returns the first path it completes, not the shortest. BFS explores in rings of equal distance, so the first time it touches the goal is the nearest.",
    directed: false,
    weighted: false,
    minWeight: 1,
    maxWeight: 1,
    nodes: [
      { id: "A", x: -8, z: 0 }, { id: "B", x: -1, z: -5 }, { id: "C", x: -4, z: 5 },
      { id: "D", x: 1, z: 6 }, { id: "E", x: 6, z: 5 }, { id: "F", x: 8, z: -1 },
    ],
    start: "A",
    goal: "F",
    edges: edges("AB1 BF1 AC1 CD1 DE1 EF1"),
    budget: 1,
    solution: edges("AB1 BF1 AC1 CD1 DE1 EF1 BC1"),
  },
  {
    id: 2,
    title: "Follow the Light",
    claim: "Always walking to the neighbour nearest the goal is optimal.",
    flawed: "greedy",
    flawedName: "Greedy walk",
    trustedName: "Dijkstra's algorithm",
    rule: "At every chamber the greedy walk steps to the unvisited neighbour that is nearest the goal on the map. It ignores corridor costs and never turns back.",
    hint: "Greedy judges a chamber by where it stands, not by what lies beyond it. Make the chamber nearest the goal a bad place to be.",
    lesson: "The nearest-looking step can lead to a dear corridor or a dead end. Dijkstra compares the full cost of the way so far before it commits.",
    directed: false,
    weighted: true,
    minWeight: 1,
    maxWeight: 20,
    nodes: [
      { id: "A", x: -9, z: 0 }, { id: "B", x: -3, z: -4 }, { id: "C", x: -4, z: 4 }, { id: "D", x: 3, z: -1 },
      { id: "E", x: 2, z: 6 }, { id: "F", x: 3, z: -6 }, { id: "G", x: 9, z: 0 },
    ],
    start: "A",
    goal: "G",
    edges: edges("AB4 AC5 BD5 BF4 CE6 DG5 EG8 FG7"),
    budget: 1,
    solution: edges("AB4 AC5 BD5 BF4 CE6 DG20 EG8 FG7"),
  },
  {
    id: 3,
    title: "The Refund",
    claim: "Dijkstra's algorithm works with a negative corridor.",
    flawed: "dijkstra",
    flawedName: "Dijkstra's algorithm",
    trustedName: "Bellman-Ford",
    rule: "Dijkstra settles the nearest chamber and never reconsiders it. Corridors here are one-way, and a negative cost pays you to walk it.",
    hint: "C→D already pays 2 and Dijkstra still gets it right. The refund has to reach a chamber that Dijkstra has already settled.",
    lesson: "Settling is safe only if going further can never make a route cheaper. One negative corridor removes that promise. Bellman-Ford keeps relaxing every corridor, so a late refund still counts.",
    directed: true,
    weighted: true,
    minWeight: -9,
    maxWeight: 20,
    nodes: [
      { id: "A", x: -9, z: 0 }, { id: "B", x: -1, z: -5 }, { id: "C", x: -4, z: 5 },
      { id: "D", x: 3, z: 4 }, { id: "E", x: 9, z: -1 },
    ],
    start: "A",
    goal: "E",
    edges: edges("AB2 AC5 BE4 CD-2 DE5"),
    budget: 1,
    solution: edges("AB2 AC5 BE4 CD-2 DE5 CB-4"),
  },
  {
    id: 4,
    title: "The Pessimist",
    claim: "A* is optimal with any heuristic.",
    flawed: "astar",
    flawedName: "A* search",
    trustedName: "Dijkstra's algorithm",
    rule: "A* expands the chamber with the lowest f = g + h: the cost so far plus a guess of what is left. The guess h is the straight-line distance on the map, rounded. You cannot change it.",
    hint: "A* stays right while h never exceeds the true remaining cost. Look for a chamber far from the goal and make the rest of its route very cheap.",
    lesson: "A* is optimal only if the heuristic never overestimates. Cheap corridors made h too high, so the better route looked too expensive to try.",
    directed: false,
    weighted: true,
    minWeight: 1,
    maxWeight: 20,
    nodes: [
      { id: "A", x: -6, z: -3 }, { id: "B", x: 0, z: -5 }, { id: "C", x: -9, z: 3 },
      { id: "D", x: -3, z: 7 }, { id: "E", x: 4, z: 5 }, { id: "F", x: 7, z: -3 },
    ],
    start: "A",
    goal: "F",
    edges: edges("AB7 BF8 AC7 CD8 DE8 EF9"),
    budget: 3,
    solution: edges("AB7 BF8 AC1 CD1 DE1 EF9"),
  },
];

/** Straight-line distance to the goal on the map, rounded: what greedy and A* steer by. */
export function mapEstimate(level: BreakerLevel, id: string): number {
  const at = level.nodes.find((n) => n.id === id)!;
  const goal = level.nodes.find((n) => n.id === level.goal)!;
  return Math.round(Math.hypot(at.x - goal.x, at.z - goal.z));
}

export function toWeighted(level: BreakerLevel, list: WeightedEdge[]): WeightedGraph {
  return { directed: level.directed, nodes: level.nodes.map((n) => n.id), edges: list };
}

/** One name per corridor. In a directed level A→B and B→A are different corridors. */
export function corridorKey(level: BreakerLevel, a: string, b: string): string {
  return level.directed || a < b ? a + b : b + a;
}

/** Corridors added, removed or repriced since the starting graph. Undoing a change costs nothing. */
export function countEdits(level: BreakerLevel, from: WeightedEdge[], to: WeightedEdge[]): number {
  const before = new Map(from.map((e) => [corridorKey(level, e.a, e.b), e.weight]));
  const after = new Map(to.map((e) => [corridorKey(level, e.a, e.b), e.weight]));
  let edits = 0;
  for (const key of new Set([...before.keys(), ...after.keys()])) if (before.get(key) !== after.get(key)) edits++;
  return edits;
}

/** Why a graph is not allowed on this level, in plain words, or null if it is fine. */
export function graphProblem(level: BreakerLevel, list: WeightedEdge[]): string | null {
  const ids = new Set(level.nodes.map((n) => n.id));
  if (list.length > MAX_EDGES) return `A network can have at most ${MAX_EDGES} corridors.`;
  const seen = new Set<string>();
  for (const { a, b, weight } of list) {
    if (!ids.has(a) || !ids.has(b)) return "That chamber does not exist on this level.";
    if (a === b) return "A corridor must join two different chambers.";
    if (!Number.isInteger(weight) || weight < level.minWeight || weight > level.maxWeight) {
      return `Costs on this level are whole numbers from ${level.minWeight} to ${level.maxWeight}.`;
    }
    const key = corridorKey(level, a, b);
    if (seen.has(key)) return "Those chambers are already joined.";
    seen.add(key);
  }
  if (hasNegativeCycle(toWeighted(level, list))) {
    return "That makes a loop with a total cost below zero. You could walk it forever and pay less each time, so no shortest path would exist.";
  }
  return null;
}

export interface TraceLine {
  text: string;
  /** True on the step where the flawed run went wrong. */
  wrong: boolean;
}

export interface Verdict {
  status: "holds" | "broken" | "unreachable";
  flawedPath: string[] | null;
  /** Where the flawed run actually walked, including a walk that got stuck. */
  flawedWalk: string[];
  flawedCost: number;
  trustedPath: string[] | null;
  trustedCost: number;
  trace: TraceLine[];
  /** Plain words for the first wrong step. Set exactly when status is "broken". */
  firstError: string | null;
}

function hopsOrCost(level: BreakerLevel, n: number): string {
  if (level.weighted) return `cost ${n}`;
  return `${n} hop${n === 1 ? "" : "s"}`;
}

/** Shortest route by the algorithm this level trusts. */
export function trustedRoute(level: BreakerLevel, graph: WeightedGraph, from = level.start) {
  if (level.flawed === "dijkstra") return bellmanFordPath(graph, from, level.goal);
  if (level.flawed !== "dfs") return dijkstra(graph, from, level.goal);
  const hops = new Graph();
  for (const id of graph.nodes) hops.addNode({ id, position: [0, 0, 0] });
  for (const e of graph.edges) hops.addEdge(e.a, e.b);
  const path = bfsShortestPath(hops, from, level.goal);
  return { path, cost: path ? path.length - 1 : Infinity };
}

/**
 * For a walk (DFS or greedy): the first step after which the best possible
 * finish is already worse than the true answer. Every earlier step was
 * still on some shortest route, so this one is where it went wrong.
 */
function firstCostlyStep(level: BreakerLevel, graph: WeightedGraph, walk: string[], best: number): number {
  for (let i = 1; i < walk.length; i++) {
    const total = pathCost(graph, walk.slice(0, i + 1)) + trustedRoute(level, graph, walk[i]).cost;
    if (total > best) return i;
  }
  return -1;
}

/** Runs the flawed and the trusted algorithm on the same graph and explains the first difference. */
export function judge(level: BreakerLevel, list: WeightedEdge[]): Verdict {
  const graph = toWeighted(level, list);
  const trusted = trustedRoute(level, graph);
  const measure = (n: number) => hopsOrCost(level, n);
  const h = (id: string) => mapEstimate(level, id);
  let flawedPath: string[] | null;
  let flawedWalk: string[];
  let flawedCost: number;
  let trace: TraceLine[];
  /** Index into `trace` and the explanation, worked out only when the answers differ. */
  let explain: () => { at: number; text: string };

  if (level.flawed === "dfs" || level.flawed === "greedy") {
    const greedy = level.flawed === "greedy";
    const run = greedy ? greedyWalk(graph, level.start, level.goal, h) : firstDfsPath(graph, level.start, level.goal);
    flawedPath = run.path;
    flawedCost = run.cost;
    flawedWalk = "walk" in run ? (run as GreedyResult).walk : (run.path ?? [level.start]);
    trace = flawedWalk.map((id, i) => ({
      text: i === 0 ? `Start at ${id}` : `${flawedWalk[i - 1]} → ${id}${greedy ? ` (${h(id)} from the goal on the map)` : ""}`,
      wrong: false,
    }));
    if (greedy && !flawedPath) trace.push({ text: `Stuck at ${flawedWalk[flawedWalk.length - 1]}: no unvisited neighbour`, wrong: false });
    explain = () => {
      const i = firstCostlyStep(level, graph, flawedWalk, trusted.cost);
      const [from, to] = [flawedWalk[i - 1], flawedWalk[i]];
      const spent = pathCost(graph, flawedWalk.slice(0, i + 1));
      const rest = trustedRoute(level, graph, to).cost;
      const why = greedy ? `${to} is the nearest unvisited neighbour to the goal on the map` : `${to} was the first neighbour that led anywhere`;
      return {
        at: i,
        text: `Step ${i + 1}: ${level.flawedName} went from ${from} to ${to} because ${why}. From there the best finish is ${measure(spent + rest)} in total, but ${measure(trusted.cost)} was possible.`,
      };
    };
  } else if (level.flawed === "dijkstra") {
    const run = dijkstra(graph, level.start, level.goal);
    flawedPath = run.path;
    flawedCost = run.cost;
    flawedWalk = run.path ?? [level.start];
    trace = run.steps.map((s) => ({ text: `Settle ${s.node} at ${s.distance}`, wrong: false }));
    explain = () => {
      const { distance } = bellmanFord(graph, level.start);
      const at = run.steps.findIndex((s) => s.distance > distance.get(s.node)!);
      const step = run.steps[at];
      const truth = bellmanFordPath(graph, level.start, step.node);
      return {
        at,
        text: `Step ${at + 1}: Dijkstra settled ${step.node} at ${step.distance} and never looked at it again. Its true distance is ${truth.cost}, by ${truth.path!.join(" → ")}.`,
      };
    };
  } else {
    const run = astarGraph(graph, level.start, level.goal, h);
    flawedPath = run.path;
    flawedCost = run.cost;
    flawedWalk = run.path ?? [level.start];
    trace = run.steps.map((s) => ({ text: `Expand ${s.node}: f = ${s.g} + ${s.h} = ${s.f}`, wrong: false }));
    explain = () => {
      // Reopening undoes every earlier mistake, so accepting the goal is the
      // step that cannot be taken back. A chamber on the best route was still
      // waiting then, held back by an estimate above its true remaining cost.
      const at = run.steps.length - 1;
      const id = trusted.path!.find((n) => run.waiting.get(n) === pathCost(graph, trusted.path!.slice(0, trusted.path!.indexOf(n) + 1)))!;
      const g = run.waiting.get(id)!;
      return {
        at,
        text: `Step ${at + 1}: A* accepted ${level.goal} at cost ${run.cost} while ${id} was still waiting at f = ${g} + ${h(id)} = ${g + h(id)}. The estimate said ${h(id)} was left from ${id}. In truth only ${trusted.cost - g} was.`,
      };
    };
  }

  const base = { flawedPath, flawedWalk, flawedCost, trustedPath: trusted.path, trustedCost: trusted.cost, trace };
  if (!trusted.path) return { ...base, status: "unreachable", firstError: null };
  if (flawedCost === trusted.cost) return { ...base, status: "holds", firstError: null };
  const { at, text } = explain();
  trace[at] = { ...trace[at], wrong: true };
  return { ...base, status: "broken", firstError: text };
}
