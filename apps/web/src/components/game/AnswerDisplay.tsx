"use client";

import { cn } from "@/lib/cn";
import { useRoom } from "./RoomContext";

const STATUS: Partial<Record<string, string>> = {
  lobby: "Hanging out in the lobby",
  starting: "Get ready…",
  gameEnd: "Game over!",
};

/** The brand name as blanks (with hinted letters), or the full name once you know it. */
export function AnswerDisplay() {
  const { room, self } = useRoom();

  if (!room.answer) {
    return (
      <p className="text-center font-display text-sm font-bold text-white/70 sm:text-lg">{STATUS[room.phase] ?? ""}</p>
    );
  }

  const revealed = self.hasGuessed || room.phase === "reveal";
  const label = room.phase === "reveal" ? "It was" : self.hasGuessed ? "You got it" : "Name the brand";
  const letterCount = room.answer.replace(/[^\p{L}\p{N}_]/gu, "").length;

  return (
    <div className="flex flex-col items-center gap-1 sm:gap-1.5">
      <span className="text-[10px] font-bold tracking-[0.2em] text-white/40 uppercase sm:text-[11px]">
        {label} · {letterCount} letters
      </span>
      <div className="flex flex-wrap justify-center gap-x-2 gap-y-1 sm:gap-x-3">
        {room.answer.split(" ").map((part, wordIndex) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: word parts are positional
          <div key={wordIndex} className="flex gap-0.5 sm:gap-1">
            {[...part].map((char, i) => (
              <span
                // biome-ignore lint/suspicious/noArrayIndexKey: letters are positional
                key={i}
                className={cn(
                  "grid h-7 w-5 place-items-center rounded-md font-display text-base font-extrabold uppercase sm:h-9 sm:w-8 sm:rounded-lg sm:text-xl",
                  char === "_" ? "border-b-4 border-white/30 bg-white/5" : "bg-lime/90 text-night-950",
                  revealed && "bg-lime text-night-950",
                )}
              >
                {char === "_" ? "" : char}
              </span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
