import { AVATAR_COLORS, AVATAR_EMOJIS, type Avatar, avatarSchema, playerNameSchema } from "@logo-guessr/shared";
import { z } from "zod";

export interface Profile {
  name: string;
  avatar: Avatar;
}

const profileSchema = z.object({ name: playerNameSchema, avatar: avatarSchema });

const pick = <T>(items: readonly T[]): T => items[Math.floor(Math.random() * items.length)]!;

export function randomAvatar(): Avatar {
  return { emoji: pick(AVATAR_EMOJIS), color: pick(AVATAR_COLORS) };
}

/** A fresh profile: the player has to type a name, the avatar is a random starting point. */
export function newProfile(): Profile {
  return { name: "", avatar: randomAvatar() };
}

/** Parses a stored profile (JSON text), or null if it's missing or invalid. */
export function parseProfile(json: string | null): Profile | null {
  try {
    const result = profileSchema.safeParse(JSON.parse(json ?? "null"));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

/** The profile as it should be saved (trimmed name). */
export function cleanProfile(profile: Profile): Profile {
  return { ...profile, name: profile.name.trim() };
}

export function isValidName(name: string): boolean {
  return playerNameSchema.safeParse(name).success;
}
