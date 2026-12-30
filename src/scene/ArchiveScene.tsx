import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Html, OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { corridorCurve, corridorGeometry, rockGeometry } from "./geometry";
import { Atmosphere } from "./Atmosphere";
import { InstancedRocks } from "./InstancedRocks";
import { LightPool } from "./LightPool";
import type { LightPoolHandle } from "./LightPool";
import { createCorridorMaterial, shaderTime } from "./materials";
import { currentMark } from "./marks";
import { useOwned } from "./useOwned";
import { AMBER, AMBER_BRIGHT, RING_NEUTRAL, TEAL, VIOLET } from "./palette";
import { useArchiveStore } from "../game/archiveStore";
import { useReducedMotion } from "../game/qualityStore";
import type { BST } from "../graph/bst";
import { playHover } from "../audio/sound";

const X_SPACING = 4.2;
const Z_SPACING = 5.5;

const GOLD_FLASH = new THREE.Color("#fff2c9");
const ONE = new THREE.Vector3(1, 1, 1);

function computeLayout(tree: BST): Map<string, [number, number, number]> {
  const positions = new Map<string, [number, number, number]>();
  let counter = 0;
  function visit(id: string | null): void {
    if (id === null) return;
    const node = tree.nodes.get(id)!;
    visit(node.left);
    const x = counter * X_SPACING;
    counter += 1;
    positions.set(id, [x, 0, node.depth * Z_SPACING]);
    visit(node.right);
  }
  visit(tree.rootId);

  if (positions.size === 0) return positions;
  const xs = [...positions.values()].map((p) => p[0]);
  const centerX = (Math.min(...xs) + Math.max(...xs)) / 2;
  for (const [id, [x, y, z]] of positions) positions.set(id, [x - centerX, y, z]);
  return positions;
}

type Spot = [number, number, number];

/** The whole tree: one instanced draw for chambers, one merged mesh for corridors, one frame loop. */
function TreeField({ tree, positions }: { tree: BST; positions: Map<string, Spot> }) {
  const still = useReducedMotion();
  const nodes = [...tree.nodes.values()];
  const pool = useRef<LightPoolHandle>(null);
  const here = useRef<THREE.Mesh>(null);

  const built = useOwned(() => {
    const ids = [...positions.keys()];
    const at = ids.map((id) => new THREE.Vector3(...positions.get(id)!));
    const rocks = new InstancedRocks(rockGeometry("boulder", 1.35, 4), ids.length, 9);
    at.forEach((p, i) => rocks.place(i, p, ONE));
    const tubes = [...tree.nodes.values()]
      .filter((n) => n.parent !== null)
      .map((n) => corridorGeometry(corridorCurve(new THREE.Vector3(...positions.get(n.parent!)!), new THREE.Vector3(...positions.get(n.id)!)), 0.15));
    const corridors = tubes.length > 0 ? mergeGeometries(tubes)! : new THREE.BufferGeometry();
    tubes.forEach((t) => t.dispose());
    const { material } = createCorridorMaterial(TEAL, 0.5, 1);
    const mark = currentMark(1.95);
    return {
      ids, at, rocks, corridors, material, mark,
      free: () => {
        rocks.free();
        corridors.dispose();
        material.dispose();
        mark.dispose();
      },
    };
  }, [tree, positions]);

  useFrame((_, delta) => {
    if (!still) shaderTime.value += delta;
    const time = shaderTime.value;
    const { cursorId, justPlacedId, justPlacedAt } = useArchiveStore.getState();
    const color = new THREE.Color();
    built.ids.forEach((id, i) => {
      const current = id === cursorId;
      color.copy(current ? AMBER_BRIGHT : AMBER);
      let intensity = current ? 1.35 + Math.sin(time * 2.4) * 0.25 : 0.75;
      const age = id === justPlacedId && justPlacedAt !== null && !still ? Date.now() - justPlacedAt : Infinity;
      if (age < 500) {
        color.lerp(GOLD_FLASH, 1 - age / 500);
        intensity += (1 - age / 500) * 1.4;
      }
      built.rocks.setGlow(i, color, intensity);
      if (!current) return;
      here.current?.position.copy(built.at[i]);
      if (here.current) here.current.rotation.y = time * 0.6;
      pool.current?.assign([{ position: built.at[i].clone().add(new THREE.Vector3(0, 2.4, 0.8)), color, intensity: 24 }]);
    });
  });

  return (
    <>
      <LightPool ref={pool} />
      <primitive object={built.rocks} raycast={() => {}} />
      {nodes.length > 1 && <mesh geometry={built.corridors} material={built.material} />}
      <mesh ref={here} geometry={built.mark}>
        <meshBasicMaterial color={RING_NEUTRAL} />
      </mesh>
      {nodes.map((n) => {
        const [x, y, z] = positions.get(n.id)!;
        return (
          <Html key={n.id} position={[x, y + 2, z]} center zIndexRange={[5, 0]} className="node-label">
            {n.value}
          </Html>
        );
      })}
    </>
  );
}

function GhostSlot({ position, direction }: { position: [number, number, number]; direction: "left" | "right" }) {
  const ref = useRef<THREE.Mesh>(null);
  const hovered = useRef(false);
  const chooseDirection = useArchiveStore((s) => s.chooseDirection);

  useFrame(({ clock }) => {
    if (ref.current) {
      const base = hovered.current ? 0.55 : 0.3;
      const pulse = base + Math.sin(clock.elapsedTime * 3) * 0.15;
      (ref.current.material as THREE.MeshBasicMaterial).opacity = pulse;
    }
  });

  return (
    <mesh
      ref={ref}
      position={position}
      onClick={(e) => {
        e.stopPropagation();
        chooseDirection(direction);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        hovered.current = true;
        document.body.style.cursor = "pointer";
        playHover();
      }}
      onPointerOut={() => {
        hovered.current = false;
        document.body.style.cursor = "default";
      }}
    >
      <icosahedronGeometry args={[0.9, 1]} />
      <meshBasicMaterial color={VIOLET} transparent opacity={0.3} wireframe />
    </mesh>
  );
}

function ArchiveCamera({ target }: { target: THREE.Vector3 }) {
  const controlsRef = useRef<OrbitControlsImpl>(null);
  useFrame(() => {
    controlsRef.current?.target.lerp(target, 0.06);
    controlsRef.current?.update();
  });
  return (
    <OrbitControls
      ref={controlsRef}
      enablePan={false}
      minDistance={8}
      maxDistance={36}
      minPolarAngle={Math.PI / 5}
      maxPolarAngle={Math.PI / 2.2}
      enableDamping
      dampingFactor={0.08}
    />
  );
}

export default function ArchiveScene() {
  const tree = useArchiveStore((s) => s.tree);
  const cursorId = useArchiveStore((s) => s.cursorId);
  const size = useArchiveStore((s) => s.tree.nodes.size); // the tree grows in place, so its size is the change signal

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const positions = useMemo(() => computeLayout(tree), [tree, size]);
  useEffect(() => () => void (document.body.style.cursor = "default"), []);

  const [cx, , cz] = positions.get(cursorId) ?? [0, 0, 0];
  const cursorNode = tree.nodes.get(cursorId);
  const target = useMemo(() => new THREE.Vector3(cx, 0, cz), [cx, cz]);

  return (
    <>
      <Atmosphere air="#08070a" sky="#8a7898" floor="#5a3f6a" fog={[22, 60]} />
      <ArchiveCamera target={target} />
      <TreeField tree={tree} positions={positions} />
      {cursorNode?.left === null && <GhostSlot position={[cx - X_SPACING / 2, 0, cz + Z_SPACING]} direction="left" />}
      {cursorNode?.right === null && <GhostSlot position={[cx + X_SPACING / 2, 0, cz + Z_SPACING]} direction="right" />}
    </>
  );
}
