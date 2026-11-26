import { describe, expect, test } from "bun:test";
import {
  answerKeys,
  editDistance,
  isCloseGuess,
  isCorrectGuess,
  maskWord,
  maxLetterHints,
  pickHiddenLetter,
} from "./text";

const accepted = (...answers: string[]) => answers.flatMap(answerKeys);

describe("text", () => {
  test("guesses ignore case, accents, spaces and punctuation", () => {
    const mcd = accepted("McDonald's");
    expect(isCorrectGuess("mcdonalds", mcd)).toBe(true);
    expect(isCorrectGuess("  Mc Donald's ", mcd)).toBe(true);
    expect(isCorrectGuess("mcdonald", mcd)).toBe(false);
    expect(isCorrectGuess("citroen", accepted("Citroën"))).toBe(true);
    expect(isCorrectGuess("coca cola", accepted("Coca-Cola", "coke"))).toBe(true);
    expect(isCorrectGuess("Coke", accepted("Coca-Cola", "coke"))).toBe(true);
  });

  test("a leading 'the' is optional", () => {
    expect(isCorrectGuess("north face", accepted("The North Face"))).toBe(true);
    expect(isCorrectGuess("the north face", accepted("The North Face"))).toBe(true);
  });

  test("close guesses are one edit away for longer answers", () => {
    expect(isCloseGuess("starbuck", accepted("Starbucks"))).toBe(true);
    expect(isCloseGuess("kfd", accepted("KFC"))).toBe(false);
    expect(isCloseGuess("starbucks", accepted("Starbucks"))).toBe(false);
  });

  test("edit distance counts swaps as one edit", () => {
    expect(editDistance("kitten", "sitting")).toBe(3);
    expect(editDistance("appel", "apple")).toBe(1);
    expect(editDistance("", "abc")).toBe(3);
  });

  test("masks only unrevealed letters", () => {
    expect(maskWord("Red Bull", new Set())).toBe("___ ____");
    expect(maskWord("H&M", new Set([0]))).toBe("H&_");
  });

  test("never hints more than a third of the letters", () => {
    expect(maxLetterHints("KFC", 5)).toBe(1);
    expect(maxLetterHints("Lamborghini", 3)).toBe(3);
    expect(maxLetterHints("X", 3)).toBe(0);
  });

  test("picks only hidden letters", () => {
    expect(pickHiddenLetter("a b", new Set([0]))).toBe(2);
    expect(pickHiddenLetter("ab", new Set([0, 1]))).toBeNull();
  });
});
