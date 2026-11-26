import type { PreparedRound, RoundPreparer } from "../logos/deck";
import { answerKeys } from "./text";

/** Logos used in tests, in the order they come up. */
export const TEST_LOGOS = ["Starbucks", "Coca-Cola", "Netflix", "Red Bull", "Ferrari"];

export function fakeRound(answer: string, hints: number): PreparedRound {
  return {
    logoId: answer,
    answer,
    accepted: answerKeys(answer),
    frames: Array.from({ length: hints + 1 }, (_, i) => `frame:${answer}:${i}`),
    reveal: `reveal:${answer}`,
  };
}

/** Serves `TEST_LOGOS` in order (skipping ones already used), with no rendering. */
export function fakePreparer(logos = TEST_LOGOS): RoundPreparer {
  return async (settings, exclude) => {
    const answer = logos.find((logo) => !exclude.has(logo)) ?? logos[0]!;
    return fakeRound(answer, settings.hints);
  };
}
