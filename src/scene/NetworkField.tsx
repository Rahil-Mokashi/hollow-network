import { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import { corridorCurve, corridorGeometry, rockGeometry, PROFILE_BY_ABILITY } from "./geometry";
import { InstancedRocks } from "./InstancedRocks";
import { createCorridorMaterial, shaderTime } from "./materials";
import { currentMark, reachableMark } from "./marks";
import { LightPool, POOL_SIZE } from "./LightPool";
import type { LightPoolHandle, PooledLight } from "./LightPool";
import { AMBER, AMBER_BRIGHT, COLD_BLUE, CORRIDOR_DIM, PALE_DISTANT, RING_NEUTRAL, TEAL, VIOLET } from "./palette";
import { useOwned } from "./useOwned";
import { TRAVEL_DURATION } from "./timing";
import { useGameStore } from "../game/store";
import { useLowQuality, useReducedMotion } from "../game/qualityStore";
import { playHover } from "../audio/sound";
import { seededRandom } from "../graph/random";
import { edgeKey } from "../graph/cycleDetect";
import type { LevelDef } from "../game/levels";
import type { Graph } from "../graph/types";

const DRIFT_SECONDS = 2.2;
const SHARDS_PER_CHAMBER = 6;
const ONE = new THREE.Vector3(1, 1, 1);
const LIGHT_LIFT = new THREE.Vector3(0, 2.4, 0.9);

function buildCorridor(graph: Graph, a: string, b: string) {
  const from = new THREE.Vector3(...graph.nodes.get(a)!.position);
  const to = new THREE.Vector3(...graph.nodes.get(b)!.position);
  const curve = corridorCurve(from, to);
  const geometry = corridorGeometry(curve, 0.2);
  const { material, uniforms } = createCorridorMaterial(CORRIDOR_DIM, 0.12, 0);
  return { key: edgeKey(a, b), a, b, curve, geometry, material, uniforms };
}

/**
 * Every chamber and corridor of the current stage, drawn from the store's
 * graph and driven by one frame loop: glow, marks, lights, the travelling
 * pulse, and the island that drifts in when the Union-Find Key is used.
 */
export function NetworkField({ level }: { level: LevelDef }) {
  const graph = useGameStore((s) => s.graph);
  const bridgeActive = useGameStore((s) => s.bridgeActive);
  const low = useLowQuality();
  const still = useReducedMotion();

  const ids = useMemo(() => level.graph.nodeIds(), [level]);
  const island = useMemo(() => new Set(level.clusterBIds ?? []), [level]);
  const home = useMemo(() => ids.map((id) => new THREE.Vector3(...level.graph.nodes.get(id)!.position)), [ids, level]);
  const offset = useMemo(() => new THREE.Vector3(...(level.clusterBOffset ?? [0, 0, 0])), [level]);

  const rocks = useOwned(() => new InstancedRocks(rockGeometry(PROFILE_BY_ABILITY[level.ability], 1.6, 3), ids.length, ids.length), [level, ids]);

  const corridors = useOwned(() => {
    const list = graph.edges.map((e) => buildCorridor(graph, e.a, e.b));
    return { list, free: () => list.forEach((c) => { c.geometry.dispose(); c.material.dispose(); }) };
  }, [graph]);

  const marks = useOwned(() => {
    const here = currentMark(2.25);
    const reach = new THREE.InstancedMesh(reachableMark(2.1), new THREE.MeshBasicMaterial({ color: RING_NEUTRAL, transparent: true, opacity: 0.7 }), ids.length);
    reach.frustumCulled = false;
    reach.raycast = () => {};
    return { here, reach, free: () => { here.dispose(); reach.geometry.dispose(); (reach.material as THREE.Material).dispose(); reach.dispose(); } };
  }, [ids]);

  const shards = useOwned(() => {
    const mesh = new THREE.InstancedMesh(
      new THREE.TetrahedronGeometry(0.13, 0),
      new THREE.MeshStandardMaterial({ color: "#5b5d66", roughness: 0.7, flatShading: true }),
      ids.length * SHARDS_PER_CHAMBER
    );
    mesh.frustumCulled = false;
    mesh.raycast = () => {};
    const rand = seededRandom(ids.length * 11);
    const orbits = Array.from({ length: mesh.count }, () => ({
      angle: rand() * Math.PI * 2, radius: 2 + rand() * 0.9, height: (rand() - 0.5) * 2.4, speed: 0.08 + rand() * 0.14, size: 0.5 + rand() * 1.1,
    }));
    return { mesh, orbits, free: () => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.dispose(); } };
  }, [ids]);

  const pool = useRef<LightPoolHandle>(null);
  const islandGroup = useRef<THREE.Group>(null);
  const hereRef = useRef<THREE.Mesh>(null);
  const pulseRef = useRef<THREE.Mesh>(null);
  const drift = useRef(0);
  const travelled = useRef(0);
  const [settled, setSettled] = useState(false);
  useEffect(() => () => void (document.body.style.cursor = "default"), []);

  const scratch = useMemo(() => ({ at: home.map((p) => p.clone()), shift: new THREE.Vector3(), matrix: new THREE.Matrix4(), color: new THREE.Color(), spin: new THREE.Quaternion(), v: new THREE.Vector3(), s: new THREE.Vector3() }), [home]);

  useFrame((_, delta) => {
    if (!still) shaderTime.value += delta;
    const time = shaderTime.value;
    const s = useGameStore.getState();
    const { at, shift, matrix, color, spin, v } = scratch;

    // Island drift (Act V): out in the dark until the Key joins the components.
    if (bridgeActive) drift.current = Math.min(drift.current + delta, still ? 0 : DRIFT_SECONDS, DRIFT_SECONDS);
    else drift.current = 0;
    const arrived = bridgeActive && (still || drift.current >= DRIFT_SECONDS);
    if (arrived !== settled) setSettled(arrived);
    const left = arrived ? 0 : Math.pow(1 - drift.current / DRIFT_SECONDS, 3);
    shift.copy(offset).multiplyScalar(left);
    if (!bridgeActive) shift.y += Math.sin(time * 0.4) * 0.4;
    islandGroup.current?.position.copy(shift);

    const tinted = s.dejaVuAt !== null && Date.now() - s.dejaVuAt < 1000;
    const lights: PooledLight[] = [];
    let reachable = 0;

    ids.forEach((id, i) => {
      at[i].copy(home[i]);
      const onIsland = island.has(id);
      if (onIsland) at[i].add(shift);
      rocks.place(i, at[i], ONE);

      const current = s.currentNodeId === id;
      const revealed = s.revealedNodeIds.has(id);
      const canGo = !current && s.canTravelTo(id);
      let intensity: number;
      if (onIsland && !bridgeActive && !revealed) {
        color.copy(PALE_DISTANT);
        intensity = 0.6;
      } else if (current) {
        color.copy(AMBER_BRIGHT);
        intensity = 1.35 + Math.sin(time * 2.4) * 0.25;
      } else if (canGo && !revealed) {
        color.copy(TEAL);
        intensity = 0.95 + Math.sin(time * 3.2) * 0.2;
      } else if (revealed) {
        color.copy(AMBER);
        intensity = 0.8;
      } else {
        color.copy(COLD_BLUE);
        intensity = 0.4;
      }
      if (tinted) color.copy(VIOLET);
      rocks.setGlow(i, color, intensity);

      if (canGo) {
        const breathe = 1 + Math.sin(time * 3.5) * 0.06;
        matrix.makeScale(breathe, 1, breathe).setPosition(at[i].x, at[i].y - 0.15, at[i].z);
        marks.reach.setMatrixAt(reachable++, matrix);
      }
      if (current) hereRef.current?.position.copy(at[i]);
      if (current || graph.hasEdge(s.currentNodeId, id)) {
        const light = { position: at[i].clone().add(LIGHT_LIFT), color: color.clone(), intensity: current ? 15 : 8 };
        if (current) lights.unshift(light);
        else lights.push(light);
      }
    });
    marks.reach.count = reachable;
    marks.reach.instanceMatrix.needsUpdate = true;
    if (hereRef.current) hereRef.current.rotation.y = time * 0.6;
    pool.current?.assign(lights.slice(0, POOL_SIZE));

    if (!low) {
      shards.orbits.forEach((o, i) => {
        const centre = at[Math.floor(i / SHARDS_PER_CHAMBER)];
        const angle = o.angle + time * o.speed;
        spin.setFromAxisAngle(v.set(0.4, 0.8, 0.45).normalize(), angle * 3);
        v.set(centre.x + Math.cos(angle) * o.radius, centre.y + o.height, centre.z + Math.sin(angle) * o.radius);
        shards.mesh.setMatrixAt(i, matrix.compose(v, spin, scratch.s.setScalar(o.size)));
      });
      shards.mesh.instanceMatrix.needsUpdate = true;
    }

    const travel = s.travelAnim;
    if (pulseRef.current) pulseRef.current.visible = false;
    if (!travel) travelled.current = 0;
    for (const c of corridors.list) {
      const open = s.revealedNodeIds.has(c.a) && s.revealedNodeIds.has(c.b);
      c.uniforms.uGlow.value.lerp(tinted ? VIOLET : open ? TEAL : CORRIDOR_DIM, 0.1);
      c.uniforms.uIntensity.value = open ? 0.55 : 0.14;
      c.uniforms.uFlow.value = open ? 1 : 0;
      if (!travel || edgeKey(travel.from, travel.to) !== c.key || !pulseRef.current) continue;
      travelled.current += delta;
      const t = Math.min(travelled.current / TRAVEL_DURATION, 1);
      c.curve.getPointAt(travel.from === c.a ? t : 1 - t, pulseRef.current.position);
      pulseRef.current.visible = true;
      if (t >= 1) {
        travelled.current = 0;
        s.finishTravel();
        break;
      }
    }
  });

  const idAt = (e: ThreeEvent<PointerEvent | MouseEvent>) => (e.instanceId === undefined ? undefined : ids[e.instanceId]);
  const bridgeKey = level.bridge ? edgeKey(level.bridge.a, level.bridge.b) : null;
  const inIsland = (c: { a: string; b: string }) => island.has(c.a) && island.has(c.b);
  const tube = (c: (typeof corridors.list)[number]) => (
    // The bridge appears only once the island has arrived at its far end.
    <mesh key={c.key} geometry={c.geometry} material={c.material} visible={c.key !== bridgeKey || settled} />
  );

  return (
    <>
      <LightPool ref={pool} />
      <primitive
        object={rocks}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          const id = idAt(e);
          if (id) useGameStore.getState().beginTravel(id);
        }}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          const id = idAt(e);
          if (!id || !useGameStore.getState().canTravelTo(id)) return;
          document.body.style.cursor = "pointer";
          playHover();
        }}
        onPointerOut={() => {
          document.body.style.cursor = "default";
        }}
      />
      {corridors.list.filter((c) => !inIsland(c)).map(tube)}
      <group ref={islandGroup}>{corridors.list.filter(inIsland).map(tube)}</group>
      {!low && <primitive object={shards.mesh} />}
      <primitive object={marks.reach} />
      <mesh ref={hereRef} geometry={marks.here}>
        <meshBasicMaterial color={RING_NEUTRAL} />
      </mesh>
      <mesh ref={pulseRef} visible={false}>
        <sphereGeometry args={[0.34, 14, 14]} />
        <meshBasicMaterial color={TEAL} />
      </mesh>
    </>
  );
}
