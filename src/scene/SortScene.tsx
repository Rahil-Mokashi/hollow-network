import { useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { useSortStore, SORT_ARRAY, SORT_ANIM_DURATION_MS } from "../game/sortStore";
import { useReducedMotion } from "../game/qualityStore";
import { Atmosphere } from "./Atmosphere";
import { InstancedRocks } from "./InstancedRocks";
import { shaderTime } from "./materials";
import { useOwned } from "./useOwned";
import { TEAL } from "./palette";

const SPACING = 1.9;
const HEIGHT_SCALE = 0.085;
const LOW_COLOR = new THREE.Color("#7a5cd0");
const HIGH_COLOR = new THREE.Color("#ffb066");
const FLASH_WRITE = new THREE.Color("#fff2c9");

/** Six-sided crystal standing on y = 0 with a cut tip, one unit tall. */
function crystalGeometry(): THREE.BufferGeometry {
  const outline = [[0, 0], [0.6, 0], [0.74, 0.12], [0.7, 0.8], [0, 1]].map(([x, y]) => new THREE.Vector2(x, y));
  return new THREE.LatheGeometry(outline, 6);
}

const xForIndex = (i: number) => (i - (SORT_ARRAY.length - 1) / 2) * SPACING;

/** Eight crystals, one draw call. The pair being worked on rises off the floor, so it reads without colour. */
function Crystals() {
  const still = useReducedMotion();
  const field = useOwned(() => {
    const rocks = new InstancedRocks(crystalGeometry(), SORT_ARRAY.length, 5);
    const heights = SORT_ARRAY.map((v) => v * HEIGHT_SCALE);
    const lifts = SORT_ARRAY.map(() => 0);
    return { rocks, heights, lifts, free: () => rocks.free() };
  }, []);
  const result = useSortStore((s) => s.result);
  const solvedAt = useSortStore((s) => s.solvedAt);

  useFrame((_, delta) => {
    if (!still) shaderTime.value += delta;
    const time = shaderTime.value;
    const elapsed = Date.now() - solvedAt;
    const total = result.steps.length;
    const done = elapsed >= SORT_ANIM_DURATION_MS || total === 0;
    const step = done ? null : result.steps[Math.min(Math.floor((elapsed / SORT_ANIM_DURATION_MS) * total), total - 1)];
    const values = step ? step.array : result.sorted;
    const color = new THREE.Color();

    values.forEach((value, i) => {
      const active = step?.indices.includes(i) ?? false;
      field.heights[i] = THREE.MathUtils.lerp(field.heights[i], Math.max(value * HEIGHT_SCALE, 0.3), 0.35);
      field.lifts[i] = THREE.MathUtils.lerp(field.lifts[i], active ? 0.55 : 0, 0.4);
      field.rocks.place(i, new THREE.Vector3(xForIndex(i), field.lifts[i], 0), new THREE.Vector3(1, field.heights[i], 1));
      color.copy(LOW_COLOR).lerp(HIGH_COLOR, Math.min(value / 100, 1));
      if (active) color.lerp(step!.type === "compare" ? TEAL : FLASH_WRITE, 0.7);
      field.rocks.setGlow(i, color, active ? 1.9 : done ? 1.1 + Math.sin(time * 2 + i * 0.5) * 0.25 : 0.85);
    });
  });

  return <primitive object={field.rocks} raycast={() => {}} />;
}

export default function SortScene() {
  return (
    <>
      <Atmosphere air="#08070c" sky="#8a74b0" floor="#5b478a" fog={[24, 62]} floorY={-3.5} />
      <OrbitControls target={[0, 2.6, 0]} enablePan={false} minDistance={10} maxDistance={32} minPolarAngle={Math.PI / 5} maxPolarAngle={Math.PI / 2.2} enableDamping dampingFactor={0.08} />
      <Crystals />
      <mesh position={[0, -0.3, 0]}>
        <boxGeometry args={[SORT_ARRAY.length * SPACING + 1.6, 0.5, 3.4]} />
        <meshStandardMaterial color="#1b1a21" roughness={0.9} />
      </mesh>
      <pointLight position={[0, 6, 6]} intensity={50} distance={22} decay={2} color="#cdb8ff" />
    </>
  );
}
