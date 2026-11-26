"use client";

import { LIVE_REACTIONS } from "@logo-guessr/shared";
import { cn } from "@/lib/cn";
import { useRoom } from "./RoomContext";

/** Whether the live reaction bar is shown: while a logo is on the board. */
export function useShowLiveReactions(): boolean {
  const { room } = useRoom();
  return room.phase === "guessing" || room.phase === "reveal";
}

/**
 * Live-stream style reactions: tap as often as you like and each emoji floats up over the
 * logo for everyone. Sits below the board so it never covers the logo.
 */
export function LiveReactionBar({ className }: { className?: string }) {
  const { send } = useRoom();
  if (!useShowLiveReactions()) return null;

  return (
    <div className={cn("flex shrink-0 justify-center", className)}>
      <div className="flex max-w-full gap-0.5 overflow-x-auto rounded-full bg-night-900/90 p-1 shadow-lg ring-1 ring-white/10 [scrollbar-width:none]">
        {LIVE_REACTIONS.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => send({ type: "liveReact", emoji })}
            aria-label={`React ${emoji}`}
            className="grid size-8 shrink-0 cursor-pointer touch-manipulation place-items-center rounded-full text-lg transition select-none hover:scale-115 hover:bg-white/10 active:scale-90 sm:size-9 sm:text-xl"
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
