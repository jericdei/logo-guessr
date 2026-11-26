/**
 * Downloads logo packs from Logo.dev into custom-logos/<pack>/ and writes custom-logos/<pack>.json
 * for the server to load. Packs cover brands Simple Icons doesn't carry.
 *
 *   LOGO_DEV_TOKEN=pk_… bun scripts/fetch-logos.ts            # every pack
 *   LOGO_DEV_TOKEN=pk_… bun scripts/fetch-logos.ts ph         # just one
 *
 * Get a free publishable key (pk_…) at https://logo.dev. Logos are looked up by the brand's
 * website domain; add a row below and re-run to grow a pack. Brands Logo.dev doesn't know are
 * skipped and listed at the end. Already-downloaded files are kept unless you pass --refresh.
 */
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PACKS } from "./packs";

const ROOT = join(import.meta.dirname, "../custom-logos");
const SIZE = 512;

const token = process.env.LOGO_DEV_TOKEN;
if (!token) {
  console.error("Set LOGO_DEV_TOKEN to your Logo.dev publishable key (pk_…). Get one free at https://logo.dev");
  process.exit(1);
}
const refresh = process.argv.includes("--refresh");
const requested = process.argv.slice(2).filter((arg) => !arg.startsWith("--"));
const unknown = requested.filter((pack) => !(pack in PACKS));
if (unknown.length) {
  console.error(`Unknown pack(s): ${unknown.join(", ")}. Available: ${Object.keys(PACKS).join(", ")}`);
  process.exit(1);
}

for (const pack of requested.length ? requested : Object.keys(PACKS)) {
  mkdirSync(join(ROOT, pack), { recursive: true });
  const manifest: object[] = [];
  const missing: string[] = [];

  for (const [domain, name, category, aliases = []] of PACKS[pack]!) {
    const file = `${pack}/${domain.replaceAll(".", "-")}.png`;
    const path = join(ROOT, file);
    if (refresh || !existsSync(path)) {
      // fallback=404: don't hand us a generated monogram for brands Logo.dev doesn't know.
      const res = await fetch(`https://img.logo.dev/${domain}?token=${token}&size=${SIZE}&format=png&fallback=404`);
      if (!res.ok) {
        missing.push(`${name} (${domain}): HTTP ${res.status}`);
        continue;
      }
      writeFileSync(path, Buffer.from(await res.arrayBuffer()));
      console.log(`✓ ${pack}: ${name}`);
    }
    manifest.push({
      file,
      name,
      ...(aliases.length ? { aliases } : {}),
      category,
      source: `https://logo.dev (${domain})`,
    });
  }

  writeFileSync(join(ROOT, `${pack}.json`), `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(`\n${pack}: ${manifest.length} logos in ${pack}.json`);
  if (missing.length) console.log(`Skipped:\n  ${missing.join("\n  ")}`);
}
