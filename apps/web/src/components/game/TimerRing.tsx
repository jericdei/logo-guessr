"use client";

import { useCountdown } from "@logo-guessr/client";
import { cn } from "@/lib/cn";
import { useRoom } from "./RoomContext";

const RADIUS = 24;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;
const URGENT_SECONDS = 10;

export function TimerRing() {
  const { room } = useRoom();
  const { seconds, progress } = useCountdown(room.timer);
  const urgent = room.phase === "guessing" && seconds <= URGENT_SECONDS;

  return (
    <div className={cn("relative size-11 shrink-0 sm:size-14", urgent && "animate-pulse")}>
      <svg aria-hidden="true" viewBox="0 0 56 56" className="size-full -rotate-90">
        <circle cx="28" cy="28" r={RADIUS} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="5" />
        <circle
          cx="28"
          cy="28"
          r={RADIUS}
          fill="none"
          stroke={urgent ? "var(--color-hot)" : "var(--color-lime)"}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
          className="transition-[stroke-dashoffset] duration-1000 ease-linear"
        />
      </svg>
      <span
        className={cn(
          "absolute inset-0 grid place-items-center font-display text-base font-bold sm:text-lg",
          urgent && "text-hot",
        )}
      >
        {room.timer ? seconds : "∞"}
      </span>
    </div>
  );
}
