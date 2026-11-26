import type { Difficulty } from "@logo-guessr/shared";

/** Which pixels of a logo are ink, on a `size`×`size` grid covering the logo's box. */
export interface InkMap {
  size: number;
  /** 1 = ink, row by row. */
  ink: Uint8Array;
}

/** One eraser swipe: a polyline with round caps and joins. Coordinates are 0–1 within the logo box. */
export interface Stroke {
  points: [x: number, y: number][];
  width: number;
}

export interface ErasePlan {
  strokes: Stroke[];
  /**
   * For each stage (0 = start of the round, then one per hint): how many of `strokes`, from the
   * first, are still drawn. Decreases stage by stage, so the logo comes back bit by bit.
   */
  stageStrokeCounts: number[];
  /** Share of the ink hidden at each stage, for tests and tuning. */
  stageHidden: number[];
}

/** Share of the logo's ink erased when a round starts. */
export const ERASE_TARGETS: Record<Difficulty, number> = {
  easy: 0.45,
  medium: 0.62,
  hard: 0.8,
};

/** Safety net against logos that are almost all ink or nearly empty. */
const MAX_STROKES = 120;
const WIDTH = { min: 0.07, max: 0.15 };
const STEP = { min: 0.1, max: 0.28 };

/**
 * Plans eraser strokes that hide about `target` of the logo's ink, then works out how many of
 * them to keep at each of `stages` stages so the hidden share shrinks evenly: stage k hides
 * about `target × (1 − k / stages)`.
 *
 * Strokes start on ink that's still visible, so none are wasted on empty background, and they
 * wander a bit like a real eraser. Coverage is measured on the same capsule shapes the renderer
 * draws (round caps and joins), so the plan matches what players see.
 */
export function planErasure(map: InkMap, target: number, stages: number, random = Math.random): ErasePlan {
  const { size, ink } = map;
  const inkPixels: number[] = [];
  for (let i = 0; i < ink.length; i++) if (ink[i]) inkPixels.push(i);
  const total = inkPixels.length;

  const covered = new Uint8Array(size * size);
  const strokes: Stroke[] = [];
  /** `hiddenAfter[i]`: share of ink hidden by the first `i` strokes. */
  const hiddenAfter = [0];
  let hidden = 0;

  const between = (range: { min: number; max: number }) => range.min + random() * (range.max - range.min);
  const clamp = (n: number) => Math.min(1, Math.max(0, n));

  while (total > 0 && hidden / total < target && strokes.length < MAX_STROKES) {
    const start = pickVisibleInk(inkPixels, covered, random);
    const points: [number, number][] = [[((start % size) + 0.5) / size, (Math.floor(start / size) + 0.5) / size]];
    let angle = random() * Math.PI * 2;
    const segments = 1 + Math.floor(random() * 3);
    for (let s = 0; s < segments; s++) {
      const [x, y] = points.at(-1)!;
      angle += (random() - 0.5) * 1.6;
      const step = between(STEP);
      points.push([clamp(x + Math.cos(angle) * step), clamp(y + Math.sin(angle) * step)]);
    }

    const stroke: Stroke = { points, width: between(WIDTH) };
    hidden += paint(stroke, map, covered);
    strokes.push(stroke);
    hiddenAfter.push(total ? hidden / total : 0);
  }

  // Fewest strokes (from the first) that still hide the share wanted at each stage.
  const stageStrokeCounts: number[] = [];
  const stageHidden: number[] = [];
  for (let k = 0; k < stages; k++) {
    const want = target * (1 - k / stages);
    let count = hiddenAfter.findIndex((share) => share >= want);
    if (count === -1) count = strokes.length;
    // Never show more strokes than the stage before (the logo only ever comes back).
    count = Math.min(count, stageStrokeCounts.at(-1) ?? strokes.length);
    stageStrokeCounts.push(count);
    stageHidden.push(hiddenAfter[count]!);
  }

  return { strokes, stageStrokeCounts, stageHidden };
}

/** A random ink pixel not erased yet (falls back to any ink pixel if we keep hitting erased ones). */
function pickVisibleInk(inkPixels: number[], covered: Uint8Array, random: () => number): number {
  let pick = inkPixels[0]!;
  for (let attempt = 0; attempt < 12; attempt++) {
    pick = inkPixels[Math.floor(random() * inkPixels.length)]!;
    if (!covered[pick]) return pick;
  }
  return pick;
}

/** Marks every pixel the stroke touches as covered. Returns how many ink pixels it newly hid. */
function paint(stroke: Stroke, { size, ink }: InkMap, covered: Uint8Array): number {
  const radius = stroke.width / 2;
  const xs = stroke.points.map(([x]) => x);
  const ys = stroke.points.map(([, y]) => y);
  const toCell = (n: number) => Math.min(size - 1, Math.max(0, Math.floor(n * size)));
  const [x0, x1] = [toCell(Math.min(...xs) - radius), toCell(Math.max(...xs) + radius)];
  const [y0, y1] = [toCell(Math.min(...ys) - radius), toCell(Math.max(...ys) + radius)];

  let newlyHidden = 0;
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      const i = cy * size + cx;
      if (covered[i]) continue;
      if (distanceToPolyline((cx + 0.5) / size, (cy + 0.5) / size, stroke.points) > radius) continue;
      covered[i] = 1;
      if (ink[i]) newlyHidden++;
    }
  }
  return newlyHidden;
}

function distanceToPolyline(px: number, py: number, points: [number, number][]): number {
  if (points.length === 1) return Math.hypot(px - points[0]![0], py - points[0]![1]);
  let best = Number.POSITIVE_INFINITY;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1]!;
    const [bx, by] = points[i]!;
    const dx = bx - ax;
    const dy = by - ay;
    const lengthSq = dx * dx + dy * dy;
    const t = lengthSq === 0 ? 0 : Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / lengthSq));
    best = Math.min(best, Math.hypot(px - (ax + t * dx), py - (ay + t * dy)));
  }
  return best;
}
