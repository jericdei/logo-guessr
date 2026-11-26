"use client";

import type { LeaderboardEntry } from "@logo-guessr/client";
import { Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import { Panel, PanelTitle } from "@/components/ui/Panel";
import { api } from "@/lib/api";

const MEDALS = ["🥇", "🥈", "🥉"];

export function Leaderboard() {
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);

  useEffect(() => {
    api
      .leaderboard()
      .then(setEntries)
      .catch(() => setEntries([]));
  }, []);

  return (
    <Panel className="p-6">
      <PanelTitle className="mb-4 flex items-center gap-2">
        <Trophy className="size-4" /> Hall of fame
      </PanelTitle>
      {entries === null && <p className="text-white/40">Loading…</p>}
      {entries?.length === 0 && <p className="text-white/40">No games finished yet. Be the first legend!</p>}
      <ol className="space-y-2">
        {entries?.map((entry, i) => (
          <li key={entry.name} className="flex items-center gap-3 rounded-2xl bg-white/5 px-4 py-2.5">
            <span className="w-6 text-center font-display font-bold text-white/50">{MEDALS[i] ?? i + 1}</span>
            <span className="flex-1 truncate font-semibold">{entry.name}</span>
            <span className="text-right text-sm leading-tight">
              <span className="block font-bold text-white/90">{entry.totalScore.toLocaleString()} pts</span>
              <span className="text-xs text-white/50">
                {entry.wins} {entry.wins === 1 ? "win" : "wins"}
              </span>
            </span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}
