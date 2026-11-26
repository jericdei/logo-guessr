import type { z } from "zod";
import type { DIFFICULTIES, LOGO_CATEGORIES, QUICK_REACTIONS } from "./constants";
import type { avatarSchema, roomSettingsSchema } from "./protocol";

export type Avatar = z.infer<typeof avatarSchema>;
export type RoomSettings = z.infer<typeof roomSettingsSchema>;
export type Difficulty = (typeof DIFFICULTIES)[number];
export type LogoCategory = (typeof LOGO_CATEGORIES)[number]["id"];
export type QuickReaction = (typeof QUICK_REACTIONS)[number];

/** lobby → starting → guessing → reveal → guessing → … → gameEnd → lobby */
export type Phase = "lobby" | "starting" | "guessing" | "reveal" | "gameEnd";

export interface PlayerInfo {
  id: string;
  name: string;
  avatar: Avatar;
  score: number;
  isHost: boolean;
  hasGuessed: boolean;
  /** Disconnected (e.g. switched apps) but still holding their seat. */
  isAway: boolean;
}

export interface RoundResult {
  /** The brand's name. */
  answer: string;
  /** Points earned this round, keyed by player id. */
  deltas: Record<string, number>;
}

export interface PhaseTimer {
  /** Milliseconds remaining when the snapshot was sent. */
  remainingMs: number;
  totalMs: number;
}

/**
 * The logo on the board, as a PNG data URL. Rendered on the server with the erased parts already
 * burned in, so there's nothing to "un-erase" in the browser's dev tools.
 */
export interface LogoFrame {
  image: string;
  /** 0 = most erased. Goes up by one with each hint. */
  stage: number;
  stages: number;
  /** True for the untouched logo shown when the round ends. */
  complete: boolean;
}

/** A view of the room tailored to one player (secrets are hidden). */
export interface RoomSnapshot {
  code: string;
  isPrivate: boolean;
  selfId: string;
  phase: Phase;
  /** 1-based number of the current logo; 0 outside a game. */
  round: number;
  settings: RoomSettings;
  players: PlayerInfo[];
  /** The brand name, or a mask like "N_t_l__" (underscores are hidden letters). */
  answer: string | null;
  timer: PhaseTimer | null;
  lastRound: RoundResult | null;
}

export type ChatTone = "info" | "success" | "warning" | "danger";

export type ChatMessage =
  | { id: string; kind: "chat"; author: { id: string; name: string }; text: string }
  /** Visible only to players who already guessed the logo. */
  | { id: string; kind: "insider"; author: { id: string; name: string }; text: string }
  | { id: string; kind: "system"; tone: ChatTone; text: string };

/** Who reacted to a message with what: emoji → player ids. Emojis nobody uses are left out. */
export type MessageReactions = Partial<Record<QuickReaction, string[]>>;

export type ServerMessage =
  | { type: "state"; state: RoomSnapshot }
  | { type: "chat"; message: ChatMessage }
  /** The logo to show. `null` clears the board (lobby, between games). */
  | { type: "logo"; logo: LogoFrame | null }
  /** The full, current set of reactions on one chat message. */
  | { type: "reactions"; messageId: string; reactions: MessageReactions }
  /** A live reaction to float over the board. */
  | { type: "float"; emoji: string }
  | { type: "error"; message: string };
