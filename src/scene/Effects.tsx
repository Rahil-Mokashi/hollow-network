import { EffectComposer, Bloom, Vignette, ChromaticAberration } from "@react-three/postprocessing";
import { Vector2 } from "three";

const FLICK = new Vector2(0.0025, 0.0025);
const NONE = new Vector2(0, 0);

/** High quality only: bloom, vignette, and a colour split at the moment of déjà vu. */
export default function Effects({ aberration }: { aberration: boolean }) {
  return (
    <EffectComposer>
      <Bloom intensity={0.85} luminanceThreshold={0.32} luminanceSmoothing={0.35} mipmapBlur />
      <Vignette eskil={false} offset={0.25} darkness={0.65} />
      <ChromaticAberration offset={aberration ? FLICK : NONE} />
    </EffectComposer>
  );
}
