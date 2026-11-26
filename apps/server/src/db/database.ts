import { Database } from "bun:sqlite";

/** Append-only. Each entry runs once, tracked via `PRAGMA user_version`. */
const MIGRATIONS = [
  `
  CREATE TABLE games (
    id          INTEGER PRIMARY KEY,
    room_code   TEXT NOT NULL,
    finished_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE game_players (
    game_id INTEGER NOT NULL REFERENCES games(id) ON DELETE CASCADE,
    name    TEXT NOT NULL COLLATE NOCASE,
    score   INTEGER NOT NULL,
    rank    INTEGER NOT NULL
  );
  CREATE INDEX game_players_name ON game_players(name);
  `,
];

export function openDatabase(path: string): Database {
  const db = new Database(path, { create: true, strict: true });
  db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
  migrate(db);
  return db;
}

function migrate(db: Database): void {
  const { user_version } = db.query("PRAGMA user_version").get() as { user_version: number };
  MIGRATIONS.slice(user_version).forEach((sql, i) => {
    db.transaction(() => {
      db.exec(sql);
      db.exec(`PRAGMA user_version = ${user_version + i + 1}`);
    })();
  });
}
