# logo-guessr

A real-time multiplayer logo guessing game. Everyone sees the same famous logo with chunks rubbed out by an eraser,
and races to type the brand in chat. As the clock runs down the eraser marks fade and letters of the name appear.

Built on the same architecture as [doodle](../doodle): an authoritative Bun WebSocket server, a Next.js web app, and
shared protocol/client packages.

## Stack

| Layer    | Tech                                                                      |
| -------- | ------------------------------------------------------------------------- |
| Monorepo | Turborepo + Bun workspaces                                                |
| Server   | Bun (`Bun.serve` HTTP routes + native WebSockets)                         |
| Logos    | [Simple Icons](https://simpleicons.org) (CC0 SVG data) + your own files   |
| Render   | [resvg](https://github.com/thx/resvg-js) (SVG → PNG, off the main thread) |
| Storage  | SQLite via `bun:sqlite` (game results for the leaderboard)                |
| Web      | Next.js 16 (App Router), React 19, Tailwind CSS 4                         |
| Shared   | TypeScript types + Zod schemas for the wire protocol                      |
| Tooling  | TypeScript (strict), Biome (lint + format), `bun test`                    |

## Getting started

```bash
bun install
bun run dev        # server on :4000, web on :3000
```

Open http://localhost:3000. You can play solo, or open a second browser window to play against yourself.

| Script              | What it does                                  |
| ------------------- | --------------------------------------------- |
| `bun run dev`       | Run every app in watch mode                   |
| `bun run build`     | Production build                              |
| `bun run typecheck` | `tsc` across all packages                     |
| `bun run test`      | Unit tests (game logic, eraser, logo sources) |
| `bun run lint`      | Biome lint + format check                     |
| `bun run format`    | Biome auto-fix                                |

To eyeball how hard the eraser is, render a contact sheet (each row: start of round → each hint → reveal):

```bash
cd apps/server && bun src/logos/preview.ts hard 8 preview.png        # or easy / medium, --mono, --category=cars
```

### Configuration

| Variable                 | App    | Default                                         |
| ------------------------ | ------ | ----------------------------------------------- |
| `PORT`                   | server | `4000`                                          |
| `DATABASE_PATH`          | server | `logo-guessr.sqlite`                            |
| `CORS_ORIGIN`            | server | `*`                                             |
| `CUSTOM_LOGOS_DIR`       | server | `apps/server/custom-logos`                      |
| `NEXT_PUBLIC_SERVER_URL` | web    | dev: `http://localhost:4000`, prod: same origin |

## Logos

About 370 well-known brands come built in, picked by hand from Simple Icons and grouped into categories the host can
mix (food & shops, cars, tech, apps, gaming, fashion & sport, travel & money, Pinoy brands, and dev tools for the nerds). The list,
with the accepted alternative answers, is in [apps/server/src/logos/catalog.ts](apps/server/src/logos/catalog.ts).

Two more packs come from [Logo.dev](https://logo.dev): Philippine brands (Jollibee, Mang Inasal, GCash, Globe, BDO, …)
and ~100 household names Simple Icons doesn't carry (Pepsi, Amazon, Microsoft, Lego, Disney, Mercedes-Benz, …). Fetch
them once with a free Logo.dev key: `cd apps/server && LOGO_DEV_TOKEN=pk_… bun scripts/fetch-logos.ts` (lists in
[scripts/packs.ts](apps/server/scripts/packs.ts)).

For anything else, add **custom logos**: drop SVG/PNG files and a `logos.json` into
[apps/server/custom-logos](apps/server/custom-logos/README.md), which also lists good places to find logo files.

Logos are trademarks of their owners. Using them in a game among friends is fine; check before running anything
commercial.

## Layout

```
apps/
  server/src/
    index.ts            Composition root: loads logos, wires DB, rooms, HTTP routes and sockets
    socket.ts           WebSocket adapter: parses messages, routes them to rooms
    db/                 SQLite: migrations, results repository (leaderboard)
    game/
      Room.ts           The game state machine (transport-agnostic, unit-tested)
      RoomManager.ts    Room lookup, creation and matchmaking
      scoring.ts        Pure scoring rules
      text.ts           Answer matching, close-guess detection, name masking
    logos/
      catalog.ts        The built-in brand list (Simple Icons slugs, answers, aliases, categories)
      simpleIcons.ts    Turns the catalog into drawable logos
      custom.ts         Loads your own logos from a folder
      eraser.ts         Plans the eraser strokes and how they fade per hint (pure, unit-tested)
      render.ts         resvg: ink maps and the PNG frames players see
      deck.ts           Picks an unseen logo for a room and renders all its frames
  web/src/
    app/                Next.js routes (`/`, `/room/[code]`, `/leaderboard`)
    components/
      ui/               Design-system primitives (Button, Panel, Input, …)
      home/             Landing page
      game/             In-game screen; `LogoBoard` shows the logo, `stage/` holds the overlays
packages/
  shared/src/           Protocol schemas, shared types and game constants
  client/src/           Platform-agnostic client: useRoomConnection, RoomContext, useGameEvents
```

## How it works

**The server is authoritative.** Clients send _intents_ (`chat`, `settings`, `start`, …), validated with the Zod
schemas in `@logo-guessr/shared`. The `Room` decides what happens and replies with:

- `state`: a full `RoomSnapshot` **tailored per player** (players who haven't guessed get a masked name).
- `logo`: the image on the board, sent separately because it's large and changes only a few times per round.
- `chat`: a single chat/system message.

**Round lifecycle:** `lobby → starting → guessing → reveal → guessing → … → gameEnd → lobby`. Every phase transition
goes through `Room.setPhase`, which cancels pending timers first, so stale timeouts can't fire into the wrong phase.

**The eraser can't be cheated.** Logos are rasterized on the server with the erased parts already burned into the
PNG, so there's no hidden layer to remove in dev tools. For each round the server:

1. renders a coarse ink map of the logo (which pixels are logo, which are background),
2. plans eraser strokes that start on visible ink until the difficulty's share is hidden (45% / 62% / 80%),
3. works out how many strokes to keep at each hint so the hidden share shrinks evenly,
4. renders one PNG per stage plus the untouched logo, all in parallel on resvg's worker threads.

The next round is rendered while the current one plays, so moving on is instant. If rendering is slow the room simply
waits for it; if it keeps failing the room goes back to the lobby.

**Matching answers:** guesses are compared with case, accents, spaces and punctuation stripped, so "coca cola",
"Coca-Cola" and "COCACOLA" all count, plus a few aliases per brand ("coke", "vw", "twitter" for X). A guess one typo
away gets a private "really close!" nudge.

**Scoring:** faster guesses earn more (100–500 points), and the first player to get it gets a 50 point bonus. Players
who got it chat privately so they can't leak the answer. Solo games don't count towards the leaderboard.

## Deployment

Ships as Docker images with a `docker-compose.yml`. See [DEPLOY.md](DEPLOY.md) for Dokploy step-by-step.

## Conventions

- Shared contract first: change `packages/shared` and the apps get type errors where they need updating.
- Keep game rules pure and in `apps/server/src/game`; `Room` talks to players only through a `send` callback and gets
  its logos from an injected `prepareRound`, so it's testable without sockets or images (see `Room.test.ts`).
- Biome deviations from `recommended` are documented inline in `biome.jsonc`.
