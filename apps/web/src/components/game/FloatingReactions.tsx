"use client";

import type { FloatingEmoji } from "@logo-guessr/client";
import type { CSSProperties } from "react";

/** Stable pseudo-random number in [0, 1) from an id, so a float keeps its lane across renders. */
function seeded(id: string, salt: number): number {
  let hash = salt;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return ((hash >>> 0) % 1000) / 1000;
}

/** Live reactions drifting up over the board. Never catches taps. */
export function FloatingReactions({ floats }: { floats: FloatingEmoji[] }) {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 z-20 overflow-hidden rounded-3xl [container-type:size]"
    >
      {floats.map(({ id, emoji }) => (
        <span
          key={id}
          className="absolute bottom-0 animate-float-up text-3xl will-change-transform sm:text-4xl"
          style={
            {
              left: `${10 + seeded(id, 7) * 75}%`,
              "--drift": `${(seeded(id, 13) - 0.5) * 80}px`,
            } as CSSProperties
          }
        >
          {emoji}
        </span>
      ))}
    </div>
  );
}
