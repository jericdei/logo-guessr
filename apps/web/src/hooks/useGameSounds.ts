"use client";

import { type FloatingEmoji, type GameEventKind, useGameEvents } from "@logo-guessr/client";
import type { ChatMessage, LogoFrame, MessageReactions, RoomSnapshot } from "@logo-guessr/shared";
import { useEffect, useSyncExternalStore } from "react";
import { type AudioPrefs, type Sfx, sound } from "@/lib/sound";

const SERVER_PREFS: AudioPrefs = { music: true, sfx: true };

/** Which recording plays for each game event. */
const SOUNDS: Record<GameEventKind, Sfx> = {
  "round-start": "turn-start",
  hint: "your-turn",
  "round-end": "turn-end",
  "game-over": "game-over",
  join: "join",
  leave: "leave",
  "correct-self": "correct-self",
  "correct-other": "correct-other",
  close: "close",
  chat: "chat",
  reaction: "reaction",
  tick: "tick",
};

/** The user's music/SFX toggles, persisted per browser. */
export function useAudioPrefs() {
  const prefs = useSyncExternalStore(
    (listener) => sound.subscribe(listener),
    () => sound.getPrefs(),
    () => SERVER_PREFS,
  );
  return { prefs, setPrefs: (patch: Partial<AudioPrefs>) => sound.setPrefs(patch) };
}

/**
 * Plays background music while in a room, and sound effects for what happens in it
 * (see `useGameEvents` for how events are detected).
 */
export function useGameSounds(
  room: RoomSnapshot | null,
  logo: LogoFrame | null,
  messages: ChatMessage[],
  reactions: Record<string, MessageReactions>,
  floats: FloatingEmoji[],
) {
  useEffect(() => {
    sound.preload();
    sound.setMusicWanted(true);
    return () => sound.setMusicWanted(false);
  }, []);

  useGameEvents(room, logo, messages, reactions, floats, (event) => sound.play(SOUNDS[event.kind]));
}
