import { newSessionToken } from "@logo-guessr/client";

const STORAGE_KEY = "logo-guessr:session";

/**
 * A secret random token identifying this browser. Sent when joining a room so a player who
 * refreshes or drops out gets their seat and score back. Never shown to other players.
 */
export function getSessionToken(): string {
  try {
    const existing = localStorage.getItem(STORAGE_KEY);
    if (existing) return existing;
  } catch {
    // Storage unavailable (private mode): fall through to a token for this page load only.
  }

  const token = newSessionToken();
  try {
    localStorage.setItem(STORAGE_KEY, token);
  } catch {
    // See above.
  }
  return token;
}
