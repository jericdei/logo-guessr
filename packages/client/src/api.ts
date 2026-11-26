export interface LeaderboardEntry {
  name: string;
  wins: number;
  games: number;
  totalScore: number;
}

/** REST client for the game server. `baseUrl` is empty for same-origin (web behind a proxy). */
export function createApi(baseUrl: string) {
  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(`${baseUrl}${path}`, init);
    if (!response.ok) throw new Error(`Request to ${path} failed (${response.status})`);
    return response.json() as Promise<T>;
  }

  return {
    createRoom: () => request<{ code: string }>("/api/rooms", { method: "POST" }),
    quickPlay: () => request<{ code: string }>("/api/rooms/quick", { method: "POST" }),
    leaderboard: () => request<LeaderboardEntry[]>("/api/leaderboard"),
  };
}

export type Api = ReturnType<typeof createApi>;
