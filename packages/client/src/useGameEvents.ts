import type { ChatMessage, LogoFrame, MessageReactions, PlayerInfo, RoomSnapshot } from "@logo-guessr/shared";
import { useEffect, useRef } from "react";
import type { FloatingEmoji } from "./useRoomConnection";

/** The clock ticks during the last seconds of a round. */
const TICK_FROM_SECONDS = 5;

/**
 * Something that just happened in the room, worth a sound or a screen reader announcement.
 */
export type GameEvent =
  | { kind: "round-start"; round: number }
  /** The eraser marks shrank. */
  | { kind: "hint" }
  | { kind: "round-end"; answer: string | null }
  | { kind: "game-over"; winner: PlayerInfo | null; isWinner: boolean }
  | { kind: "join"; player: PlayerInfo }
  | { kind: "leave"; players: PlayerInfo[] }
  | { kind: "correct-self" }
  | { kind: "correct-other"; player: PlayerInfo }
  | { kind: "close"; text: string }
  | { kind: "chat"; message: ChatMessage }
  | { kind: "reaction" }
  | { kind: "tick"; secondsLeft: number };

export type GameEventKind = GameEvent["kind"];

/**
 * Turns room updates into discrete events by diffing successive snapshots, so a reconnect's
 * fresh snapshot doesn't replay anything. The app decides what to do with them.
 */
export function useGameEvents(
  room: RoomSnapshot | null,
  logo: LogoFrame | null,
  messages: ChatMessage[],
  reactions: Record<string, MessageReactions>,
  floats: FloatingEmoji[],
  onEvent: (event: GameEvent) => void,
) {
  const emitRef = useRef(onEvent);
  emitRef.current = onEvent;
  const emit = (event: GameEvent) => emitRef.current(event);

  // ── Room state: phases, guesses, joins/leaves ──
  const prevRoom = useRef<RoomSnapshot | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `emit` reads a ref
  useEffect(() => {
    const prev = prevRoom.current;
    prevRoom.current = room;
    if (!room || !prev) return;

    if (room.phase !== prev.phase || room.round !== prev.round) {
      if (room.phase === "guessing") emit({ kind: "round-start", round: room.round });
      else if (room.phase === "reveal") emit({ kind: "round-end", answer: room.lastRound?.answer ?? null });
      else if (room.phase === "gameEnd") {
        const winner = [...room.players].sort((a, b) => b.score - a.score)[0] ?? null;
        emit({ kind: "game-over", winner, isWinner: winner?.id === room.selfId });
      }
    }

    const before = new Map(prev.players.map((p) => [p.id, p]));
    const now = new Set(room.players.map((p) => p.id));
    for (const player of room.players) {
      const old = before.get(player.id);
      if (!old) emit({ kind: "join", player });
      else if (player.hasGuessed && !old.hasGuessed) {
        emit(player.id === room.selfId ? { kind: "correct-self" } : { kind: "correct-other", player });
      }
    }
    const left = prev.players.filter((p) => !now.has(p.id));
    if (left.length > 0) emit({ kind: "leave", players: left });
  }, [room]);

  // ── Hints: a new, less erased frame of the same logo ──
  const prevLogo = useRef<LogoFrame | null>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `emit` reads a ref
  useEffect(() => {
    const prev = prevLogo.current;
    prevLogo.current = logo;
    if (prev && logo && !logo.complete && logo.stage > prev.stage) emit({ kind: "hint" });
  }, [logo]);

  // ── Chat ──
  const lastMessageId = useRef<string | undefined>(undefined);
  const selfId = room?.selfId;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `emit` reads a ref
  useEffect(() => {
    const latest = messages.at(-1);
    const seenBefore = lastMessageId.current;
    lastMessageId.current = latest?.id;
    if (!latest || seenBefore === undefined || latest.id === seenBefore) return;
    if (latest.kind === "system") {
      // The server tells only the guesser, as a warning-tone system message.
      if (latest.tone === "warning" && latest.text.endsWith("is really close!"))
        emit({ kind: "close", text: latest.text });
    } else if (latest.author.id !== selfId) {
      emit({ kind: "chat", message: latest });
    }
  }, [messages, selfId]);

  // ── Reactions: floating emojis and reactions on chat messages ──
  // The list is capped, so compare the newest id rather than the length.
  const lastFloatId = useRef(floats.at(-1)?.id);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `emit` reads a ref
  useEffect(() => {
    const latest = floats.at(-1)?.id;
    if (latest !== undefined && latest !== lastFloatId.current) emit({ kind: "reaction" });
    lastFloatId.current = latest;
  }, [floats]);

  const prevReactions = useRef(reactions);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `emit` reads a ref
  useEffect(() => {
    if (reactions !== prevReactions.current) emit({ kind: "reaction" });
    prevReactions.current = reactions;
  }, [reactions]);

  // ── Clock ticking at the end of a round (only while you're still guessing) ──
  // Plain timeouts rather than a countdown hook: this hook lives at the top of the room, and
  // state here would re-render the whole game screen every tick.
  const self = room?.players.find((p) => p.id === room.selfId);
  const roundTimer = room?.phase === "guessing" && !self?.hasGuessed ? room.timer : null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: `emit` reads a ref
  useEffect(() => {
    if (!roundTimer) return;
    const endsAt = Date.now() + roundTimer.remainingMs;
    const handles: ReturnType<typeof setTimeout>[] = [];
    for (let second = TICK_FROM_SECONDS; second >= 1; second--) {
      const delay = endsAt - second * 1000 - Date.now();
      if (delay >= 0) handles.push(setTimeout(() => emit({ kind: "tick", secondsLeft: second }), delay));
    }
    return () => handles.forEach(clearTimeout);
  }, [roundTimer]);
}
