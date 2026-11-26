import { cleanProfile, type Profile, parseProfile } from "@logo-guessr/client";

export { isValidName, newProfile, type Profile, randomAvatar } from "@logo-guessr/client";

const STORAGE_KEY = "logo-guessr:profile";

export function loadProfile(): Profile | null {
  try {
    return parseProfile(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

export function storeProfile(profile: Profile): Profile {
  const clean = cleanProfile(profile);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Storage can be unavailable (private mode); the profile still works for this session.
  }
  return clean;
}
