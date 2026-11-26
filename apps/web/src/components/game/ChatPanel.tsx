"use client";

import type { ChatMessage, ChatTone, MessageReactions, QuickReaction } from "@logo-guessr/shared";
import { LIMITS, QUICK_REACTIONS } from "@logo-guessr/shared";
import { Lock, SendHorizontal, SmilePlus } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/Input";
import { Panel } from "@/components/ui/Panel";
import { cn } from "@/lib/cn";
import { useRoom } from "./RoomContext";

const TONES: Record<ChatTone, string> = {
  info: "bg-sky-400/10 text-sky-200",
  success: "bg-emerald-400/15 text-emerald-200 font-semibold",
  warning: "bg-amber-400/15 text-amber-200",
  danger: "bg-rose-400/10 text-rose-200",
};

interface ChatPanelProps {
  messages: ChatMessage[];
  reactions: Record<string, MessageReactions>;
  /** Fires when the chat input gains or loses focus (i.e. the phone keyboard opens/closes). */
  onTypingChange?: (typing: boolean) => void;
  className?: string;
}

export function ChatPanel({ messages, reactions, onTypingChange, className }: ChatPanelProps) {
  const { room, self, send } = useRoom();
  // Uncontrolled on purpose: this panel re-renders on every message and room update. A
  // controlled input writes React's copy of the text back into the field on each render, and
  // some phone keyboards (mid-composition, predictive text) hold text React hasn't seen yet,
  // so the caret jumped to the start and typing came out reversed.
  const inputRef = useRef<HTMLInputElement>(null);
  /** The message whose reaction picker is open, if any. */
  const [pickerFor, setPickerFor] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll whenever a message arrives
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const input = inputRef.current;
    const trimmed = input?.value.trim();
    if (!input || !trimmed) return;
    send({ type: "chat", text: trimmed });
    input.value = "";
  };

  const isGuessing = room.phase === "guessing" && !self.hasGuessed;
  const placeholder =
    room.phase !== "guessing" ? "Say hi 👋" : isGuessing ? "Which brand is it?" : "Chat with players who got it…";

  const react = (messageId: string, emoji: QuickReaction) => {
    const mine = reactions[messageId]?.[emoji]?.includes(self.id);
    send({ type: "react", messageId, emoji: mine ? null : emoji });
    setPickerFor(null);
  };

  return (
    <Panel className={cn("flex flex-col overflow-hidden", className)}>
      <div ref={listRef} className="flex-1 space-y-1 overflow-y-auto overscroll-contain p-2 lg:p-3">
        {messages.map((message) => (
          <ChatLine
            key={message.id}
            message={message}
            reactions={reactions[message.id]}
            pickerOpen={pickerFor === message.id}
            onTogglePicker={() => setPickerFor((open) => (open === message.id ? null : message.id))}
            onReact={(emoji) => react(message.id, emoji)}
          />
        ))}
      </div>
      <form onSubmit={submit} className="flex gap-2 border-t border-white/10 p-2 lg:p-3">
        <Input
          ref={inputRef}
          onFocus={() => {
            setPickerFor(null);
            onTypingChange?.(true);
          }}
          onBlur={() => onTypingChange?.(false)}
          placeholder={placeholder}
          maxLength={LIMITS.chatLength}
          // 16px+ text stops iOS from zooming in when the input is focused.
          className={cn("text-base", isGuessing && "border-lime/40")}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="send"
        />
        <button
          type="submit"
          aria-label="Send"
          // Keep focus in the input so the keyboard stays open for the next guess.
          onPointerDown={(e) => e.preventDefault()}
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-2xl bg-white/10 transition hover:bg-white/20"
        >
          <SendHorizontal className="size-5" />
        </button>
      </form>
    </Panel>
  );
}

interface ChatLineProps {
  message: ChatMessage;
  reactions: MessageReactions | undefined;
  pickerOpen: boolean;
  onTogglePicker: () => void;
  onReact: (emoji: QuickReaction) => void;
}

/** One message. Tap it (or hover and click the smiley on desktop) to react, like in WhatsApp. */
function ChatLine({ message, reactions, pickerOpen, onTogglePicker, onReact }: ChatLineProps) {
  const { room, self } = useRoom();
  const pickerRef = useRef<HTMLDivElement>(null);
  const used = QUICK_REACTIONS.filter((emoji) => reactions?.[emoji]?.length);

  useEffect(() => {
    if (pickerOpen) pickerRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [pickerOpen]);

  const nameOf = (id: string) => (id === self.id ? "You" : (room.players.find((p) => p.id === id)?.name ?? "Someone"));

  return (
    <div className="group relative animate-slide-up">
      <button
        type="button"
        onClick={onTogglePicker}
        aria-label="React to this message"
        aria-expanded={pickerOpen}
        className={cn("block w-full cursor-pointer rounded-xl text-left", pickerOpen && "ring-1 ring-lime/50")}
      >
        <MessageBody message={message} selfId={self.id} />
      </button>
      {!pickerOpen && (
        // Desktop affordance; on touch screens tapping the message does the same.
        <SmilePlus
          aria-hidden
          className="pointer-events-none absolute top-1.5 right-2 size-4 text-white/40 opacity-0 transition [@media(hover:hover)]:group-hover:opacity-100"
        />
      )}

      {pickerOpen && (
        <div
          ref={pickerRef}
          className="mt-1 flex w-fit animate-pop-in gap-0.5 rounded-full bg-night-800 p-1 shadow-lg ring-1 ring-white/10"
        >
          {QUICK_REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => onReact(emoji)}
              aria-label={`React ${emoji}`}
              className={cn(
                "grid size-9 cursor-pointer place-items-center rounded-full text-xl transition hover:scale-115 hover:bg-white/10 active:scale-95",
                reactions?.[emoji]?.includes(self.id) && "bg-white/15",
              )}
            >
              {emoji}
            </button>
          ))}
        </div>
      )}

      {used.length > 0 && (
        <div className="mt-0.5 flex flex-wrap gap-1 px-2">
          {used.map((emoji) => {
            const ids = reactions?.[emoji] ?? [];
            const mine = ids.includes(self.id);
            return (
              <button
                key={emoji}
                type="button"
                onClick={() => onReact(emoji)}
                title={ids.map(nameOf).join(", ")}
                className={cn(
                  "flex h-6 items-center gap-1 rounded-full px-2 text-xs font-semibold ring-1 transition cursor-pointer",
                  mine
                    ? "bg-lime/20 text-lime ring-lime/50"
                    : "bg-white/5 text-white/70 ring-white/10 hover:bg-white/10",
                )}
              >
                <span className="text-sm leading-none">{emoji}</span>
                {ids.length}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function MessageBody({ message, selfId }: { message: ChatMessage; selfId: string }) {
  if (message.kind === "system") {
    return <span className={cn("block rounded-xl px-3 py-1.5 text-sm", TONES[message.tone])}>{message.text}</span>;
  }
  const isSelf = message.author.id === selfId;
  return (
    <span
      className={cn(
        "block rounded-xl px-3 py-1.5 pr-7 text-sm break-words",
        message.kind === "insider" && "bg-electric/15 text-violet-100",
      )}
    >
      {message.kind === "insider" && <Lock className="mr-1 inline size-3 text-violet-300" />}
      <span className={cn("font-bold", isSelf ? "text-lime" : "text-white/90")}>{message.author.name}</span>{" "}
      <span className="text-white/80">{message.text}</span>
    </span>
  );
}
