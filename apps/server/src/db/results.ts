import type { Database } from "bun:sqlite";
import type { Standing } from "../game/Room";

export interface LeaderboardEntry {
  name: string;
  wins: number;
  games: number;
  totalScore: number;
}

export function createResultsRepository(db: Database) {
  const insertGame = db.query<{ id: number }, [string]>("INSERT INTO games (room_code) VALUES (?) RETURNING id");
  const insertPlayer = db.prepare("INSERT INTO game_players (game_id, name, score, rank) VALUES (?, ?, ?, ?)");
  const topPlayers = db.query<LeaderboardEntry, [number]>(
    `SELECT name,
            SUM(rank = 1) AS wins,
            COUNT(*)      AS games,
            SUM(score)    AS totalScore
     FROM game_players
     GROUP BY name
     ORDER BY totalScore DESC, wins DESC
     LIMIT ?`,
  );

  return {
    saveGame: db.transaction((roomCode: string, standings: Standing[]) => {
      const game = insertGame.get(roomCode);
      if (!game) throw new Error("Failed to record game");
      for (const s of standings) insertPlayer.run(game.id, s.name, s.score, s.rank);
    }),
    leaderboard: (limit = 10) => topPlayers.all(limit),
  };
}
