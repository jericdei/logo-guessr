import { describe, expect, test } from "bun:test";
import { ERASE_TARGETS, type InkMap, planErasure } from "./eraser";

/** Deterministic PRNG so plans are reproducible. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;
    return seed / 2_147_483_648;
  };
}

/** A filled disc in the middle of the box, roughly like a round logo. */
function disc(size = 64): InkMap {
  const ink = new Uint8Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) ink[y * size + x] = Math.hypot(x - size / 2, y - size / 2) < size * 0.4 ? 1 : 0;
  return { size, ink };
}

describe("planErasure", () => {
  test("hides about the target share at the start", () => {
    for (const target of Object.values(ERASE_TARGETS)) {
      const plan = planErasure(disc(), target, 4, seeded(7));
      expect(plan.stageHidden[0]).toBeGreaterThanOrEqual(target);
      expect(plan.stageHidden[0]).toBeLessThan(target + 0.15);
    }
  });

  test("each stage reveals more of the logo", () => {
    const plan = planErasure(disc(), ERASE_TARGETS.hard, 4, seeded(3));
    expect(plan.stageStrokeCounts).toHaveLength(4);
    for (let k = 1; k < 4; k++) {
      expect(plan.stageStrokeCounts[k]!).toBeLessThan(plan.stageStrokeCounts[k - 1]!);
      expect(plan.stageHidden[k]!).toBeLessThan(plan.stageHidden[k - 1]!);
    }
    // The last stage still hides something, or the final hint would give it all away.
    expect(plan.stageHidden.at(-1)!).toBeGreaterThan(0.1);
  });

  test("a single stage (no hints) keeps every stroke", () => {
    const plan = planErasure(disc(), ERASE_TARGETS.medium, 1, seeded(1));
    expect(plan.stageStrokeCounts).toEqual([plan.strokes.length]);
  });

  test("an empty logo needs no strokes", () => {
    const plan = planErasure({ size: 8, ink: new Uint8Array(64) }, 0.6, 3, seeded(1));
    expect(plan.strokes).toEqual([]);
    expect(plan.stageStrokeCounts).toEqual([0, 0, 0]);
  });
});
