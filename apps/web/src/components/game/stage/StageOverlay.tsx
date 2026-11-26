"use client";

import type { ReactNode } from "react";
import { useRoom } from "../RoomContext";
import { GetReady } from "./GetReady";
import { LobbyPanel } from "./LobbyPanel";
import { Podium } from "./Podium";

/** Whatever covers the board outside of rounds. During and between rounds the logo stays visible. */
export function StageOverlay() {
  const { room } = useRoom();
  const content = {
    lobby: <LobbyPanel />,
    starting: <GetReady />,
    guessing: null,
    reveal: null,
    gameEnd: <Podium />,
  }[room.phase];

  return content && <Overlay key={room.phase}>{content}</Overlay>;
}

function Overlay({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 overflow-y-auto rounded-3xl bg-gradient-to-br from-night-900/95 via-night-800/95 to-electric/60">
      <div className="grid min-h-full place-items-center p-4 sm:p-6">
        <div className="w-full animate-pop-in">{children}</div>
      </div>
    </div>
  );
}
