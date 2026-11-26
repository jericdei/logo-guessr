import { describe, expect, test } from "bun:test";
import { isSingleEmoji, lastEmoji } from "@logo-guessr/shared";

describe("emoji helpers", () => {
  test("accepts any single emoji, including composed ones", () => {
    for (const emoji of ["🦊", "👍🏽", "👩‍🚀", "🧑‍🤝‍🧑", "🇵🇭", "❤️", "#️⃣", "🏳️‍🌈"]) {
      expect(isSingleEmoji(emoji)).toBe(true);
    }
  });

  test("rejects text, multiple emojis and empty strings", () => {
    for (const text of ["", "a", "ab", "🦊🐼", "🦊 ", "hi🦊", "1", "<b>"]) {
      expect(isSingleEmoji(text)).toBe(false);
    }
  });

  test("picks the last emoji out of typed text", () => {
    expect(lastEmoji("abc🐼x🦊")).toBe("🦊");
    expect(lastEmoji("no emoji")).toBeNull();
  });
});
