const MAX_GUESS_POINTS = 500;
const MIN_GUESS_POINTS = 100;
const FIRST_GUESS_BONUS = 50;

/**
 * Points for a correct guess: faster guesses earn more, and the first
 * player to guess gets a small bonus.
 */
export function guessPoints(remainingRatio: number, guessOrder: number): number {
  const ratio = Math.min(1, Math.max(0, remainingRatio));
  const base = MIN_GUESS_POINTS + (MAX_GUESS_POINTS - MIN_GUESS_POINTS) * ratio;
  return Math.round(base + (guessOrder === 0 ? FIRST_GUESS_BONUS : 0));
}
