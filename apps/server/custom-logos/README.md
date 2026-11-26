# Custom logos

Simple Icons (the built-in source) doesn't carry every brand: Pepsi, Amazon, Microsoft, Lego,
Disney, Jollibee and many more were never added or were removed at the brand's request. Add them
here.

1. Drop image files in this folder (subfolders are fine): SVG (best), PNG or JPEG. Transparent
   backgrounds look best, but plain white backgrounds work too.
2. Create `logos.json` next to them (copy `logos.example.json`). Every `*.json` file here is loaded
   (except `*.example.json`), so you can keep packs separate:

```json
[
  { "file": "pepsi.svg", "name": "Pepsi", "category": "food" },
  { "file": "jollibee.png", "name": "Jollibee", "aliases": ["jollibee ph"], "category": "food" },
  { "file": "white-logo.svg", "name": "Some Brand", "category": "tech", "background": "#111111" }
]
```

- `name` is the answer players type. Punctuation, spacing and accents never matter.
- `aliases` are other accepted answers.
- `category` is one of `food`, `cars`, `tech`, `apps`, `games`, `style`, `travel`, `ph`, `niche`.
- `source` (optional) records where the file came from.
- `background` is the board color behind the logo (default white). Use a dark one for white logos.

## Included packs (Logo.dev)

Two packs are fetched from [Logo.dev](https://logo.dev) by
[scripts/fetch-logos.ts](../scripts/fetch-logos.ts), with the brand lists in
[scripts/packs.ts](../scripts/packs.ts):

- `ph` (`ph.json`, `ph/`): Philippine brands (Jollibee, Mang Inasal, Globe, GCash, BDO, …) in the
  "Pinoy brands 🇵🇭" category.
- `famous` (`famous.json`, `famous/`): household names Simple Icons doesn't carry (Pepsi, Amazon,
  Microsoft, Lego, Disney, Mercedes-Benz, Louis Vuitton, …), mixed into the regular categories.

To add brands, add a row (website domain, answer, category, aliases) to `packs.ts` and re-run with
your free Logo.dev key:

```bash
cd apps/server && LOGO_DEV_TOKEN=pk_… bun scripts/fetch-logos.ts          # all packs
cd apps/server && LOGO_DEV_TOKEN=pk_… bun scripts/fetch-logos.ts famous   # one pack
```

Logo.dev's free tier asks for attribution ("Logos provided by Logo.dev"), which the home page shows.

Restart the server to pick up changes. Set `CUSTOM_LOGOS_DIR` to load them from somewhere else
(e.g. a mounted volume in Docker).

## Where to find logo files

- **Wikimedia Commons** (commons.wikimedia.org): SVGs of most big brands. Search "<brand> logo svg".
  Check each file's license notice.
- **svgl** (svgl.app) and **gilbarbara/logos** (github.com/gilbarbara/logos): free SVG logos,
  mostly tech brands.
- **Brandfetch** (brandfetch.com) and **Logo.dev** (logo.dev): logo APIs with free tiers (an API key
  and attribution are required). Handy for fetching many logos at once by domain.

Logos are trademarks of their owners. Fine for a game with friends; ask before running anything
commercial with them.
