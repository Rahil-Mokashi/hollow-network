import { describe, it, expect } from "vitest";
import * as THREE from "three";
import { jitterVertices, rockGeometry } from "./geometry";
import type { RockProfile } from "./geometry";

const keyAt = (p: THREE.BufferAttribute | THREE.InterleavedBufferAttribute, i: number) =>
  [p.getX(i), p.getY(i), p.getZ(i)].map((n) => Math.round(n * 1e4) + 0).join(",");

describe("chamber geometry", () => {
  it("vertices that start at the same position end at the same position", () => {
    const geometry = new THREE.IcosahedronGeometry(1.6, 2);
    const p = geometry.attributes.position;
    const before = Array.from({ length: p.count }, (_, i) => keyAt(p, i));
    jitterVertices(geometry, 3, 0.09);
    const landed = new Map<string, string>();
    for (let i = 0; i < p.count; i++) {
      const end = keyAt(p, i);
      expect(landed.get(before[i]) ?? end).toBe(end);
      landed.set(before[i], end);
    }
    expect(landed.size).toBeLessThan(p.count);
    expect(new Set(landed.values()).size).toBe(landed.size);
  });

  it.each<RockProfile>(["boulder", "spire", "ring", "split"])("%s is a closed surface: every edge is shared", (profile) => {
    const geometry = rockGeometry(profile, 1.6, 5);
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    const p = flat.attributes.position;
    const uses = new Map<string, number>();
    for (let t = 0; t < p.count; t += 3) {
      const k = [keyAt(p, t), keyAt(p, t + 1), keyAt(p, t + 2)];
      if (new Set(k).size < 3) continue; // a triangle flattened to nothing leaves no hole
      for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) {
        const edge = [k[a], k[b]].sort().join("/");
        uses.set(edge, (uses.get(edge) ?? 0) + 1);
      }
    }
    for (const count of uses.values()) expect(count % 2).toBe(0);
  });
});
