import * as THREE from "three";

/** One clock for every shader. The active scene's frame loop moves it, or leaves it still for reduced motion. */
export const shaderTime = { value: 0 };

const NOISE = /* glsl */ `
float hash31(vec3 p) {
  p = fract(p * 0.1031);
  p += dot(p, p.zyx + 31.32);
  return fract((p.x + p.y) * p.z);
}
float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i), hash31(i + vec3(1, 0, 0)), f.x), mix(hash31(i + vec3(0, 1, 0)), hash31(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0, 0, 1)), hash31(i + vec3(1, 0, 1)), f.x), mix(hash31(i + vec3(0, 1, 1)), hash31(i + vec3(1, 1, 1)), f.x), f.y),
    f.z);
}
`;

/**
 * Dark rock with light leaking out of its seams and a rim that separates it
 * from the background. Colour and brightness come from per-instance
 * attributes, so a whole network of chambers is a single draw call.
 */
export function createRockMaterial(): THREE.MeshStandardMaterial {
  const material = new THREE.MeshStandardMaterial({ color: "#23242a", roughness: 0.78, metalness: 0.12, flatShading: true });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = shaderTime;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>
attribute vec3 aGlow;
attribute float aSeed;
varying vec3 vGlow;
varying vec3 vRock;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
vGlow = aGlow;
vRock = position + aSeed * 7.31;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
uniform float uTime;
varying vec3 vGlow;
varying vec3 vRock;
${NOISE}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
float grain = noise3(vRock * 5.0);
diffuseColor.rgb *= 0.65 + grain * 0.7;
float field = noise3(vRock * 1.55) * 0.72 + noise3(vRock * 3.7) * 0.28;
float ridge = 1.0 - abs(field - 0.5) * 2.0;
float seam = smoothstep(0.9, 0.99, ridge);
float breath = 0.82 + 0.18 * sin(uTime * 1.7 + field * 18.0);
float rim = pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 2.6);
totalEmissiveRadiance += vGlow * (0.13 + seam * 1.9 * breath + rim * 0.75);`);
  };
  return material;
}

/** Dark tube with light running along it. `flow` is 0 for a sealed corridor and 1 for an open one. */
export function createCorridorMaterial(glow: THREE.Color, intensity: number, flow: number) {
  const uniforms = { uGlow: { value: glow.clone() }, uIntensity: { value: intensity }, uFlow: { value: flow } };
  const material = new THREE.MeshStandardMaterial({ color: "#17191c", roughness: 0.9 });
  material.defines = { USE_UV: "" };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms, { uTime: shaderTime });
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
uniform vec3 uGlow;
uniform float uIntensity;
uniform float uFlow;
uniform float uTime;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
float along = fract(vUv.x / 3.2 - uTime * 0.22);
float pulse = smoothstep(0.55, 0.97, along) * (1.0 - smoothstep(0.97, 1.0, along));
totalEmissiveRadiance += uGlow * uIntensity * (0.55 + uFlow * pulse * 1.7);`);
  };
  return { material, uniforms };
}

/** Contour lines on the cavern floor far below, like a survey map of the cave. */
export function createFloorMaterial(line: string, radius: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uLine: { value: new THREE.Color(line) }, uRadius: { value: radius } },
    vertexShader: /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}`,
    fragmentShader: /* glsl */ `
uniform vec3 uLine;
uniform float uRadius;
varying vec3 vWorld;
${NOISE}
void main() {
  vec3 p = vec3(vWorld.xz * 0.055, 2.7);
  float height = noise3(p) * 0.68 + noise3(p * 2.6) * 0.32;
  float level = height * 13.0;
  float width = max(fwidth(level), 0.0001);
  float line = 1.0 - smoothstep(0.0, 1.5, abs(fract(level - 0.5) - 0.5) / width);
  float major = step(abs(mod(floor(level + 0.5), 4.0)), 0.5);
  float fade = 1.0 - smoothstep(uRadius * 0.25, uRadius, length(vWorld.xz - cameraPosition.xz * 0.4));
  // Lines closer together than two pixels would shimmer, so they fade out first.
  fade *= 1.0 - smoothstep(0.35, 0.8, width);
  gl_FragColor = vec4(uLine, (line * (0.3 + major * 0.35) + height * 0.05) * fade);
}`,
  });
}
