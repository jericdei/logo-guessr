import { z } from "zod";
import { AVATAR_COLORS, CATEGORY_IDS, DIFFICULTIES, LIMITS, LIVE_REACTIONS, QUICK_REACTIONS } from "./constants";
import { isSingleEmoji } from "./emoji";

const intInRange = ({ min, max }: { min: number; max: number }) => z.number().int().min(min).max(max);

export const avatarSchema = z.object({
  /** Any single emoji; `AVATAR_EMOJIS` are just the suggestions shown in the picker. */
  emoji: z.string().max(32).refine(isSingleEmoji, "Pick a single emoji"),
  color: z.enum(AVATAR_COLORS),
});

export const playerNameSchema = z.string().trim().min(1).max(LIMITS.nameLength);

export const roomSettingsSchema = z.object({
  /** How many logos per game. */
  rounds: intInRange(LIMITS.rounds),
  /** Seconds to guess each logo. */
  guessTime: intInRange(LIMITS.guessTime),
  maxPlayers: intInRange(LIMITS.maxPlayers),
  /** How many times the eraser marks shrink (and a letter is revealed) during a round. */
  hints: intInRange(LIMITS.hints),
  difficulty: z.enum(DIFFICULTIES),
  /** Brand colors are a big hint. Off renders every logo in one neutral ink. */
  colors: z.boolean(),
  categories: z.array(z.enum(CATEGORY_IDS)).min(1).max(CATEGORY_IDS.length),
});

export const DEFAULT_SETTINGS: z.infer<typeof roomSettingsSchema> = {
  rounds: 10,
  guessTime: 45,
  maxPlayers: 8,
  hints: 3,
  difficulty: "medium",
  colors: true,
  categories: CATEGORY_IDS.filter((id) => id !== "niche"),
};

export const clientMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("join"),
    code: z.string().min(1).max(12),
    /** Secret per-browser token; rejoining with it restores your seat and score. */
    token: z.string().min(16).max(64),
    name: playerNameSchema,
    avatar: avatarSchema,
    /** `PROTOCOL_VERSION` of the client. Missing means a client from before versioning (treated as 1). */
    protocolVersion: z.number().int().min(0).optional(),
  }),
  /** Explicitly leave the room. A dropped connection only marks the player as away. */
  z.object({ type: z.literal("leave") }),
  z.object({ type: z.literal("settings"), settings: roomSettingsSchema.partial() }),
  z.object({ type: z.literal("start") }),
  /** Host only: remove another player from the room. They can't rejoin it. */
  z.object({ type: z.literal("kick"), playerId: z.string().min(1).max(64) }),
  /** React to a chat message. `null` removes your reaction. */
  z.object({
    type: z.literal("react"),
    messageId: z.string().min(1).max(64),
    emoji: z.enum(QUICK_REACTIONS).nullable(),
  }),
  /** Send an emoji flying over the logo. Repeatable, nothing is stored. */
  z.object({ type: z.literal("liveReact"), emoji: z.enum(LIVE_REACTIONS) }),
  /** Change your own display name. */
  z.object({ type: z.literal("rename"), name: playerNameSchema }),
  z.object({ type: z.literal("chat"), text: z.string().trim().min(1).max(LIMITS.chatLength) }),
]);

export type ClientMessage = z.infer<typeof clientMessageSchema>;
export type ClientMessageOf<T extends ClientMessage["type"]> = Extract<ClientMessage, { type: T }>;
