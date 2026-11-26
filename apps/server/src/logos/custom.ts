import { existsSync, readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import { CATEGORY_IDS } from "@logo-guessr/shared";
import { z } from "zod";
import type { Logo } from "./types";

/**
 * Your own logos, for brands Simple Icons doesn't carry. Put image files in a folder next to a
 * JSON manifest. Every `*.json` in the folder is a manifest (except `*.example.json`), so packs
 * like `ph.json` sit next to your own `logos.json`:
 *
 *   custom-logos/
 *     logos.json   [{ "file": "pepsi.svg", "name": "Pepsi", "category": "food" }, …]
 *     pepsi.svg
 *     ph.json      [{ "file": "ph/jollibee.svg", "name": "Jollibee", "category": "ph" }, …]
 *     ph/…
 *
 * SVG, PNG and JPEG work; transparent backgrounds look best (the eraser shows the board color).
 */
const manifestSchema = z.array(
  z.object({
    file: z.string().min(1),
    name: z.string().trim().min(1).max(40),
    aliases: z.array(z.string().trim().min(1)).optional(),
    category: z.enum(CATEGORY_IDS),
    /** Where the file came from, for your records. */
    source: z.string().optional(),
    /** Board color behind the logo, e.g. "#111111" for a white logo. Defaults to white. */
    background: z
      .string()
      .regex(/^#[0-9a-f]{6}$/i)
      .optional(),
  }),
);

const MIME_TYPES: Record<string, string> = {
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
};

export function loadCustomLogos(dir: string): Logo[] {
  if (!existsSync(dir)) return [];
  const manifests = readdirSync(dir).filter((name) => name.endsWith(".json") && !name.endsWith(".example.json"));
  return manifests.sort().flatMap((manifest) => loadManifest(dir, manifest));
}

function loadManifest(dir: string, manifest: string): Logo[] {
  let entries: z.infer<typeof manifestSchema>;
  try {
    entries = manifestSchema.parse(JSON.parse(readFileSync(join(dir, manifest), "utf8")));
  } catch (error) {
    throw new Error(`${manifest} is invalid: ${error instanceof Error ? error.message : error}`);
  }
  return entries.map((entry) => {
    const mime = MIME_TYPES[extname(entry.file).toLowerCase()];
    if (!mime) throw new Error(`${entry.file}: use .svg, .png or .jpg`);
    const data = readFileSync(join(dir, entry.file)).toString("base64");
    return {
      id: `custom:${entry.file}`,
      name: entry.name,
      aliases: entry.aliases ?? [],
      category: entry.category,
      art: { kind: "image", href: `data:${mime};base64,${data}`, background: entry.background },
    };
  });
}
