import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { corridorCurve, corridorGeometry, rockGeometry, PROFILE_BY_ABILITY } from "./geometry";
import { InstancedRocks } from "./InstancedRocks";
import { createCorridorMaterial, shaderTime } from "./materials";
import { Atmosphere } from "./Atmosphere";
import { ATMOSPHERE, AMBER_BRIGHT, TEAL, VIOLET } from "./palette";
import { useOwned } from "./useOwned";
import { useReducedMotion } from "../game/qualityStore";
import { ACTS } from "../game/levels";
import type { Ability } from "../game/levels";

const RING_RADIUS = 34;
const ONE = new THREE.Vector3(1, 1, 1);

const GLOW: Record<Ability, THREE.Color> = {
  none: AMBER_BRIGHT,
  bfsTorch: new THREE.Color("#6fb4e8"),
  dfsGrapple: new THREE.Color("#ff9455"),
  cycleWard: VIOLET,
  unionFindKey: new THREE.Color("#e8d27a"),
};

function buildNetworks() {
  const placed: Record<string, THREE.Vector3[]> = {};
  const tubes: THREE.BufferGeometry[] = [];
  ACTS.forEach((act, i) => {
    const angle = (i / ACTS.length) * Math.PI * 2 - Math.PI / 2;
    const offset = new THREE.Vector3(Math.cos(angle) * RING_RADIUS, 0, Math.sin(angle) * RING_RADIUS);
    const at = (id: string) => new THREE.Vector3(...act.graph.nodes.get(id)!.position).add(offset);
    (placed[act.ability] ??= []).push(...act.graph.nodeIds().map(at));
    tubes.push(...act.graph.edges.map((e) => corridorGeometry(corridorCurve(at(e.a), at(e.b)), 0.18)));
  });

  const fields = Object.entries(placed).map(([ability, points], i) => {
    const rocks = new InstancedRocks(rockGeometry(PROFILE_BY_ABILITY[ability as Ability], 1.7, i + 2), points.length, i + 2);
    points.forEach((p, n) => rocks.place(n, p, ONE));
    return { rocks, color: GLOW[ability as Ability] };
  });
  const corridors = mergeGeometries(tubes)!;
  tubes.forEach((t) => t.dispose());
  const { material } = createCorridorMaterial(TEAL, 0.6, 1);
  return {
    fields,
    corridors,
    material,
    free: () => {
      fields.forEach((f) => f.rocks.free());
      corridors.dispose();
      material.dispose();
    },
  };
}

/** A decorative wide shot of every act's network at once, slowly orbited:
 * the whole idea in one glance, in seven draw calls plus sky and floor. */
export function TitleBackdrop() {
  const still = useReducedMotion();
  const networks = useOwned(buildNetworks, []);

  useFrame(({ camera }, delta) => {
    if (!still) shaderTime.value += delta;
    const time = still ? 0 : shaderTime.value;
    const t = 0.35 + time * 0.045;
    camera.position.set(Math.sin(t) * 50, 24 + Math.sin(t * 0.5) * 5, Math.cos(t) * 50);
    camera.lookAt(0, 0, 0);
    networks.fields.forEach(({ rocks, color }, f) => {
      for (let i = 0; i < rocks.count; i++) rocks.setGlow(i, color, 1.05 + Math.sin(time * 1.2 + i * 1.7 + f) * 0.3);
    });
  });

  return (
    <>
      <Atmosphere air="#07080a" sky={ATMOSPHERE.none.sky} floor={ATMOSPHERE.none.floor} fog={[44, 104]} starRadius={100} floorY={-12} floorRadius={95} />
      {networks.fields.map(({ rocks }, i) => (
        <primitive key={i} object={rocks} raycast={() => {}} />
      ))}
      <mesh geometry={networks.corridors} material={networks.material} />
    </>
  );
}
