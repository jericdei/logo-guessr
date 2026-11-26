"use client";

import type { LogoFrame } from "@logo-guessr/shared";
import { Eraser } from "lucide-react";
import { cn } from "@/lib/cn";
import { useRoom } from "./RoomContext";

/**
 * The logo being guessed. The server sends finished images with the erased parts burned in,
 * so this only swaps pictures: a new frame per hint, then the whole logo at the end.
 */
export function LogoBoard({ logo, className }: { logo: LogoFrame | null; className?: string }) {
  const { room } = useRoom();
  const hintsLeft = logo && !logo.complete ? logo.stages - 1 - logo.stage : 0;

  return (
    <div
      className={cn(
        "relative aspect-square w-full overflow-hidden rounded-3xl bg-white select-none",
        "shadow-[0_0_0_4px_rgba(255,255,255,0.08),0_30px_80px_-20px_rgba(124,92,255,0.5)]",
        className,
      )}
    >
      {logo ? (
        // biome-ignore lint/performance/noImgElement: a server-rendered data URL, nothing for next/image to optimize
        <img
          key={logo.image}
          src={logo.image}
          alt={logo.complete ? `The ${room.answer ?? ""} logo` : "A partly erased logo"}
          draggable={false}
          className="size-full animate-fade-in object-contain [-webkit-touch-callout:none]"
        />
      ) : (
        <div
          aria-hidden
          className="grid size-full place-items-center bg-[radial-gradient(#e5e7eb_1px,transparent_1px)] [background-size:18px_18px]"
        >
          <span className="font-display text-[9rem] font-black text-night-900/10">?</span>
        </div>
      )}

      {room.phase === "guessing" && logo && !logo.complete && logo.stages > 1 && (
        <span className="absolute bottom-2 left-1/2 flex -translate-x-1/2 items-center gap-1.5 rounded-full bg-night-950/80 px-3 py-1 text-xs font-semibold text-white/80 backdrop-blur-sm sm:bottom-3 sm:text-sm">
          <Eraser className="size-3.5 sm:size-4" />
          {hintsLeft > 0 ? `${hintsLeft} hint${hintsLeft === 1 ? "" : "s"} left` : "No more hints"}
        </span>
      )}

      {room.phase === "reveal" && room.lastRound && <RevealBanner answer={room.lastRound.answer} />}
    </div>
  );
}

function RevealBanner({ answer }: { answer: string }) {
  const { room } = useRoom();
  const guessers = Object.keys(room.lastRound?.deltas ?? {}).length;
  const total = room.players.length;

  return (
    <div className="absolute inset-x-2 bottom-2 animate-pop-in rounded-2xl bg-night-950/90 px-4 py-2.5 text-center shadow-xl ring-1 ring-white/10 backdrop-blur-sm sm:inset-x-4 sm:bottom-4 sm:py-3">
      <p className="text-[10px] font-bold tracking-[0.2em] text-white/50 uppercase sm:text-xs">It was</p>
      <p className="font-display text-2xl leading-tight font-extrabold text-lime sm:text-4xl">{answer}</p>
      <p className="text-xs text-white/60 sm:text-sm">
        {guessers === 0
          ? "Nobody got it 😬"
          : guessers === total
            ? "Everyone got it! 🎉"
            : `${guessers} of ${total} got it`}
      </p>
    </div>
  );
}
