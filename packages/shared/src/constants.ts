export const AVATAR_EMOJIS = [
  "🦊",
  "🐼",
  "🐸",
  "🐙",
  "🦄",
  "🐯",
  "🐵",
  "🐧",
  "🦉",
  "🐳",
  "🦖",
  "🐝",
  "🐨",
  "🦁",
  "🐹",
  "👾",
] as const;

export const AVATAR_COLORS = [
  "#f43f5e",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
] as const;

/** How much of the logo's ink is erased when a round starts. Hints then reveal it step by step. */
export const DIFFICULTIES = ["easy", "medium", "hard"] as const;

export const DIFFICULTY_LABELS: Record<(typeof DIFFICULTIES)[number], string> = {
  easy: "Easy",
  medium: "Medium",
  hard: "Brutal",
};

/** Logo pools the host can mix. `niche` is for people who know their dev tools. */
export const LOGO_CATEGORIES = [
  { id: "food", label: "Food & shops", emoji: "🍔" },
  { id: "cars", label: "Cars & bikes", emoji: "🚗" },
  { id: "tech", label: "Tech", emoji: "💻" },
  { id: "apps", label: "Apps & web", emoji: "📱" },
  { id: "games", label: "Gaming", emoji: "🎮" },
  { id: "style", label: "Fashion & sport", emoji: "👟" },
  { id: "travel", label: "Travel & money", emoji: "✈️" },
  { id: "ph", label: "Pinoy brands", emoji: "🇵🇭" },
  { id: "niche", label: "Dev tools (hard!)", emoji: "🤓" },
] as const;

export const CATEGORY_IDS = LOGO_CATEGORIES.map((c) => c.id) as [
  (typeof LOGO_CATEGORIES)[number]["id"],
  ...(typeof LOGO_CATEGORIES)[number]["id"][],
];

export const LIMITS = {
  nameLength: 20,
  chatLength: 100,
  rounds: { min: 3, max: 30 },
  guessTime: { min: 20, max: 120 },
  maxPlayers: { min: 2, max: 16 },
  hints: { min: 0, max: 4 },
} as const;

/** No drawer needed, so you can practice alone. */
export const MIN_PLAYERS_TO_START = 1;

/** Emojis players can react to a chat message with (one per player per message). */
export const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🔥", "💀"] as const;

/** Emojis players can send flying over the logo, like reactions on a live stream. */
export const LIVE_REACTIONS = [...QUICK_REACTIONS, "👎", "👏"] as const;

/** Minimum gap between one player's reactions to chat messages. */
export const REACTION_COOLDOWN_MS = 400;

/** Minimum gap between one player's live reactions: spammy on purpose, but not a flood. */
export const LIVE_REACTION_COOLDOWN_MS = 120;

/** Invite codes are this many characters (32-letter alphabet, so ~1M possible rooms). */
export const ROOM_CODE_LENGTH = 4;

/** WebSocket close code: this seat moved to another connection (e.g. a second tab). Don't reconnect. */
export const CLOSE_CODE_REPLACED = 4001;

/** WebSocket close code: the host removed this player from the room. Don't reconnect. */
export const CLOSE_CODE_KICKED = 4002;

/**
 * Wire protocol version, sent by clients when joining. Bump it (and `MIN_PROTOCOL_VERSION`) when a
 * change would break clients that are already loaded. Prefer additive changes.
 */
export const PROTOCOL_VERSION = 1;

/** Oldest client protocol the server still accepts. Older clients are told to update. */
export const MIN_PROTOCOL_VERSION = 1;

/** Phase durations in milliseconds. */
export const TIMINGS = {
  /** "Get ready" countdown before the first logo. Also covers rendering it. */
  starting: 3_000,
  reveal: 5_000,
  gameEnd: 12_000,
} as const;
