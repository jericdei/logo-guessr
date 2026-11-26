"use client";

import { LogOut } from "lucide-react";
import Link from "next/link";
import { Logo } from "@/components/ui/Logo";
import { Panel } from "@/components/ui/Panel";
import { AnswerDisplay } from "./AnswerDisplay";
import { AudioToggles } from "./AudioToggles";
import { CopyInvite } from "./CopyInvite";
import { useRoom } from "./RoomContext";
import { TimerRing } from "./TimerRing";

export function TopBar() {
  const { room, send } = useRoom();

  return (
    <Panel className="grid shrink-0 grid-cols-[auto_1fr_auto] items-center gap-2 px-2 py-2 sm:grid-cols-[1fr_auto_1fr] sm:gap-3 sm:px-4 sm:py-3">
      <div className="flex items-center gap-1 sm:gap-3">
        <Link
          href="/"
          title="Leave room"
          onClick={() => send({ type: "leave" })}
          className="rounded-xl p-2 text-white/60 transition hover:bg-white/10 hover:text-white"
        >
          <LogOut className="size-5 rotate-180" />
        </Link>
        <span className="hidden md:block">
          <Logo className="text-3xl" />
        </span>
        <div className="hidden flex-col leading-tight sm:flex">
          <span className="font-mono text-sm font-bold tracking-widest">{room.code}</span>
          <span className="text-xs text-white/50">
            {room.round > 0
              ? `Logo ${room.round} of ${room.settings.rounds}`
              : room.isPrivate
                ? "Private room"
                : "Public room"}
          </span>
        </div>
      </div>

      <div className="flex min-w-0 justify-center">
        <AnswerDisplay />
      </div>

      <div className="flex items-center justify-end gap-1 sm:gap-3">
        <AudioToggles />
        <div className="hidden lg:block">
          <CopyInvite code={room.code} />
        </div>
        <TimerRing />
      </div>
    </Panel>
  );
}
