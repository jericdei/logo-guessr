"use client";

import type { FloatingEmoji } from "@logo-guessr/client";
import type { ChatMessage, LogoFrame, MessageReactions } from "@logo-guessr/shared";
import { useState } from "react";
import { useAppHeight } from "@/hooks/useAppHeight";
import { cn } from "@/lib/cn";
import { ChatPanel } from "./ChatPanel";
import { FloatingReactions } from "./FloatingReactions";
import { LiveReactionBar, useShowLiveReactions } from "./LiveReactionBar";
import { LogoBoard } from "./LogoBoard";
import { PlayerList } from "./PlayerList";
import { useRoom } from "./RoomContext";
import { StageOverlay } from "./stage/StageOverlay";
import { TopBar } from "./TopBar";

interface GameScreenProps {
  logo: LogoFrame | null;
  messages: ChatMessage[];
  reactions: Record<string, MessageReactions>;
  floats: FloatingEmoji[];
}

/**
 * Phones are a single screen with no page scroll; only the chat scrolls internally.
 *  - Portrait:  top bar → board → players strip → chat
 *  - Landscape: top bar, then board | players | chat side by side
 * Desktop (lg): players | board | chat.
 *
 * The board is square. `--board-reserve` is the height everything except the board needs on
 * phones; the board is sized from what's left, so it shrinks (e.g. when the keyboard opens)
 * instead of pushing the chat input off screen.
 *
 * While typing on a portrait phone, the players strip is hidden and the chat shrinks to its
 * input plus a couple of lines, so the logo stays as large as possible.
 */
export function GameScreen({ logo, messages, reactions, floats }: GameScreenProps) {
  useAppHeight();
  const { room } = useRoom();
  // On phones the lobby replaces the board and takes 2/3 of the space below the top bar.
  const isLobby = room.phase === "lobby";
  const [typing, setTyping] = useState(false);
  const compact = typing && !isLobby;
  // On phones the reaction bar sits below the board (not over it), so the board gives up its height.
  const showReactionBar = useShowLiveReactions();

  return (
    <main
      className={cn(
        "mx-auto flex max-w-[1440px] flex-col gap-2 overflow-hidden p-2",
        // Phones: pinned to the visible viewport, following iOS's keyboard pan.
        "max-lg:fixed max-lg:inset-x-0 max-lg:top-[var(--app-top,0px)] max-lg:h-[var(--app-height,100dvh)]",
        "lg:min-h-dvh lg:gap-3 lg:overflow-visible lg:p-4",
        compact
          ? showReactionBar
            ? "[--board-reserve:15rem] landscape:[--board-reserve:9rem]"
            : "[--board-reserve:12rem] landscape:[--board-reserve:6rem]"
          : showReactionBar
            ? "[--board-reserve:21rem] landscape:[--board-reserve:9rem]"
            : "[--board-reserve:18rem] landscape:[--board-reserve:6rem]",
      )}
    >
      <TopBar />
      <div className="flex min-h-0 flex-1 flex-col gap-2 max-lg:landscape:flex-row lg:grid lg:grid-cols-[250px_minmax(0,1fr)_320px] lg:gap-3">
        <PlayerList
          className={cn(
            "order-2 shrink-0 max-lg:landscape:w-44 lg:order-1 lg:h-fit",
            compact && "max-lg:portrait:hidden",
          )}
        />

        <section
          className={cn(
            "order-1 flex shrink-0 flex-col gap-2 lg:order-2 lg:w-auto lg:gap-3",
            isLobby
              ? "max-lg:min-h-0 max-lg:flex-[2]"
              : "max-lg:landscape:w-[calc(var(--app-height,100dvh)-var(--board-reserve))]",
          )}
        >
          <div
            className={cn(
              // Desktop: square, but never taller than the window.
              "relative mx-auto w-full lg:max-w-[calc(100dvh-8.5rem)]",
              isLobby ? "max-lg:h-full" : "max-w-[calc(var(--app-height,100dvh)-var(--board-reserve))]",
            )}
          >
            {/* The blank board is pointless behind the lobby on phones; let the settings use the space. */}
            <LogoBoard logo={logo} className={cn(isLobby && "max-lg:hidden")} />
            <StageOverlay />
            <FloatingReactions floats={floats} />
          </div>
          <LiveReactionBar />
        </section>

        {/* Absolutely positioned so chat history scrolls inside instead of stretching the layout. */}
        <div className={cn("relative order-3 flex-1 lg:h-auto", compact ? "min-h-24" : "min-h-28")}>
          <ChatPanel
            messages={messages}
            reactions={reactions}
            onTypingChange={setTyping}
            className="absolute inset-0"
          />
        </div>
      </div>
    </main>
  );
}
