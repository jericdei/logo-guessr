import { config } from "./config";
import { openDatabase } from "./db/database";
import { createResultsRepository } from "./db/results";
import { RoomManager } from "./game/RoomManager";
import { json, preflight } from "./http";
import { loadCustomLogos } from "./logos/custom";
import { createRoundPreparer } from "./logos/deck";
import { loadBuiltInLogos } from "./logos/simpleIcons";
import { createSocketData, createSocketHandlers } from "./socket";

const builtIn = loadBuiltInLogos();
if (builtIn.missing.length > 0) console.warn(`⚠️  not in Simple Icons anymore: ${builtIn.missing.join(", ")}`);
const custom = loadCustomLogos(config.customLogosDir);
const logos = [...builtIn.logos, ...custom];
console.log(`🖼️  ${builtIn.logos.length} built-in logos, ${custom.length} custom`);

const db = openDatabase(config.databasePath);
const results = createResultsRepository(db);
const rooms = new RoomManager({
  prepareRound: createRoundPreparer(logos),
  onGameEnd: (code, standings) => results.saveGame(code, standings),
});

const server = Bun.serve({
  port: config.port,
  routes: {
    "/api/health": () => json({ ok: true }),
    "/api/leaderboard": { GET: () => json(results.leaderboard()) },
    "/api/rooms": { POST: () => json({ code: rooms.create(true).code }) },
    "/api/rooms/quick": { POST: () => json({ code: rooms.findOrCreatePublic().code }) },
    "/api/rooms/:code": {
      GET: (req) => {
        const room = rooms.get(req.params.code);
        return room ? json(room.summary()) : json({ error: "Room not found" }, 404);
      },
    },
  },
  fetch(req, server) {
    if (req.method === "OPTIONS") return preflight();
    if (new URL(req.url).pathname === "/ws") {
      return server.upgrade(req, { data: createSocketData() }) ? undefined : json({ error: "Upgrade failed" }, 400);
    }
    return json({ error: "Not found" }, 404);
  },
  websocket: createSocketHandlers(rooms),
});

console.log(`🔎 logo-guessr server listening on ${server.url}`);

let shuttingDown = false;
function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`${signal}: shutting down`);
  rooms.dispose();
  server.stop(true);
  db.close();
  process.exit(0);
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
