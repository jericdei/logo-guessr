/**
 * Renders a contact sheet of rounds to eyeball the eraser: each row is one logo, from the start of
 * the round through every hint to the reveal.
 *
 *   bun src/logos/preview.ts [difficulty] [count] [out.png] [--mono] [--category=cars] [--hints=0]
 */
import { CATEGORY_IDS, DEFAULT_SETTINGS, DIFFICULTIES, type Difficulty, type LogoCategory } from "@logo-guessr/shared";
import { Resvg } from "@resvg/resvg-js";
import { config } from "../config";
import { loadCustomLogos } from "./custom";
import { createRoundPreparer } from "./deck";
import { loadBuiltInLogos } from "./simpleIcons";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const flags = process.argv.slice(2).filter((a) => a.startsWith("--"));
const difficulty = (DIFFICULTIES.includes(args[0] as Difficulty) ? args[0] : "medium") as Difficulty;
const count = Number(args[1] ?? 6);
const out = args[2] ?? "preview.png";
const category = flags.find((f) => f.startsWith("--category="))?.split("=")[1] as LogoCategory | undefined;

const settings = {
  ...DEFAULT_SETTINGS,
  difficulty,
  colors: !flags.includes("--mono"),
  hints: Number(flags.find((f) => f.startsWith("--hints="))?.split("=")[1] ?? DEFAULT_SETTINGS.hints),
  categories: category ? [category] : [...CATEGORY_IDS],
};
const prepare = createRoundPreparer([...loadBuiltInLogos().logos, ...loadCustomLogos(config.customLogosDir)]);
const used = new Set<string>();
const rounds = [];
for (let i = 0; i < count; i++) {
  const round = await prepare(settings, used);
  used.add(round.logoId);
  rounds.push(round);
}

const CELL = 160;
const columns = settings.hints + 2;
const cells = rounds.flatMap((round, row) =>
  [...round.frames, round.reveal].map(
    (href, col) =>
      `<image href="${href}" x="${col * CELL}" y="${row * CELL}" width="${CELL - 6}" height="${CELL - 6}"/>`,
  ),
);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${columns * CELL}" height="${rounds.length * CELL}"><rect width="100%" height="100%" fill="#888"/>${cells.join("")}</svg>`;
await Bun.write(out, new Resvg(svg).render().asPng());
console.log(`${difficulty}: ${rounds.map((r) => r.answer).join(", ")} → ${out}`);
