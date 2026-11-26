/** Short random id. Works in insecure contexts (e.g. LAN IPs) where crypto.randomUUID is unavailable. */
export function uid(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** A secret random token identifying this device (see `ClientPlatform.sessionToken`). */
export function newSessionToken(): string {
  // getRandomValues works on insecure origins (LAN IPs) where randomUUID doesn't.
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}
