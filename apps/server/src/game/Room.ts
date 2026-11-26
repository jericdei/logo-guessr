import {
  type Avatar,
  type ChatMessage,
  type ChatTone,
  CLOSE_CODE_KICKED,
  CLOSE_CODE_REPLACED,
  type ClientMessage,
  DEFAULT_SETTINGS,
  LIVE_REACTION_COOLDOWN_MS,
  type LogoFrame,
  type MessageReactions,
  MIN_PLAYERS_TO_START,
  type Phase,
  type PlayerInfo,
  type QuickReaction,
  REACTION_COOLDOWN_MS,
  type RoomSettings,
  type RoomSnapshot,
  type RoundResult,
  type ServerMessage,
  TIMINGS,
} from "@logo-guessr/shared";
import type { PreparedRound, RoundPreparer } from "../logos/deck";
import { Scheduler } from "./scheduler";
import { guessPoints } from "./scoring";
import { isCloseGuess, isCorrectGuess, maskWord, maxLetterHints, pickHiddenLetter } from "./text";

/** What the transport layer hands to a room when someone joins. Compared by identity. */
export interface PlayerConnection {
  /** Secret, stable per browser. Lets a returning player reclaim their seat and score. */
  token: string;
  name: string;
  avatar: Avatar;
  send: (message: ServerMessage) => void;
  close: (code: number, reason: string) => void;
}

interface Player extends PlayerConnection {
  /** Public id shown to other players; stays the same across reconnects. */
  id: string;
  score: number;
  connection: PlayerConnection;
  /** Lost their connection (e.g. switched apps on a phone) but still holds their seat. */
  away: boolean;
}

/** What we remember about someone who left, so they can pick up where they were. */
interface DepartedPlayer {
  id: string;
  score: number;
}

export interface Standing {
  name: string;
  score: number;
  rank: number;
}

export interface RoomDeps {
  prepareRound: RoundPreparer;
  onGameEnd?: (code: string, standings: Standing[]) => void;
  onEmpty?: (code: string) => void;
  now?: () => number;
}

export type JoinResult = { ok: true } | { ok: false; error: string };

const TAKEOVER_REASON = "You opened this room in another tab.";
const KICKED_REASON = "The host removed you from this room.";

/** Recent chat messages players can still react to. Older ones scroll out of reach. */
const REACTABLE_MESSAGES = 200;

/** Rendering a logo failed this many times in a row: give up and go back to the lobby. */
const MAX_PREPARE_FAILURES = 3;

/** A sent chat message, remembered so players can react to it. */
interface SentMessage {
  /** Who received it; only they can react, and only they hear about reactions. */
  audience: Set<string>;
  reactions: Map<string, QuickReaction>;
}

/** How long a disconnected player keeps their seat before they're removed from the room. */
export const AWAY_TIMEOUT_MS = 5 * 60_000;

interface Round {
  logo: PreparedRound;
  /** Index into `logo.frames` of what's on the board now. */
  stage: number;
  revealedLetters: Set<number>;
  /** Points awarded per guesser, in the order they guessed. */
  guessed: Map<string, number>;
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type ChatInput = DistributiveOmit<ChatMessage, "id">;

const ACTIVE_PHASES: readonly Phase[] = ["starting", "guessing", "reveal"];

/**
 * A single game room: owns its players, settings and the round state machine
 * (lobby → starting → guessing → reveal → guessing → … → gameEnd → lobby).
 *
 * Everyone guesses the same logo at once. Logos are rendered off the main thread while the
 * previous round plays (`prefetch`), so moving to the next round is instant.
 *
 * Transport-agnostic: it only talks to players through their `send` callback.
 */
export class Room {
  private readonly players = new Map<string, Player>();
  /** Players who left during this game, keyed by token. Cleared when a new game starts. */
  private readonly departed = new Map<string, DepartedPlayer>();
  /** Tokens of players the host kicked. They can't come back to this room. */
  private readonly kicked = new Set<string>();
  /** Every logo shown this game, so it doesn't come up twice. */
  private readonly usedLogos = new Set<string>();
  private readonly sentMessages = new Map<string, SentMessage>();
  /** When each player last reacted, keyed `kind:playerId`, for the cooldowns. */
  private readonly lastReactionAt = new Map<string, number>();
  private readonly timers = new Scheduler();
  /** Pending removals of away players, keyed by player id. Independent of phase timers. */
  private readonly awayTimers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly now: () => number;
  private settings: RoomSettings = structuredClone(DEFAULT_SETTINGS);
  private hostId: string | null = null;
  private phase: Phase = "lobby";
  private round = 0;
  private current: Round | null = null;
  private lastRound: RoundResult | null = null;
  private deadline: { endsAt: number; totalMs: number } | null = null;
  private messageSeq = 0;

  /** Bumped whenever a game starts or stops, so late renders for an old game are ignored. */
  private gameSeq = 0;
  /** The next round, rendered ahead of time. */
  private upcoming: PreparedRound | null = null;
  /** The phase timer ran out before the next logo finished rendering: start it as soon as it's ready. */
  private waitingForLogo = false;
  private prepareFailures = 0;

  constructor(
    readonly code: string,
    readonly isPrivate: boolean,
    private readonly deps: RoomDeps,
  ) {
    this.now = deps.now ?? Date.now;
  }

  get playerCount(): number {
    return this.players.size;
  }

  get isFull(): boolean {
    return this.players.size >= this.settings.maxPlayers;
  }

  summary() {
    return { code: this.code, players: this.players.size, maxPlayers: this.settings.maxPlayers, phase: this.phase };
  }

  // ── Membership ──────────────────────────────────────────────────────────

  join(connection: PlayerConnection): JoinResult {
    if (this.kicked.has(connection.token)) return { ok: false, error: KICKED_REASON };
    const active = this.findByToken(connection.token);
    if (active) return this.takeOver(active, connection);
    if (this.isFull) return { ok: false, error: "This room is full." };

    const returning = this.departed.get(connection.token);
    this.departed.delete(connection.token);
    const player = this.seat(connection, returning?.id ?? crypto.randomUUID(), returning?.score ?? 0);

    this.hostId ??= player.id;
    connection.send({ type: "logo", logo: this.currentFrame() });
    this.announce(returning ? `${player.name} is back!` : `${player.name} joined the room`, "info");
    this.broadcastState();
    return { ok: true };
  }

  /** The same person connected again (e.g. a second tab): move their seat to the new connection. */
  private takeOver(player: Player, connection: PlayerConnection): JoinResult {
    this.clearAwayTimer(player.id);
    this.seat(connection, player.id, player.score);
    if (!player.away) player.connection.close(CLOSE_CODE_REPLACED, TAKEOVER_REASON);
    connection.send({ type: "logo", logo: this.currentFrame() });
    this.broadcastState();
    return { ok: true };
  }

  private seat(connection: PlayerConnection, id: string, score: number): Player {
    const player: Player = { ...connection, connection, id, score, away: false };
    this.players.set(id, player);
    return player;
  }

  /**
   * The connection dropped without an explicit leave (app switched, network blip, tab closed).
   * Keep the seat for a while so the player can reconnect with their token.
   */
  disconnect(connection: PlayerConnection): void {
    const player = this.playerFor(connection);
    if (!player || player.away) return;

    player.away = true;
    this.awayTimers.set(
      player.id,
      setTimeout(() => this.leave(connection), AWAY_TIMEOUT_MS),
    );
    if (this.phase === "guessing" && this.everyoneGuessed()) return this.endRound();
    this.broadcastState();
  }

  /** Removes the player from the room for good (explicit leave, or away for too long). */
  leave(connection: PlayerConnection): void {
    const player = this.playerFor(connection);
    if (!player) return; // Unknown, or this connection's seat was already taken over.
    this.departed.set(player.token, { id: player.id, score: player.score });
    this.remove(player, `${player.name} left the room`);
  }

  private remove(player: Player, announcement: string): void {
    const playerId = player.id;
    this.clearAwayTimer(playerId);
    this.lastReactionAt.delete(`chat:${playerId}`);
    this.lastReactionAt.delete(`live:${playerId}`);
    this.players.delete(playerId);
    if (this.players.size === 0) {
      this.dispose();
      this.deps.onEmpty?.(this.code);
      return;
    }

    if (this.hostId === playerId) this.hostId = this.players.keys().next().value ?? null;
    this.announce(announcement, "danger");

    if (ACTIVE_PHASES.includes(this.phase) && this.players.size < MIN_PLAYERS_TO_START) {
      this.announce("Not enough players. Back to the lobby!", "warning");
      return this.returnToLobby();
    }
    if (this.phase === "guessing" && this.everyoneGuessed()) return this.endRound();

    this.broadcastState();
  }

  dispose(): void {
    this.gameSeq++;
    this.timers.clear();
    for (const handle of this.awayTimers.values()) clearTimeout(handle);
    this.awayTimers.clear();
  }

  private clearAwayTimer(playerId: string): void {
    const handle = this.awayTimers.get(playerId);
    if (handle) clearTimeout(handle);
    this.awayTimers.delete(playerId);
  }

  // ── Player actions ──────────────────────────────────────────────────────

  handle(connection: PlayerConnection, message: ClientMessage): void {
    const player = this.playerFor(connection);
    if (!player) return;

    switch (message.type) {
      case "settings":
        return this.updateSettings(player, message.settings);
      case "start":
        return this.startGame(player);
      case "kick":
        return this.kick(player, message.playerId);
      case "react":
        return this.react(player, message.messageId, message.emoji);
      case "liveReact":
        return this.liveReact(player, message.emoji);
      case "rename":
        return this.rename(player, message.name);
      case "chat":
        return this.chat(player, message.text);
      case "join":
      case "leave":
        return; // Handled by the connection layer.
    }
  }

  private updateSettings(player: Player, patch: Partial<RoomSettings>): void {
    if (player.id !== this.hostId || this.phase !== "lobby") return;
    const next = { ...this.settings, ...patch };
    next.maxPlayers = Math.max(next.maxPlayers, this.players.size);
    next.categories = [...new Set(next.categories)];
    this.settings = next;
    this.broadcastState();
  }

  private kick(host: Player, targetId: string): void {
    const target = this.players.get(targetId);
    if (host.id !== this.hostId || !target || target.id === host.id) return;
    this.kicked.add(target.token);
    if (!target.away) target.connection.close(CLOSE_CODE_KICKED, KICKED_REASON);
    this.remove(target, `${target.name} was kicked by the host`);
  }

  /** WhatsApp-style: one reaction per player per message; `null` removes it. */
  private react(player: Player, messageId: string, emoji: QuickReaction | null): void {
    const sent = this.sentMessages.get(messageId);
    if (!sent?.audience.has(player.id)) return;
    if ((sent.reactions.get(player.id) ?? null) === emoji) return;
    if (!this.takeSlot("chat", player, REACTION_COOLDOWN_MS)) return;

    if (emoji) sent.reactions.set(player.id, emoji);
    else sent.reactions.delete(player.id);

    const reactions: MessageReactions = {};
    for (const [playerId, e] of sent.reactions) reactions[e] = [...(reactions[e] ?? []), playerId];
    this.broadcast({ type: "reactions", messageId, reactions }, (p) => sent.audience.has(p.id));
  }

  /** Live-stream style: anyone can spam emojis over the logo while it's on the board. */
  private liveReact(player: Player, emoji: string): void {
    if (this.phase !== "guessing" && this.phase !== "reveal") return;
    if (!this.takeSlot("live", player, LIVE_REACTION_COOLDOWN_MS)) return;
    this.broadcast({ type: "float", emoji });
  }

  /** Per-player rate limit, tracked separately for each kind of reaction. */
  private takeSlot(kind: "chat" | "live", player: Player, cooldownMs: number): boolean {
    const key = `${kind}:${player.id}`;
    const now = this.now();
    if (now - (this.lastReactionAt.get(key) ?? -Infinity) < cooldownMs) return false;
    this.lastReactionAt.set(key, now);
    return true;
  }

  private rename(player: Player, name: string): void {
    if (name === player.name) return;
    const previous = player.name;
    player.name = name;
    this.announce(`${previous} is now ${name}`, "info");
    this.broadcastState();
  }

  private startGame(player: Player): void {
    if (player.id !== this.hostId || this.phase !== "lobby") return;
    if (this.players.size < MIN_PLAYERS_TO_START) return;

    for (const p of this.players.values()) p.score = 0;
    this.departed.clear();
    this.usedLogos.clear();
    this.round = 0;
    this.lastRound = null;
    this.gameSeq++;
    this.prepareFailures = 0;
    this.prefetch();
    this.announce("Game started. Good luck!", "success");
    this.setPhase("starting", TIMINGS.starting, () => this.nextRound());
    this.broadcastState();
  }

  private chat(player: Player, text: string): void {
    const author = { id: player.id, name: player.name };
    const round = this.phase === "guessing" ? this.current : null;

    if (!round) return this.broadcastChat({ kind: "chat", author, text });
    // Players who got it chat among themselves, so they can't leak the answer.
    if (round.guessed.has(player.id)) {
      return this.broadcastChat({ kind: "insider", author, text }, (p) => round.guessed.has(p.id));
    }
    if (isCorrectGuess(text, round.logo.accepted)) return this.registerGuess(player, round);

    this.broadcastChat({ kind: "chat", author, text });
    if (isCloseGuess(text, round.logo.accepted)) {
      this.sendChat(player, { kind: "system", tone: "warning", text: `"${text}" is really close!` });
    }
  }

  // ── Round state machine ─────────────────────────────────────────────────

  /** Starts rendering the next logo in the background. */
  private prefetch(): void {
    const game = this.gameSeq;
    this.upcoming = null;
    this.deps.prepareRound(this.settings, this.usedLogos).then(
      (prepared) => {
        if (game !== this.gameSeq) return; // The game ended (or the room closed) meanwhile.
        this.prepareFailures = 0;
        this.usedLogos.add(prepared.logoId);
        this.upcoming = prepared;
        if (this.waitingForLogo) this.nextRound();
      },
      (error: unknown) => {
        if (game !== this.gameSeq) return;
        console.error(`[${this.code}] couldn't prepare a logo`, error);
        if (++this.prepareFailures < MAX_PREPARE_FAILURES) return this.prefetch();
        this.announce("Couldn't load any logos. Back to the lobby!", "danger");
        this.returnToLobby();
      },
    );
  }

  private nextRound(): void {
    if (this.round >= this.settings.rounds) return this.endGame();
    const logo = this.upcoming;
    // Still rendering (only happens on a very busy server): the round starts when it's ready.
    this.waitingForLogo = !logo;
    if (!logo) return;

    this.upcoming = null;
    this.round++;
    const round: Round = { logo, stage: 0, revealedLetters: new Set(), guessed: new Map() };
    this.current = round;
    const totalMs = this.settings.guessTime * 1000;
    this.setPhase("guessing", totalMs, () => this.endRound());
    this.scheduleHints(round, totalMs);
    if (this.round < this.settings.rounds) this.prefetch();
    this.broadcastLogo();
    this.broadcastState();
  }

  /**
   * Hints are spread evenly over the round. Each one shrinks the eraser marks (the next frame)
   * and, while that doesn't give away too much, reveals a letter of the name.
   */
  private scheduleHints(round: Round, totalMs: number): void {
    const hints = round.logo.frames.length - 1;
    const letters = maxLetterHints(round.logo.answer, hints);
    for (let i = 1; i <= hints; i++) {
      this.timers.after((totalMs * i) / (hints + 1), () => {
        round.stage = i;
        // Letters go with the last hints, when people are most stuck.
        if (i > hints - letters) {
          const index = pickHiddenLetter(round.logo.answer, round.revealedLetters);
          if (index !== null) round.revealedLetters.add(index);
        }
        this.broadcastLogo((p) => !round.guessed.has(p.id));
        this.broadcastState();
      });
    }
  }

  private registerGuess(player: Player, round: Round): void {
    if (!this.deadline) return;

    const remainingRatio = (this.deadline.endsAt - this.now()) / this.deadline.totalMs;
    const points = guessPoints(remainingRatio, round.guessed.size);
    round.guessed.set(player.id, points);
    player.score += points;
    this.announce(`${player.name} got it!`, "success");
    // Show them the whole logo right away; everyone else keeps guessing.
    player.send({ type: "logo", logo: this.frameFor(player) });

    if (this.everyoneGuessed()) return this.endRound();
    this.broadcastState();
  }

  private endRound(): void {
    const round = this.current;
    if (!round) return this.nextRound();

    this.lastRound = { answer: round.logo.answer, deltas: Object.fromEntries(round.guessed) };
    const nobody = round.guessed.size === 0;
    this.announce(`${nobody ? "Nobody got it! " : ""}It was ${round.logo.answer}.`, nobody ? "warning" : "info");
    this.setPhase("reveal", TIMINGS.reveal, () => this.nextRound());
    this.broadcastLogo();
    this.broadcastState();
  }

  private endGame(): void {
    this.current = null;
    // Solo practice doesn't count towards the hall of fame.
    if (this.players.size > 1) this.deps.onGameEnd?.(this.code, this.standings());
    this.setPhase("gameEnd", TIMINGS.gameEnd, () => this.returnToLobby());
    this.broadcastLogo();
    this.broadcastState();
  }

  private returnToLobby(): void {
    this.gameSeq++;
    this.upcoming = null;
    this.waitingForLogo = false;
    this.current = null;
    this.round = 0;
    this.setPhase("lobby");
    this.broadcastLogo();
    this.broadcastState();
  }

  private setPhase(phase: Phase, durationMs?: number, onTimeout?: () => void): void {
    this.timers.clear();
    this.waitingForLogo = false;
    this.phase = phase;
    this.deadline = durationMs !== undefined ? { endsAt: this.now() + durationMs, totalMs: durationMs } : null;
    if (durationMs !== undefined && onTimeout) this.timers.after(durationMs, onTimeout);
  }

  // ── Queries ─────────────────────────────────────────────────────────────

  private playerFor(connection: PlayerConnection): Player | undefined {
    for (const player of this.players.values()) if (player.connection === connection) return player;
  }

  private findByToken(token: string): Player | undefined {
    for (const player of this.players.values()) if (player.token === token) return player;
  }

  /** Away players don't hold up the round. */
  private everyoneGuessed(): boolean {
    const round = this.current;
    const active = [...this.players.values()].filter((p) => !p.away);
    return round !== null && active.length > 0 && active.every((p) => round.guessed.has(p.id));
  }

  private standings(): Standing[] {
    const sorted = [...this.players.values()].sort((a, b) => b.score - a.score);
    return sorted.map((p) => ({
      name: p.name,
      score: p.score,
      rank: sorted.findIndex((other) => other.score === p.score) + 1,
    }));
  }

  /** What's on the board for everyone who hasn't guessed it yet. */
  private currentFrame(): LogoFrame | null {
    const round = this.current;
    if (!round || (this.phase !== "guessing" && this.phase !== "reveal")) return null;
    const { frames, reveal } = round.logo;
    if (this.phase === "reveal") return { image: reveal, stage: frames.length, stages: frames.length, complete: true };
    return { image: frames[round.stage]!, stage: round.stage, stages: frames.length, complete: false };
  }

  /** Players who already guessed see the whole logo. */
  private frameFor(player: Player): LogoFrame | null {
    const frame = this.currentFrame();
    const round = this.current;
    if (!frame || !round?.guessed.has(player.id)) return frame;
    return { ...frame, image: round.logo.reveal, complete: true };
  }

  private snapshotFor(player: Player): RoomSnapshot {
    const round = this.phase === "guessing" || this.phase === "reveal" ? this.current : null;
    const canSeeAnswer = this.phase === "reveal" || round?.guessed.has(player.id);

    const players: PlayerInfo[] = [...this.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      score: p.score,
      isHost: p.id === this.hostId,
      hasGuessed: round?.guessed.has(p.id) ?? false,
      isAway: p.away,
    }));

    return {
      code: this.code,
      isPrivate: this.isPrivate,
      selfId: player.id,
      phase: this.phase,
      round: this.round,
      settings: this.settings,
      players,
      answer: round ? (canSeeAnswer ? round.logo.answer : maskWord(round.logo.answer, round.revealedLetters)) : null,
      timer: this.deadline
        ? { remainingMs: Math.max(0, this.deadline.endsAt - this.now()), totalMs: this.deadline.totalMs }
        : null,
      lastRound: this.phase === "reveal" ? this.lastRound : null,
    };
  }

  // ── Messaging ───────────────────────────────────────────────────────────

  private broadcast(message: ServerMessage, filter: (p: Player) => boolean = () => true): void {
    for (const player of this.players.values()) if (!player.away && filter(player)) player.send(message);
  }

  private broadcastState(): void {
    for (const player of this.players.values()) {
      if (!player.away) player.send({ type: "state", state: this.snapshotFor(player) });
    }
  }

  private broadcastLogo(filter: (p: Player) => boolean = () => true): void {
    for (const player of this.players.values()) {
      if (!player.away && filter(player)) player.send({ type: "logo", logo: this.frameFor(player) });
    }
  }

  private broadcastChat(input: ChatInput, filter: (p: Player) => boolean = () => true): void {
    const audience = [...this.players.values()].filter(filter).map((p) => p.id);
    this.broadcast({ type: "chat", message: this.toMessage(input, audience) }, filter);
  }

  private sendChat(player: Player, input: ChatInput): void {
    player.send({ type: "chat", message: this.toMessage(input, [player.id]) });
  }

  private announce(text: string, tone: ChatTone): void {
    this.broadcastChat({ kind: "system", tone, text });
  }

  private toMessage(input: ChatInput, audience: string[]): ChatMessage {
    const message = { ...input, id: `${this.code}-${++this.messageSeq}` } as ChatMessage;
    this.sentMessages.set(message.id, { audience: new Set(audience), reactions: new Map() });
    if (this.sentMessages.size > REACTABLE_MESSAGES) {
      this.sentMessages.delete(this.sentMessages.keys().next().value as string);
    }
    return message;
  }
}
