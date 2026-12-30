import { useEffect, useMemo } from "react";
import { Stars } from "@react-three/drei";
import { createFloorMaterial } from "./materials";
import { useLowQuality, useReducedMotion } from "../game/qualityStore";

interface AtmosphereProps {
  air: string;
  sky: string;
  floor?: string;
  fog: [near: number, far: number];
  starRadius?: number;
  floorY?: number;
  floorRadius?: number;
}

/** The air of a scene: background, fog, soft light, stars, and the surveyed cavern floor far below. */
export function Atmosphere({ air, sky, floor, fog, starRadius = 75, floorY = -9, floorRadius = 58 }: AtmosphereProps) {
  const low = useLowQuality();
  const still = useReducedMotion();
  const floorMaterial = useMemo(() => (floor && !low ? createFloorMaterial(floor, floorRadius) : null), [floor, floorRadius, low]);
  useEffect(() => () => floorMaterial?.dispose(), [floorMaterial]);

  return (
    <>
      <color attach="background" args={[air]} />
      <fog attach="fog" args={[air, fog[0], fog[1]]} />
      <hemisphereLight args={[sky, "#1a1410", 1.1]} />
      <directionalLight position={[7, 14, 9]} intensity={1.3} color="#cfd8e2" />
      <Stars radius={starRadius} depth={45} count={low ? 700 : 2400} factor={2.4} saturation={0} fade speed={still ? 0 : 0.35} />
      {floorMaterial && (
        <mesh material={floorMaterial} position={[0, floorY, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[floorRadius * 2.6, floorRadius * 2.6]} />
        </mesh>
      )}
    </>
  );
}
