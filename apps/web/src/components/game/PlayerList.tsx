"use client";

import { LIMITS } from "@logo-guessr/shared";
import { Check, Crown, PenLine, UserX } from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { AvatarBadge } from "@/components/ui/AvatarBadge";
import { Panel } from "@/components/ui/Panel";
import { cn } from "@/lib/cn";
import { useRanking, useRoom } from "./RoomContext";

export function PlayerList({ className }: { className?: string }) {
  const { room, isHost, send } = useRoom();
  const [editing, setEditing] = useState(false);

  const kick = (id: string, name: string) => {
    if (window.confirm(`Kick ${name} from the room? They won't be able to rejoin.`)) {
      send({ type: "kick", playerId: id });
    }
  };
  const ranking = useRanking();
  /** Points from the round that just ended, shown while the answer is revealed. */
  const gained = (id: string) => room.lastRound?.deltas[id] ?? 0;

  return (
    <Panel className={cn("p-1.5 max-lg:landscape:overflow-y-auto lg:p-2", className)}>
      <ul className="flex gap-1.5 overflow-x-auto max-lg:landscape:flex-col lg:flex-col lg:gap-2 lg:overflow-visible">
        {ranking.map(({ player, rank }) => (
          <li
            key={player.id}
            className={cn(
              "flex shrink-0 animate-slide-up items-center gap-2 rounded-xl px-2 py-1.5 transition-colors lg:gap-3 lg:rounded-2xl lg:px-3 lg:py-2",
              player.hasGuessed ? "bg-emerald-400/15 ring-1 ring-emerald-400/40" : "bg-white/5",
              player.isAway && "opacity-50",
            )}
            title={player.isAway ? `${player.name} is away` : undefined}
          >
            <span className="hidden w-5 text-center font-display text-sm font-bold text-white/40 lg:inline">
              #{rank}
            </span>
            <div className="relative">
              <AvatarBadge avatar={player.avatar} size="sm" className="max-lg:size-8 max-lg:text-base" />
              {player.hasGuessed && (
                <Badge className="bg-emerald-500">
                  <Check className="size-3" />
                </Badge>
              )}
            </div>
            <div className="min-w-0 flex-1">
              {editing && player.id === room.selfId ? (
                <NameEditor name={player.name} onDone={() => setEditing(false)} />
              ) : (
                <p className="flex max-w-24 items-center gap-1 truncate text-sm font-semibold lg:max-w-none lg:text-base">
                  <span className="truncate">{player.name}</span>
                  {player.isHost && <Crown className="size-3.5 shrink-0 text-yellow-300" aria-label="Host" />}
                  {player.id === room.selfId && (
                    <button
                      type="button"
                      onClick={() => setEditing(true)}
                      title="Change your name"
                      aria-label="Change your name"
                      className="-m-1 shrink-0 cursor-pointer rounded-md p-1 text-white/40 transition hover:bg-white/10 hover:text-white"
                    >
                      <PenLine className="size-3.5" />
                    </button>
                  )}
                </p>
              )}
              <p className="text-xs text-white/50">
                {player.score.toLocaleString()} pts
                {gained(player.id) > 0 && <span className="font-bold text-emerald-300"> +{gained(player.id)}</span>}
                {player.id === room.selfId && <span className="text-lime"> · you</span>}
                {player.isAway && <span> · away</span>}
              </p>
            </div>
            {isHost && player.id !== room.selfId && (
              <button
                type="button"
                onClick={() => kick(player.id, player.name)}
                title={`Kick ${player.name}`}
                aria-label={`Kick ${player.name}`}
                className="-mr-1 grid size-7 shrink-0 cursor-pointer place-items-center rounded-lg text-white/40 transition hover:bg-rose-500/20 hover:text-rose-300"
              >
                <UserX className="size-4" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Inline rename: Enter or clicking away saves, Escape cancels. */
function NameEditor({ name, onDone }: { name: string; onDone: () => void }) {
  const { rename } = useRoom();
  const cancelled = useRef(false);

  return (
    <input
      // biome-ignore lint/a11y/noAutofocus: opened by an explicit click on the edit button
      autoFocus
      // Uncontrolled so room updates arriving while typing can't move the caret.
      defaultValue={name}
      onFocus={(e) => e.target.select()}
      onBlur={(e) => {
        if (!cancelled.current) rename(e.currentTarget.value);
        onDone();
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") {
          cancelled.current = true;
          onDone();
        }
      }}
      maxLength={LIMITS.nameLength}
      aria-label="Your name"
      enterKeyHint="done"
      className="h-7 w-28 rounded-lg border border-lime/50 bg-black/30 px-2 text-base font-semibold outline-none lg:w-full lg:text-sm"
    />
  );
}

function Badge({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "absolute -right-1.5 -bottom-1.5 grid size-5 place-items-center rounded-full ring-2 ring-night-900",
        className,
      )}
    >
      {children}
    </span>
  );
}
