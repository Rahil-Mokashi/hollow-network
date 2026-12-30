import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { cellKey, heuristicDistance } from "../graph/astar";
import type { Cell, GridSpec } from "../graph/astar";
import { seededRandom } from "../graph/random";
import { MAZE_TRIALS, mazeStart, mazeGoal } from "../game/maze";
import { useMazeStore, MAZE_ANIM_DURATION_MS } from "../game/mazeStore";
import { useReducedMotion } from "../game/qualityStore";
import { Atmosphere } from "./Atmosphere";
import { InstancedRocks } from "./InstancedRocks";
import { shaderTime } from "./materials";
import { useOwned } from "./useOwned";
import { AMBER_BRIGHT, TEAL } from "./palette";

const TILE = 2;
const FLASH_MS = 260;

const VIOLET_FAR = new THREE.Color("#33295f");
const PINK_NEAR = new THREE.Color("#a8446a");
const GOLD_EXPLORED = new THREE.Color("#6b4f28");
const GOLD_FLASH = new THREE.Color("#fff2c9");
const GOLD_PATH = new THREE.Color("#ffd27a");
const WALL_GLOW = new THREE.Color("#5b4a9a");

function worldPos(r: number, c: number, half: number): [number, number, number] {
  return [c * TILE - half, 0, r * TILE - half];
}

function buildMaze(grid: GridSpec, half: number) {
  const walls: Cell[] = [];
  const floors: Cell[] = [];
  for (let r = 0; r < grid.height; r++) {
    for (let c = 0; c < grid.width; c++) (grid.walls.has(cellKey(r, c)) ? walls : floors).push([r, c]);
  }

  const rand = seededRandom(grid.width);
  const blocks = new InstancedRocks(new THREE.BoxGeometry(TILE * 0.97, 1, TILE * 0.97), walls.length, grid.width, false);
  walls.forEach(([r, c], i) => {
    const height = 1.3 + rand() * 0.9;
    const [x, , z] = worldPos(r, c, half);
    blocks.place(i, new THREE.Vector3(x, height / 2 - 0.1, z), new THREE.Vector3(1, height, 1));
    blocks.setGlow(i, WALL_GLOW, 0.22);
  });

  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(TILE, 1, TILE), new THREE.MeshBasicMaterial(), floors.length);
  tiles.frustumCulled = false;
  return {
    floors, blocks, tiles,
    free: () => {
      blocks.free();
      tiles.geometry.dispose();
      (tiles.material as THREE.Material).dispose();
      tiles.dispose();
    },
  };
}

/**
 * The maze in two instanced draw calls and one frame loop. A cell's state
 * shows in size as well as colour: small when untouched, full when the
 * search has expanded it, raised when it is on the final path.
 */
function MazeField({ grid, half, goal, start }: { grid: GridSpec; half: number; goal: Cell; start: Cell }) {
  const result = useMazeStore((s) => s.result);
  const heuristic = useMazeStore((s) => s.heuristic);
  const solvedAt = useMazeStore((s) => s.solvedAt);
  const still = useReducedMotion();
  const maze = useOwned(() => buildMaze(grid, half), [grid, half]);
  const runner = useRef<THREE.Mesh>(null);
  const lights = useRef<(THREE.PointLight | null)[]>([]);

  const cells = useMemo(() => {
    const order = new Map(result.steps.map((s, i) => [cellKey(...s.cell), i]));
    const path = new Set(result.path?.map((c) => cellKey(...c)));
    const maxH = heuristicDistance("euclidean", [0, 0], [grid.height - 1, grid.width - 1]);
    return maze.floors.map((cell) => ({
      revealAt: ((order.get(cellKey(...cell)) ?? Infinity) / Math.max(result.steps.length, 1)) * MAZE_ANIM_DURATION_MS,
      onPath: path.has(cellKey(...cell)),
      heat: 1 - Math.min(heuristicDistance(heuristic, cell, goal) / maxH, 1),
    }));
  }, [maze, result, heuristic, goal, grid]);

  const scratch = useMemo(() => ({ color: new THREE.Color(), matrix: new THREE.Matrix4() }), []);

  useFrame((_, delta) => {
    if (!still) shaderTime.value += delta;
    const time = shaderTime.value;
    const elapsed = Date.now() - solvedAt;
    const finished = elapsed >= MAZE_ANIM_DURATION_MS;
    const { color, matrix } = scratch;

    cells.forEach((cell, i) => {
      const [r, c] = maze.floors[i];
      const revealed = elapsed >= cell.revealAt;
      const flash = revealed && !still ? Math.max(0, 1 - (elapsed - cell.revealAt) / FLASH_MS) : 0;
      let size = 0.5;
      let height = 0.1;
      if (cell.onPath && finished) {
        color.copy(GOLD_PATH).multiplyScalar(0.85 + Math.sin(time * 3 - (r + c) * 0.5) * 0.25);
        size = 0.94;
        height = 0.5;
      } else if (revealed) {
        color.copy(GOLD_EXPLORED).lerp(GOLD_FLASH, flash);
        size = 0.94;
        height = 0.16;
      } else {
        color.copy(VIOLET_FAR).lerp(PINK_NEAR, cell.heat).multiplyScalar(0.8);
      }
      const [x, , z] = worldPos(r, c, half);
      matrix.makeScale(size, height, size).setPosition(x, height / 2 - 0.1, z);
      maze.tiles.setMatrixAt(i, matrix);
      maze.tiles.setColorAt(i, color);
    });
    maze.tiles.instanceMatrix.needsUpdate = true;
    if (maze.tiles.instanceColor) maze.tiles.instanceColor.needsUpdate = true;

    for (const light of lights.current) if (light) light.intensity = 14 + Math.sin(time * 2.4) * 4;

    if (!runner.current) return;
    const path = result.path;
    runner.current.visible = finished && !!path?.length && !still;
    if (runner.current.visible && path) {
      const t = (((elapsed - MAZE_ANIM_DURATION_MS) % 2400) / 2400) * (path.length - 1);
      const [r1, c1] = path[Math.floor(t)];
      const [r2, c2] = path[Math.min(Math.floor(t) + 1, path.length - 1)];
      const [x, , z] = worldPos(r1 + (r2 - r1) * (t % 1), c1 + (c2 - c1) * (t % 1), half);
      runner.current.position.set(x, 0.85, z);
    }
  });

  const ends = [
    { cell: start, color: TEAL, shape: <octahedronGeometry args={[0.62, 0]} /> },
    { cell: goal, color: AMBER_BRIGHT, shape: <coneGeometry args={[0.55, 1.6, 6]} /> },
  ];

  return (
    <>
      <primitive object={maze.blocks} raycast={() => {}} />
      <primitive object={maze.tiles} raycast={() => {}} />
      {ends.map(({ cell, color, shape }, i) => {
        const [x, , z] = worldPos(cell[0], cell[1], half);
        return (
          <group key={i} position={[x, 1.3, z]}>
            <mesh>
              {shape}
              <meshBasicMaterial color={color} />
            </mesh>
            <pointLight ref={(l) => { lights.current[i] = l; }} color={color} distance={11} decay={2} />
          </group>
        );
      })}
      <mesh ref={runner} visible={false}>
        <sphereGeometry args={[0.3, 12, 12]} />
        <meshBasicMaterial color={GOLD_FLASH} />
      </mesh>
    </>
  );
}

export default function MazeScene() {
  const grid = useMazeStore((s) => s.grid);
  const trialIndex = useMazeStore((s) => s.trialIndex);
  const trial = MAZE_TRIALS[trialIndex];
  const goal = useMemo(() => mazeGoal(trial), [trial]);
  const start = useMemo(() => mazeStart(), []);
  const half = ((grid.width - 1) * TILE) / 2;

  return (
    <>
      <Atmosphere air="#07070b" sky="#7a6a9a" floor="#4a3a7a" fog={[32, 86]} starRadius={90} floorY={-8} />
      <OrbitControls enablePan={false} minDistance={14} maxDistance={60} minPolarAngle={0.15} maxPolarAngle={Math.PI / 2.6} enableDamping dampingFactor={0.08} />
      <MazeField grid={grid} half={half} goal={goal} start={start} />
    </>
  );
}
