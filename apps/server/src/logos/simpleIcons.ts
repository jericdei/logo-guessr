import * as icons from "simple-icons";
import { BUILT_IN_LOGOS } from "./catalog";
import type { Logo } from "./types";

interface SimpleIcon {
  slug: string;
  path: string;
  hex: string;
}

const bySlug = new Map(
  (Object.values(icons) as unknown[])
    .filter((icon): icon is SimpleIcon => typeof icon === "object" && icon !== null && "slug" in icon)
    .map((icon) => [icon.slug, icon]),
);

/** The built-in catalog, drawn from Simple Icons. Slugs a future Simple Icons release dropped are skipped. */
export function loadBuiltInLogos(): { logos: Logo[]; missing: string[] } {
  const logos: Logo[] = [];
  const missing: string[] = [];
  for (const entry of BUILT_IN_LOGOS) {
    const icon = bySlug.get(entry.slug);
    if (!icon) {
      missing.push(entry.slug);
      continue;
    }
    logos.push({
      id: `si:${entry.slug}`,
      name: entry.name,
      aliases: entry.aliases,
      category: entry.category,
      art: { kind: "path", path: icon.path, color: `#${icon.hex}` },
    });
  }
  return { logos, missing };
}
