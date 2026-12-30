import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Atmosphere } from "./Atmosphere";
import { InstancedRocks } from "./InstancedRocks";
import { corridorGeometry, rockGeometry } from "./geometry";
import { createCorridorMaterial, shaderTime } from "./materials";
import { currentMark, reachableMark } from "./marks";
import { useOwned } from "./useOwned";
import { AMBER, AMBER_BRIGHT, CORRIDOR_DIM, RING_NEUTRAL, TEAL, VIOLET } from "./palette";
import { useBreakerStore } from "../game/breakerStore";
import { useReducedMotion } from "../game/qualityStore";
import { mapEstimate } from "../graph/breaker";
import type { BreakerLevel } from "../graph/breaker";
import type { WeightedEdge } from "../graph/weighted";
import { playHover } from "../audio/sound";

const ONE = new THREE.Vector3(1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);
const FLAWED = new THREE.Color("#ff6f61");

type Places = Map<string, THREE.Vector3>;

/** Curve from a to b, moved sideways by `side`. One-way corridors bow to one side, so a pair in both directions stays apart. */
function curveBetween(places: Places, a: string, b: string, bow: number, side = 0, lift = 0): THREE.QuadraticBezierCurve3 {
  const from = places.get(a)!.clone();
  const to = places.get(b)!.clone();
  const across = to.clone().sub(from).cross(UP).normalize();
  const mid = from.clone().lerp(to, 0.5).addScaledVector(across, bow * 2 + side);
  mid.y -= 0.7;
  from.addScaledVector(across, side);
  to.addScaledVector(across, side);
  for (const p of [from, mid, to]) p.y += lift;
  return new THREE.QuadraticBezierCurve3(from, mid, to);
}

/** The bow of the corridor a walk uses between two chambers, whichever way it was drawn. */
const bowOf = (level: BreakerLevel) => (level.directed ? 0.75 : 0);

function buildNetwork(level: BreakerLevel, edges: WeightedEdge[], places: Places) {
  const curves = edges.map((e) => curveBetween(places, e.a, e.b, bowOf(level)));
  const tubes = curves.map((c) => corridorGeometry(c, 0.13));
  const corridors = tubes.length > 0 ? mergeGeometries(tubes)! : new THREE.BufferGeometry();
  tubes.forEach((t) => t.dispose());
  const { material } = createCorridorMaterial(CORRIDOR_DIM, 0.9, 0);
  const arrows = new THREE.InstancedMesh(new THREE.ConeGeometry(0.42, 1.1, 8), new THREE.MeshBasicMaterial({ color: "#8fa3a0" }), Math.max(edges.length, 1));
  arrows.count = level.directed ? edges.length : 0;
  arrows.frustumCulled = false;
  arrows.raycast = () => {};
  curves.forEach((c, i) => {
    const turn = new THREE.Quaternion().setFromUnitVectors(UP, c.getTangentAt(0.68).normalize());
    arrows.setMatrixAt(i, new THREE.Matrix4().compose(c.getPointAt(0.68), turn, ONE));
  });
  return {
    corridors, material, arrows,
    labels: edges.map((e, i) => ({ key: `${e.a}${e.b}`, weight: e.weight, at: curves[i].getPointAt(0.42).add(new THREE.Vector3(0, 0.75, 0)) })),
    free: () => {
      corridors.dispose();
      material.dispose();
      arrows.geometry.dispose();
      (arrows.material as THREE.Material).dispose();
      arrows.dispose();
    },
  };
}

/** The trusted route is a smooth tube on one side of the corridor. The flawed one is a string of sharp beads on the other. */
function buildRoutes(level: BreakerLevel, trusted: string[] | null, flawed: string[], places: Places) {
  const legs = (path: string[]) => path.slice(1).map((to, i) => [path[i], to] as const);
  // Undirected legs may run against the way the corridor was drawn, so "side" is fixed by the leg's sorted ends.
  const leg = (a: string, b: string, side: number) => curveBetween(places, a, b, bowOf(level), level.directed || a < b ? side : -side, 0.35);

  const tubes = legs(trusted ?? []).map(([a, b]) => new THREE.TubeGeometry(leg(a, b, 0.34), 24, 0.11, 8, false));
  const smooth = tubes.length > 0 ? mergeGeometries(tubes)! : new THREE.BufferGeometry();
  tubes.forEach((t) => t.dispose());

  const spots = legs(flawed).flatMap(([a, b]) => leg(a, b, -0.34).getSpacedPoints(Math.max(Math.round(places.get(a)!.distanceTo(places.get(b)!) / 0.75), 2)));
  const beads = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.24, 0), new THREE.MeshBasicMaterial({ color: FLAWED }), Math.max(spots.length, 1));
  beads.count = spots.length;
  beads.frustumCulled = false;
  beads.raycast = () => {};
  return {
    smooth, beads, spots,
    free: () => {
      smooth.dispose();
      beads.geometry.dispose();
      (beads.material as THREE.Material).dispose();
      beads.dispose();
    },
  };
}

/** Moves the camera back on tall screens until the whole network fits across. */
function FitWidth() {
  const camera = useThree((s) => s.camera);
  const aspect = useThree((s) => s.viewport.aspect);
  useEffect(() => {
    camera.position.set(0, 21, 17).multiplyScalar(Math.max(1.16, 1.5 / aspect));
    camera.lookAt(0, 0, 0);
  }, [camera, aspect]);
  return null;
}

function Network() {
  const level = useBreakerStore((s) => s.level);
  const edges = useBreakerStore((s) => s.edges);
  const verdict = useBreakerStore((s) => s.verdict);
  const selectedId = useBreakerStore((s) => s.selectedId);
  const pick = useBreakerStore((s) => s.pick);
  const still = useReducedMotion();

  const places = useMemo<Places>(() => new Map(level.nodes.map((n) => [n.id, new THREE.Vector3(n.x, 0, n.z)])), [level]);
  const rocks = useOwned(() => {
    const field = new InstancedRocks(rockGeometry("boulder", 1.05, 6), level.nodes.length, 21);
    level.nodes.forEach((n, i) => field.place(i, places.get(n.id)!, ONE));
    return field;
  }, [level, places]);
  const network = useOwned(() => buildNetwork(level, edges, places), [level, edges, places]);
  const routes = useOwned(() => buildRoutes(level, verdict.trustedPath, verdict.flawedWalk, places), [level, verdict, places]);
  const marks = useOwned(() => {
    const start = currentMark(1.55);
    const chosen = reachableMark(1.6);
    return { start, chosen, free: () => { start.dispose(); chosen.dispose(); } };
  }, []);

  const goalRef = useRef<THREE.Mesh>(null);
  const chosenRef = useRef<THREE.Mesh>(null);
  useEffect(() => () => void (document.body.style.cursor = "default"), []);

  useFrame((_, delta) => {
    if (!still) shaderTime.value += delta;
    const time = shaderTime.value;
    level.nodes.forEach((n, i) => {
      const isEnd = n.id === level.start || n.id === level.goal;
      const color = n.id === selectedId ? VIOLET : isEnd ? AMBER_BRIGHT : AMBER;
      rocks.setGlow(i, color, n.id === selectedId ? 1.6 : isEnd ? 1.2 : 0.65);
    });
    const matrix = new THREE.Matrix4();
    routes.spots.forEach((p, i) => {
      const size = 1 + Math.sin(time * 5 - i * 0.7) * 0.25;
      routes.beads.setMatrixAt(i, matrix.makeScale(size, size, size).setPosition(p));
    });
    routes.beads.instanceMatrix.needsUpdate = true;
    if (goalRef.current) goalRef.current.rotation.y = time * 0.8;
    if (chosenRef.current) chosenRef.current.rotation.y = time * 0.8;
  });

  const showEstimate = level.flawed === "greedy" || level.flawed === "astar";
  const goalAt = places.get(level.goal)!;

  return (
    <>
      <primitive
        object={rocks}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          if (e.instanceId !== undefined) pick(level.nodes[e.instanceId].id);
        }}
        onPointerOver={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          document.body.style.cursor = "pointer";
          playHover();
        }}
        onPointerOut={() => {
          document.body.style.cursor = "default";
        }}
      />
      {edges.length > 0 && <mesh geometry={network.corridors} material={network.material} />}
      <primitive object={network.arrows} />
      {verdict.trustedPath && (
        <mesh geometry={routes.smooth}>
          <meshBasicMaterial color={TEAL} />
        </mesh>
      )}
      <primitive object={routes.beads} />
      <mesh geometry={marks.start} position={places.get(level.start)}>
        <meshBasicMaterial color={RING_NEUTRAL} />
      </mesh>
      <mesh ref={goalRef} position={[goalAt.x, 2.1, goalAt.z]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.45, 1.1, 4]} />
        <meshBasicMaterial color={RING_NEUTRAL} />
      </mesh>
      {selectedId && (
        <mesh ref={chosenRef} geometry={marks.chosen} position={places.get(selectedId)}>
          <meshBasicMaterial color={VIOLET} />
        </mesh>
      )}

      {level.nodes.map((n) => (
        <Html key={n.id} position={[n.x, 0.2, n.z + 1.5]} center zIndexRange={[5, 0]} className="node-label">
          {n.id}
          {n.id === level.start ? " start" : n.id === level.goal ? " goal" : ""}
          {showEstimate && <small> h={mapEstimate(level, n.id)}</small>}
        </Html>
      ))}
      {level.weighted &&
        network.labels.map((l) => (
          <Html key={l.key} position={l.at} center zIndexRange={[5, 0]} className={"cost-label" + (l.weight < 0 ? " cost-negative" : "")}>
            {l.weight}
          </Html>
        ))}
    </>
  );
}

export default function BreakerScene() {
  return (
    <>
      <Atmosphere air="#0b0809" sky="#8a7f86" floor="#6a3f3a" fog={[34, 95]} floorY={-7} />
      <OrbitControls enablePan={false} minDistance={14} maxDistance={70} minPolarAngle={0.1} maxPolarAngle={Math.PI / 2.4} enableDamping dampingFactor={0.08} />
      <FitWidth />
      <Network />
    </>
  );
}
