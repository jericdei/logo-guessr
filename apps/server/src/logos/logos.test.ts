import { describe, expect, test } from "bun:test";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DEFAULT_SETTINGS } from "@logo-guessr/shared";
import { answerKeys } from "../game/text";
import { BUILT_IN_LOGOS } from "./catalog";
import { loadCustomLogos } from "./custom";
import { createRoundPreparer } from "./deck";
import { renderFrame, renderInkMap } from "./render";
import { loadBuiltInLogos } from "./simpleIcons";

describe("built-in catalog", () => {
  test("every logo exists in Simple Icons (catches brands dropped by an upgrade)", () => {
    expect(loadBuiltInLogos().missing).toEqual([]);
  });

  test("no two logos share an accepted answer", () => {
    const owners = new Map<string, string>();
    const clashes: string[] = [];
    for (const { slug, name, aliases } of BUILT_IN_LOGOS) {
      for (const key of [name, ...aliases].flatMap(answerKeys)) {
        const owner = owners.get(key);
        if (owner && owner !== slug) clashes.push(`${key}: ${owner} / ${slug}`);
        owners.set(key, slug);
      }
    }
    expect(clashes).toEqual([]);
  });
});

describe("custom logos", () => {
  const dir = mkdtempSync(join(tmpdir(), "logos-"));
  writeFileSync(
    join(dir, "dot.svg"),
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="4" fill="#e11d48"/></svg>`,
  );
  writeFileSync(
    join(dir, "logos.json"),
    JSON.stringify([{ file: "dot.svg", name: "Red Dot", aliases: ["dot"], category: "food" }]),
  );

  writeFileSync(join(dir, "pack.json"), JSON.stringify([{ file: "dot.svg", name: "Pack Dot", category: "ph" }]));
  writeFileSync(join(dir, "logos.example.json"), "not even json");

  test("load every manifest in the folder, skipping examples", () => {
    expect(loadCustomLogos(dir)).toMatchObject([
      { id: "custom:dot.svg", name: "Red Dot", aliases: ["dot"], art: { kind: "image" } },
      { name: "Pack Dot", category: "ph" },
    ]);
    expect(loadCustomLogos(join(dir, "missing"))).toEqual([]);
  });

  test("render like built-in ones, in color and in plain ink", async () => {
    const [logo] = loadCustomLogos(dir);
    const ink = await renderInkMap(logo!.art);
    const share = ink.ink.reduce((sum, v) => sum + v, 0) / ink.ink.length;
    expect(share).toBeGreaterThan(0.4); // A circle of radius 0.4 covers ~50% of its box.
    expect(await renderFrame(logo!.art, false, [])).toStartWith("data:image/png;base64,");
  });

  test("a solid white background (like a JPEG's) doesn't count as logo", async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10" fill="#fff"/><circle cx="5" cy="5" r="4" fill="#e11d48"/></svg>`;
    const ink = await renderInkMap({ kind: "image", href: `data:image/svg+xml;base64,${btoa(svg)}` });
    const share = ink.ink.reduce((sum, v) => sum + v, 0) / ink.ink.length;
    expect(share).toBeGreaterThan(0.4);
    expect(share).toBeLessThan(0.6);
  });
});

test("a prepared round has a frame per stage plus the reveal, and accepts aliases", async () => {
  const { logos } = loadBuiltInLogos();
  const prepare = createRoundPreparer(logos.filter((l) => l.name === "Coca-Cola"));
  const round = await prepare({ ...DEFAULT_SETTINGS, categories: ["food"], hints: 2 }, new Set());
  expect(round.answer).toBe("Coca-Cola");
  expect(round.frames).toHaveLength(3);
  expect(new Set(round.frames).size).toBe(3);
  expect(round.reveal).toStartWith("data:image/png");
  expect(round.accepted).toEqual(["cocacola", "coke"]);
});
