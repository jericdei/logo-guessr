"use client";

import { useCountdown } from "@logo-guessr/client";
import { AvatarBadge } from "@/components/ui/AvatarBadge";
import { cn } from "@/lib/cn";
import { useRanking, useRoom } from "../RoomContext";
import { Confetti } from "./Confetti";

/** Visual order on the podium: 2nd, 1st, 3rd. */
const PODIUM_SLOTS = [
  { place: 1, height: "h-24", tint: "from-slate-300 to-slate-500" },
  { place: 0, height: "h-36", tint: "from-yellow-300 to-amber-500" },
  { place: 2, height: "h-16", tint: "from-orange-300 to-orange-700" },
];

export function Podium() {
  const { room } = useRoom();
  const ranking = useRanking();
  const { seconds } = useCountdown(room.timer);

  return (
    <div className="relative mx-auto max-w-lg space-y-6 text-center">
      <Confetti />
      <h2 className="font-display text-4xl font-extrabold">🏆 Game over!</h2>

      <div className="flex items-end justify-center gap-3">
        {PODIUM_SLOTS.map(({ place, height, tint }) => {
          const entry = ranking[place];
          if (!entry) return null;
          return (
            <div
              key={entry.player.id}
              className="flex w-28 animate-pop-in flex-col items-center gap-2"
              style={{ animationDelay: `${(2 - place) * 200}ms` }}
            >
              <AvatarBadge
                avatar={entry.player.avatar}
                size={place === 0 ? "lg" : "md"}
                className={cn(place === 0 && "animate-wiggle")}
              />
              <p className="w-full truncate font-semibold">{entry.player.name}</p>
              <p className="text-sm text-white/60">{entry.player.score.toLocaleString()} pts</p>
              <div
                className={cn(
                  "grid w-full place-items-start justify-center rounded-t-2xl bg-gradient-to-b pt-2 font-display text-3xl font-black text-night-950/70",
                  height,
                  tint,
                )}
              >
                {entry.rank}
              </div>
            </div>
          );
        })}
      </div>

      {ranking.length > 3 && (
        <ol className="space-y-1 text-left">
          {ranking.slice(3).map(({ player, rank }) => (
            <li key={player.id} className="flex justify-between rounded-xl bg-white/5 px-4 py-2 text-sm">
              <span>
                #{rank} {player.name}
              </span>
              <span className="text-white/60">{player.score.toLocaleString()} pts</span>
            </li>
          ))}
        </ol>
      )}

      <p className="text-sm text-white/50">Back to the lobby in {seconds}s</p>
    </div>
  );
}
