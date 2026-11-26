"use client";

import {
  DIFFICULTIES,
  DIFFICULTY_LABELS,
  LIMITS,
  LOGO_CATEGORIES,
  type LogoCategory,
  MIN_PLAYERS_TO_START,
  type RoomSettings,
} from "@logo-guessr/shared";
import { Play } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/cn";
import { range } from "@/lib/range";
import { CopyInvite } from "../CopyInvite";
import { useRoom } from "../RoomContext";

type NumericSetting = keyof Pick<RoomSettings, "rounds" | "guessTime" | "maxPlayers" | "hints">;

const NUMERIC_SETTINGS: { key: NumericSetting; label: string; options: number[]; format?: (n: number) => string }[] = [
  { key: "rounds", label: "Logos", options: [3, 5, 10, 15, 20, 25, 30] },
  {
    key: "guessTime",
    label: "Time each",
    options: range(LIMITS.guessTime.min, LIMITS.guessTime.max, 10),
    format: (n) => `${n}s`,
  },
  { key: "hints", label: "Hints", options: range(LIMITS.hints.min, LIMITS.hints.max) },
  { key: "maxPlayers", label: "Players", options: range(LIMITS.maxPlayers.min, LIMITS.maxPlayers.max) },
];

const DIFFICULTY_HINTS: Record<RoomSettings["difficulty"], string> = {
  easy: "About half of each logo is erased.",
  medium: "Most of each logo is erased.",
  hard: "Four fifths erased. Good luck.",
};

export function LobbyPanel() {
  const { room, isHost, send } = useRoom();
  const { settings } = room;
  const update = (patch: Partial<RoomSettings>) => send({ type: "settings", settings: patch });
  const canStart = room.players.length >= MIN_PLAYERS_TO_START;

  const toggleCategory = (id: LogoCategory) => {
    const on = settings.categories.includes(id);
    if (on && settings.categories.length === 1) return; // Keep at least one.
    update({ categories: on ? settings.categories.filter((c) => c !== id) : [...settings.categories, id] });
  };

  return (
    <div className="mx-auto max-w-xl space-y-3 sm:space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-extrabold sm:text-3xl">Lobby</h2>
          <p className="text-sm text-white/60">
            {isHost ? "You're the host. Tweak the rules and kick things off." : "The host is setting things up…"}
          </p>
        </div>
        <CopyInvite code={room.code} label={`Invite · ${room.code}`} />
      </div>

      <fieldset disabled={!isHost} className="space-y-3 sm:space-y-4">
        <div className="grid grid-cols-4 gap-2 sm:gap-3">
          {NUMERIC_SETTINGS.map(({ key, label, options, format = String }) => (
            <label key={key} className="space-y-1">
              <FieldLabel>{label}</FieldLabel>
              <select
                value={settings[key]}
                onChange={(e) => update({ [key]: Number(e.target.value) })}
                className="h-10 w-full cursor-pointer rounded-xl border border-white/10 bg-night-800 px-2 font-semibold outline-none focus:border-lime/60 disabled:cursor-default disabled:opacity-70 sm:h-11 sm:rounded-2xl sm:px-3"
              >
                {options.map((option) => (
                  <option key={option} value={option}>
                    {format(option)}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>

        <div className="space-y-1">
          <FieldLabel>Eraser</FieldLabel>
          <div className="grid grid-cols-3 gap-1 rounded-2xl bg-night-800 p-1 ring-1 ring-white/10">
            {DIFFICULTIES.map((difficulty) => (
              <button
                key={difficulty}
                type="button"
                aria-pressed={settings.difficulty === difficulty}
                onClick={() => update({ difficulty })}
                className={cn(
                  "h-9 cursor-pointer rounded-xl font-display font-bold transition disabled:cursor-default",
                  settings.difficulty === difficulty
                    ? "bg-lime text-night-950"
                    : "text-white/60 enabled:hover:bg-white/10",
                )}
              >
                {DIFFICULTY_LABELS[difficulty]}
              </button>
            ))}
          </div>
          <p className="text-xs text-white/50">{DIFFICULTY_HINTS[settings.difficulty]}</p>
        </div>

        <div className="space-y-1.5">
          <FieldLabel>Categories</FieldLabel>
          <div className="flex flex-wrap gap-1.5">
            {LOGO_CATEGORIES.map(({ id, label, emoji }) => {
              const on = settings.categories.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleCategory(id)}
                  className={cn(
                    "flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3 text-sm font-semibold ring-1 transition disabled:cursor-default",
                    on
                      ? "bg-lime/15 text-lime ring-lime/50"
                      : "bg-white/5 text-white/50 ring-white/10 enabled:hover:bg-white/10",
                  )}
                >
                  <span aria-hidden>{emoji}</span>
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        <label className="flex cursor-pointer items-center gap-3">
          <input
            type="checkbox"
            checked={settings.colors}
            onChange={(e) => update({ colors: e.target.checked })}
            className="peer sr-only"
          />
          <span
            className={cn(
              "relative h-6 w-11 shrink-0 rounded-full bg-white/15 transition peer-checked:bg-lime",
              "after:absolute after:top-1 after:left-1 after:size-4 after:rounded-full after:bg-white after:transition peer-checked:after:translate-x-5",
            )}
          />
          <span className="text-sm text-white/80">
            Brand colors <span className="text-white/40">(off = every logo in plain ink, much harder)</span>
          </span>
        </label>
      </fieldset>

      {isHost ? (
        <Button size="lg" className="w-full" disabled={!canStart} onClick={() => send({ type: "start" })}>
          <Play className="size-5 fill-current" />
          {room.players.length === 1 ? "Start solo (invite friends to compete)" : "Start game"}
        </Button>
      ) : (
        <p className="rounded-2xl bg-white/5 py-4 text-center text-white/60">Waiting for the host to start…</p>
      )}
    </div>
  );
}

function FieldLabel({ children }: { children: ReactNode }) {
  return (
    <span className="block text-[11px] font-semibold tracking-wide text-white/50 uppercase sm:text-xs">{children}</span>
  );
}
