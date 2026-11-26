/**
 * What the shared client code needs from the app it runs in (browser or React Native).
 * Pass a stable object (module-level), not one created during render.
 */
export interface ClientPlatform {
  /** `ws(s)://…/ws` URL of the game server. Read at connect time. */
  webSocketUrl(): string;
  /**
   * A secret random token identifying this device. Sent when joining a room so a player who
   * reloads or drops out gets their seat and score back. Never shown to other players.
   */
  sessionToken(): string;
  /** False while the page or app is in the background: reconnects wait for `onResume` then. */
  isActive(): boolean;
  /** Calls `listener` when the app returns to the foreground or the network comes back. Returns an unsubscribe. */
  onResume(listener: () => void): () => void;
}
