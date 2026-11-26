import { describe, expect, test } from "bun:test";
import { PACKS } from "../../scripts/packs";
import { answerKeys } from "../game/text";
import { BUILT_IN_LOGOS } from "./catalog";

describe("Logo.dev packs", () => {
  const entries = [
    ...BUILT_IN_LOGOS.map(({ slug, name, aliases }) => ({ id: `si:${slug}`, name, aliases })),
    ...Object.entries(PACKS).flatMap(([pack, brands]) =>
      brands.map(([domain, name, , aliases = []]) => ({ id: `${pack}:${domain}`, name, aliases })),
    ),
  ];

  test("no brand is in two places, and no two brands share an accepted answer", () => {
    const owners = new Map<string, string>();
    const clashes: string[] = [];
    for (const { id, name, aliases } of entries) {
      for (const key of new Set([name, ...aliases].flatMap(answerKeys))) {
        const owner = owners.get(key);
        if (owner && owner !== id) clashes.push(`${key}: ${owner} / ${id}`);
        owners.set(key, id);
      }
    }
    expect(clashes).toEqual([]);
  });
});
