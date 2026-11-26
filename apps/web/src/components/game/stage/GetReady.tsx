"use client";

import { useCountdown } from "@logo-guessr/client";
import { DIFFICULTY_LABELS } from "@logo-guessr/shared";
import { useRoom } from "../RoomContext";

export function GetReady() {
  const { room } = useRoom();
  const { seconds } = useCountdown(room.timer);
  const { rounds, guessTime, difficulty } = room.settings;

  return (
    <div className="space-y-4 text-center">
      <p className="text-sm font-bold tracking-[0.2em] text-white/50 uppercase">Get ready</p>
      <p key={seconds} className="animate-pop-in font-display text-8xl font-black text-lime sm:text-9xl">
        {Math.max(seconds, 1)}
      </p>
      <p className="text-white/70">
        {rounds} logos · {guessTime}s each · {DIFFICULTY_LABELS[difficulty]}
      </p>
      <p className="text-sm text-white/50">Type the brand name in the chat. Spelling counts, punctuation doesn't.</p>
    </div>
  );
}
