# The Hollow Network

[![CI](https://github.com/Rahil-Mokashi/hollow-network/actions/workflows/ci.yml/badge.svg)](https://github.com/Rahil-Mokashi/hollow-network/actions/workflows/ci.yml) [![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

A complete 3D web game where the level *is* a graph data structure, played
across an eight-stage campaign, three bonus trials (A* pathfinding, binary
search trees, sorting), and **The Breaker**, a mode you win by building a
network that makes a well-known algorithm give the wrong answer. Chambers are nodes,
corridors are edges, and every ability you earn — the BFS Torch, the DFS
Grapple, the Cycle Ward, the Union-Find Key, A* itself, BST insert/search,
and two sorting algorithms — is a real, correctly-implemented algorithm,
not a visual approximation of one.

Built with React Three Fiber (Three.js), TypeScript, and Zustand, with the
graph and pathfinding algorithms written as pure, framework-free,
unit-tested code completely independent of the renderer. Sound is fully
procedural (Web Audio oscillators) — no audio files, nothing to license.

## Screenshots

| | |
|---|---|
| ![Title screen](public/screenshots/title.png) | ![Act I — The Entrance](public/screenshots/act1-entrance.png) |
| Title screen: every act's network at once, each with its own silhouette | Act I: a solid ring marks where you are, dashed rings where you can go |
| ![Act II — The Flood Vault](public/screenshots/act2-flood-vault.png) | ![Act IV — The Loop](public/screenshots/act4-the-loop.png) |
| Act II: the BFS Torch has just lit every neighbour | Act IV: ring-shaped chambers for the act about cycles |
| ![Bonus Trial — The Maze](public/screenshots/bonus-maze.png) | ![The Breaker](public/screenshots/breaker.png) |
| The Maze: expanded cells are full size, the final path is raised | The Breaker: one refund, and Dijkstra settles B too early |

## Run it locally

```bash
npm install
npm run dev
```

Open the printed local URL (Vite defaults to `http://localhost:5173`). A
title screen orbits all five networks before you start — click **Enter the
Network** to begin.

## Run the tests

```bash
npm test                          # unit tests, no browser needed
npx playwright install chromium   # once
npm run build && npm run test:e2e # plays the built game in a real browser
```

There are 190 unit tests in 14 files and 7 browser tests. The browser tests
win the whole campaign with the keyboard alone, win and share a Breaker
level, open a bad link, and check on every screen that no panels overlap at
1366×768 and 390×844. CI runs lint, unit tests, build and browser tests on
every push to `main` and every pull request.

What the unit tests check:

- **Search and structure.** BFS, DFS, cycle detection, union-find, A*, BST
  and both sorts, including that Manhattan ≤ Euclidean ≤ Dijkstra in nodes
  expanded on both mazes while all three agree on the shortest path.
- **The trusted algorithms against brute force.** Dijkstra (300 seeded
  random graphs), Bellman-Ford (300, with negative weights) and BFS (200)
  must match a search of every simple path, on graphs of up to 7 nodes.
- **The Breaker's explanations.** On random graphs, every "first wrong
  step" the game names is checked against the same brute-force answer.
- **The rules.** A scripted perfect campaign is 29 hops out of 29 and rank
  S; every route through Act III is walked to prove nobody is stranded with
  a charge left; the Cycle Ward is compared with `detectCycle` on 300
  random graphs.
- **The debrief.** On every stage, the trace it plays ends in the same
  result as the tested algorithm.
- **Untrusted input.** Damaged, oversized and out-of-range challenge links
  and saved scores are rejected without a crash.
- **Geometry.** Chamber meshes are closed surfaces, with no torn faces.

## Controls

- **Click** a chamber with a dashed ring to travel to it, or press the
  **number** shown beside it in the "Ways out" list. Every campaign stage
  can be played from the keyboard.
- **E** — use the current act's ability (BFS Torch / Union-Find Key). DFS
  Grapple and the Cycle Ward act through movement itself — there's no
  separate button.
- **← →** — choose a side in the Archive.
- **Drag** to orbit the camera; scroll to zoom.

## The campaign — eight stages across five acts

- **Act I — The Entrance**: a small, fully-revealed cluster. No ability
  required — teaches that movement only happens along an edge that
  actually exists, not through open space.
- **Act II — The Flood Vault, 1/2 and 2/2** (*BFS Torch*): fog hides every
  chamber beyond your current one. The Torch reveals every directly-connected
  neighbor simultaneously — the core visual proof of "breadth"-first — and
  each vault is laid out so the path that *looks* shortest in 3D space isn't
  the one with the fewest hops. Stage 2 is bigger and needs three separate
  Torch fires instead of two. Both stages carry a real move budget — run out
  of moves before reaching the Beacon and the vault fails outright, no
  partial credit.
- **Act III — The Deep Vaults, 1/2 and 2/2** (*DFS Grapple*): every new
  chamber commits you fully — there's no free retreat. Backtracking to
  where you came from costs one of your limited rewind charges, drawn from
  the same call-stack logic as `dfs.ts`. Stage 1 has one genuine dead end;
  stage 2 has two, against the same three charges, so careless exploration
  can strand you — the game detects that exact condition (no legal move
  remains) and offers a Retry rather than softlocking.
- **Act IV — The Loop, 1/2 and 2/2** (*Cycle Ward*, boss): a true cyclic
  subgraph (verified with `detectCycle`) — stage 2's ring carries a chord
  that nests a second, shorter cycle inside the first. Walking back into a
  visited chamber by any way other than retracing your steps closes a cycle
  and tints the world violet — your only warning. Lose the thread three times and you're soft-respawned at
  the entrance, no hard fail.
- **Act V — The Bridge** (*Union-Find Key*, finale): two graph components,
  genuinely disconnected from the start. Reaching the Pylon and using the
  Key runs a real `unionTrace` over the live graph — if it confirms the two
  sides are separate, it adds the bridge edge and the second cluster
  physically drifts in from a distant "island" to meet the first. The
  camera pulls back for the merge and stays pulled back for the ending.

Each ability unlock is logged to the in-game Field Notes panel with a
plain-language explanation of the real algorithm behind it, and the
Algorithm Trace panel prints the actual live data structure (the DFS call
stack, the cycle-detection back-edge, the union-find components) as you
play — not asserted in a README, visibly running.

## Debrief and progress

After each stage you can open a debrief. It names the first step that took
you off every shortest route and what it cost, draws both routes on the map,
and steps through the stage's algorithm (play, pause, back, forward) with the
matching line of pseudocode. The steps are recorded while the real algorithm
runs, not animated on a timer.

The furthest stage you reach is saved, and the title screen offers
**Continue** and a stage list. Only a run from the first stage with nothing
skipped is graded.

## The Breaker

Each level states a claim about an algorithm. It is false. You get a small
network where it happens to hold, and one to three changes to break it. The
flawed algorithm and a trusted one both run on every edit, both routes are
drawn, and you win when their answers differ.

| Level | Claim to break | Trusted answer | What it teaches |
|---|---|---|---|
| 1 | The first path DFS finds is the shortest | BFS | First found is not nearest |
| 2 | Always walking to the neighbour nearest the goal is optimal | Dijkstra | A good-looking step can lead somewhere bad |
| 3 | Dijkstra works with a negative corridor | Bellman-Ford | Settling is safe only without refunds |
| 4 | A* is optimal with any heuristic | Dijkstra | The heuristic must never overestimate |

The game names the first step where the flawed run went wrong, for example:
"Step 2: Dijkstra settled B at 2 and never looked at it again. Its true
distance is 1, by A → C → B." In the DFS and greedy levels that is the first
step off every shortest route. In the Dijkstra level it is the first chamber
settled at a wrong distance. In the A* level it is the moment the goal was
accepted, because this A* reopens chambers and can undo any earlier mistake.

Level 3 uses one-way corridors and refuses a network with a negative cycle,
since that has no shortest path. **Copy challenge link** puts your network
in the URL, so it can be shared without a server.

## Bonus Trial — The Maze (A*)

Reachable from a button on the Act V finale screen, and played across two
trials of escalating size. Both are hand-designed, deterministically
generated (seeded recursive backtracker, then lightly braided with extra
loops — without loops, strategy choice barely matters, which defeats the
point). Clear Trial I with all three strategies and a "bigger maze" button
unlocks Trial II, roughly triple the cell count.

Toggle between three search strategies and watch the same maze get solved
three different ways: **Dijkstra** (no guess at all — h(n) = 0 everywhere),
**Manhattan** (a tight guess that matches the maze's real movement cost
exactly), and **Euclidean** (a looser, straight-line guess). Unexplored
cells are colored by the active strategy's own distance estimate to the
goal (a heat field, visible *before* the algorithm even runs), explored
cells light up gold in the real order they were expanded, and the final
path glows with a traveling light. The comparison panel states the real
result: Dijkstra explores dramatically more of the maze than either A*
variant — it has no idea which direction the goal is in, so it expands
outward roughly evenly — while Manhattan consistently beats Euclidean,
because Euclidean distance is always a looser lower bound than Manhattan
distance for 4-directional grid movement. All three still agree on the
exact same shortest path. That ordering is a unit test, not just a UI
claim.

## Bonus Trial — The Archive (BST)

Reachable from the Maze trial or directly from the Act V finale screen — a
genuinely different kind of gameplay from the rest of the game: instead of
navigating a pre-built graph, you *build* this one. A sequence of seven
values gets inserted one at a time into a binary search tree that starts
with just a root chamber. At each step you're shown the value being placed
against the chamber you're standing at and asked one question — smaller or
larger? — and the dungeon grows a new chamber left or right as you answer
correctly; a wrong guess costs nothing but a tracked mistake and doesn't
move you. Once every value is placed, the same rule runs in reverse: find
three target values by walking the identical left/right comparison, one of
which doesn't exist in the tree at all — a real, legitimate "not found"
that the search correctly recognizes rather than wandering forever. The
payoff at the end is the in-order traversal of the tree you actually built,
read out loud: it's always sorted, for any sequence you insert, which is
the entire reason a binary search tree is a search tree.

## Bonus Trial — SortCraft

Reachable from the Maze, the Archive, or the Act V finale screen. The most
purely visual of the three trials, and deliberately styled differently from
the rest of the game — crystal pillars in a row instead of chambers in a
graph, so it reads as its own thing rather than another skin on the same
mechanic. The same eight-value row gets sorted two ways: **Bubble Sort**
(only ever compares neighbors, swaps when they're out of order) and
**Merge Sort** (splits the row in half recursively, sorts each half, merges
them back together). Pillars flash teal on a comparison and gold on a
write, in the real order the algorithm actually performed them, and the
comparison panel states the real gap in operation counts — small on eight
values, but the accompanying test proves the *growth rate* itself differs,
which is the actual reason one is called O(n²) and the other O(n log n).

## Real stakes, not just a retroactive grade

Two failure states, each with a real consequence and a Retry, not merely a
worse score after the fact:

- **Out of moves** — Act II's stages carry a move budget; exceed it before
  reaching the Beacon and the vault fails.
- **Stranded** — Act III only. It fires the moment no legal move remains:
  every rewind charge is spent and you are standing in a dead end. A rewind
  reopens the chamber you paid to leave, so you are never stranded while a
  charge is left. A test walks every possible route through both stages to
  prove it. (Textbook DFS never re-enters a finished chamber. That is a
  deliberate difference, and the in-game Field Notes say so.)

## Accessibility

Every state that matters for play is encoded in shape as well as color, not
color alone: the current chamber carries a solid neutral ring (plus a
diamond marker on the minimap); a reachable-but-unvisited chamber carries a
thinner, breathing ring (plus a dashed minimap outline). A colorblind
player can tell "where am I" and "where can I go" without relying on hue at
all. In the Maze, expanded cells are larger than untouched ones and the
final path is raised. In The Breaker, the trusted route is a smooth tube and
the flawed one a string of beads.

The canvas has a text counterpart: a list of the ways out as real buttons,
and a live region that announces arrivals, reveals, déjà vu, failure and
success. Chambers the fog hides are named only by direction, so the list
gives nothing away. Focus is always visible, and `prefers-reduced-motion`
stops camera drift, the title orbit, shader motion and flashes.

## Graphics settings

**Auto** starts on High and drops to Low if the frame rate declines.
**Low** renders at pixel ratio 1 with fewer stars and no post-processing,
cavern floor or drifting shards. The choice is remembered.

Chambers, maze cells and crystals are instanced, so a scene costs few draw
calls. Measured on High at 1366×768 with post-processing included, as draw
calls per frame, before and after the December 2026 rework: title 112 → 26, Act I
30 → 29, Maze Trial I 294 → 25. The most measured in a campaign stage is 40.
No scene has more than 6 point lights. **Frame rate has not been measured on
a real graphics card**, so none is claimed.

## Scoring and replayability

Runs are graded S/A/B/C by how close your total hop count across the full
campaign comes to the theoretical optimum (computed once from real
`bfsShortestPath` calls, not hand-tuned: 29 hops, with Act V measured with
its bridge in place). Skipping a stage, or starting from a later one, makes it a practice run: no
grade, and your best run is left alone. Your best run (fewest hops, then
fastest time) persists in `localStorage` and is shown on the title screen
and compared against on every finale. "Copy Results" puts a shareable
one-line summary on the clipboard.

## Visual and audio design

- Chambers read by color *and* shape at a glance: dim blue pilot light
  (hidden), teal pulse with a breathing ring (reachable but unvisited — an
  invitation), steady amber (visited), bright pulsing amber with a solid
  ring (current), pale cyan (a distant, not-yet-connected island in Act V),
  violet flash (déjà vu in Act IV).
- Each act has its own chamber shape: boulders, water-worn strata, spires,
  rings, and stones split in two. Light leaks from seams in the rock and
  runs along open corridors, over a floor of contour lines.
- The title screen is a slow cinematic orbit around all five acts' networks
  at once — the whole concept in one glance before you ever click Start.
- The camera flies alongside the traveling light pulse through each
  corridor instead of snapping to the destination after arrival, has a
  faint idle drift so it never feels perfectly locked-off, and eases into a
  pulled-back cinematic framing for the Act V finale.
- A starfield backdrop, bloom on every emissive surface, a vignette, and a
  chromatic-aberration flick on déjà vu give the world depth without any
  imported textures or models — everything is procedural geometry
  (jittered icosahedra, swept tubes) and post-processing.
- All sound (torch chime, travel whoosh, DFS commit/rewind tones, the
  déjà-vu sub-bass thump, the victory fanfare, the union-find swell, the
  maze scan sweep, a soft hover tick on anything clickable) is synthesized
  at runtime via the Web Audio API in `src/audio/sound.ts` — no audio
  files anywhere in the project.
- A continuously evolving ambient bed runs under every screen: two detuned
  oscillators a fifth apart, breathing slowly via a sub-Hz LFO, crossfading
  to a different base pitch depending on which act's ability is active (or
  which bonus trial you're in) — never a hard cut, always a 1.4-second
  fade. A volume slider and mute toggle sit in the bottom-right corner on
  every screen, persisted to `localStorage` and routed through a single
  master gain node that every sound in the game — ambient and one-shot
  alike — passes through.

## Architecture

```
src/graph/   pure TypeScript — Graph model, bfs, dfs, cycleDetect,
             unionFind, astar, bst, sort, a binary heap, dijkstra,
             bellmanFord, and the Breaker's flawed runs and judge. No
             React or Three.js imports anywhere in this folder, by design.
src/scene/   React Three Fiber components that read graph/game state and
             render it. One frame loop drives each network; the camera has
             its own. The scene reports that a journey has finished, and
             the store decides everything else.
src/game/    level data — eight campaign stages, the seeded maze generator
             (two trials), the Archive's insert/search sequence, and
             SortCraft's fixed row — the Zustand store tying player
             position, revealed nodes, run stats, failure state, and every
             act's ability-specific state together, plus score.ts for
             grading and best-run persistence, and audioStore.ts for the
             mute/volume UI state.
             Also breakerStore, challengeLink (encode and strict decode),
             qualityStore, and the wording for exits and announcements.
src/ui/      The shared grid layout every screen uses, the HUD, the
             node-edge minimap, the live Algorithm Trace panel, the Field
             Notes codex, the title screen, the graphics and volume
             controls, and the panels of The Breaker and the three trials.
src/audio/   procedural Web Audio sound design — one-shot cues and the
             continuously evolving ambient bed — no external files.
```

## Design decisions

- **The algorithms do not know about the game.** `src/graph` is plain
  TypeScript, so it can be tested against brute force without a renderer.
- **A brute-force oracle for tests.** Trying every simple path is far too
  slow to ship, but simple enough to trust. On 7 nodes it is instant, which
  makes it a good judge for the fast algorithms.
- **Each attempt gets its own copy of the graph.** The Union-Find Key adds
  an edge. When that edge was added to the shared level data, Act V could be
  played properly only once.
- **A* reopens chambers.** With a closed set that is never reopened, an
  admissible but inconsistent heuristic can also give a wrong answer. With
  reopening, an overestimate is the only possible cause, so the lesson the
  game states is always the true reason.
- **Links and saved data are untrusted.** A challenge link must match one
  fixed grammar before any of it is used, and the network must then pass the
  same rules as a player's edit.
- **No backend.** There is nothing to store on a server, and a leaderboard
  fed by scores from the browser would be easy to fake.

## Known limits

- Frame rate has not been measured on real hardware.
- The 3D view itself is not described to screen readers; the lists and
  announcements beside it are.
- A best run saved by an older version after skipping only some stages
  cannot always be told from an honest one. It is ignored only when it has
  fewer hops than is possible.
- Challenge links carry the network, not proof that the sender solved it.

## Algorithms taught

| Algorithm | Where |
|---|---|
| Breadth-first search | BFS Torch ability, Act II (2 stages) |
| Depth-first search | DFS Grapple ability, Act III (2 stages) |
| Cycle detection | Cycle Ward ability, Act IV (2 stages) |
| Union-find / connectivity | Union-Find Key ability, Act V |
| A* search + heuristic design (vs. Dijkstra) | Bonus Trial — The Maze (2 trials) |
| Binary search tree insert / search | Bonus Trial — The Archive |
| Dijkstra's assumptions, Bellman-Ford, admissible heuristics, greedy search | The Breaker |
| Bubble sort vs. merge sort | Bonus Trial — SortCraft |
