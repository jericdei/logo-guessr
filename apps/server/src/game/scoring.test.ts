import { describe, expect, test } from "bun:test";
import { guessPoints } from "./scoring";

describe("scoring", () => {
  test("faster guesses score more, first guess gets a bonus", () => {
    expect(guessPoints(1, 0)).toBe(550);
    expect(guessPoints(1, 1)).toBe(500);
    expect(guessPoints(0, 1)).toBe(100);
    expect(guessPoints(0.5, 2)).toBeGreaterThan(guessPoints(0.25, 2));
  });

  test("clamps out-of-range ratios", () => {
    expect(guessPoints(2, 1)).toBe(500);
    expect(guessPoints(-1, 1)).toBe(100);
  });
});
