import {
  type ChatMessage,
  CLOSE_CODE_KICKED,
  CLOSE_CODE_REPLACED,
  type ClientMessage,
  type LogoFrame,
  type MessageReactions,
  PROTOCOL_VERSION,
  type RoomSnapshot,
  type ServerMessage,
} from "@logo-guessr/shared";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ClientPlatform } from "./platform";
import type { Profile } from "./profile";
import { uid } from "./uid";

const MAX_CHAT_HISTORY = 150;
/** Floating emojis kept around; older ones have long finished animating. */
const MAX_FLOATS = 40;

/** An emoji floating up over the board (a live reaction). */
export interface FloatingEmoji {
  id: string;
  emoji: string;
}
const RETRY_DELAYS_MS = [500, 1_000, 2_000, 4_000];

/**
 * - `connecting`: first attempt to join.
 * - `reconnecting`: we were in the room and lost the connection; retrying in the background.
 * - `disconnected`: never managed to join.
 */
export type ConnectionStatus = "connecting" | "connected" | "reconnecting" | "disconnected";

/**
 * Connects to a room over WebSocket and exposes its live state. Kept platform-agnostic (see
 * `ClientPlatform`) so a native app could share it later.
 *
 * A dropped connection (e.g. switching apps on a phone) doesn't leave the room: the server
 * holds the seat and we reconnect automatically. Only `leave()` removes the player.
 */
export function useRoomConnection(platform: ClientPlatform, code: string, profile: Profile | null) {
  const [room, setRoom] = useState<RoomSnapshot | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [floats, setFloats] = useState<FloatingEmoji[]>([]);
  /** Reactions on chat messages, keyed by message id. */
  const [reactions, setReactions] = useState<Record<string, MessageReactions>>({});
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [error, setError] = useState<string | null>(null);
  /** The logo on the board (sent separately from the room state: it's an image and rarely changes). */
  const [logo, setLogo] = useState<LogoFrame | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  // Read at (re)join time, so renaming in the room doesn't tear down the connection.
  const profileRef = useRef(profile);
  profileRef.current = profile;
  const hasProfile = profile !== null;

  useEffect(() => {
    if (!hasProfile) return;

    let disposed = false;
    let everJoined = false;
    let attempt = 0;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    setStatus("connecting");
    setError(null);

    const addMessage = (message: ChatMessage) => setMessages((prev) => [...prev.slice(-MAX_CHAT_HISTORY + 1), message]);
    const addFloat = (emoji: string) => setFloats((prev) => [...prev.slice(-MAX_FLOATS + 1), { id: uid(), emoji }]);

    const connect = () => {
      clearTimeout(retryTimer);
      const previous = socketRef.current;
      if (previous && previous.readyState <= WebSocket.OPEN) return; // Connecting or open already.

      const socket = new WebSocket(platform.webSocketUrl());
      socketRef.current = socket;
      let joined = false;

      socket.onopen = () => {
        socket.send(
          JSON.stringify({
            type: "join",
            code,
            token: platform.sessionToken(),
            protocolVersion: PROTOCOL_VERSION,
            ...(profileRef.current as Profile),
          } satisfies ClientMessage),
        );
      };
      socket.onmessage = (event: MessageEvent<string>) => {
        const message = JSON.parse(event.data) as ServerMessage;
        switch (message.type) {
          case "state":
            joined = everJoined = true;
            attempt = 0;
            setRoom(message.state);
            setStatus("connected");
            break;
          case "chat":
            addMessage(message.message);
            break;
          case "reactions":
            setReactions((prev) => ({ ...prev, [message.messageId]: message.reactions }));
            break;
          case "float":
            addFloat(message.emoji);
            break;
          case "logo":
            setLogo(message.logo);
            break;
          case "error":
            if (joined) addMessage({ id: uid(), kind: "system", tone: "danger", text: message.message });
            else {
              // Join rejected (room gone, full, outdated client, …): retrying won't help.
              disposed = true;
              setError(message.message);
            }
            break;
        }
      };
      socket.onclose = (event) => {
        if (socketRef.current === socket) socketRef.current = null;
        if (disposed) return;
        if (event.code === CLOSE_CODE_REPLACED || event.code === CLOSE_CODE_KICKED) {
          disposed = true;
          setError(event.reason);
          return;
        }
        if (!everJoined && attempt >= RETRY_DELAYS_MS.length) {
          setStatus("disconnected");
          return;
        }
        if (everJoined) setStatus("reconnecting");
        // While in the background (phone app switched away), wait to come back instead of retrying.
        if (!platform.isActive()) return;
        const delay = RETRY_DELAYS_MS[Math.min(attempt, RETRY_DELAYS_MS.length - 1)];
        attempt++;
        retryTimer = setTimeout(connect, delay);
      };
    };

    connect();
    /** Back in the foreground: reconnect right away if the socket died while we were gone. */
    const unsubscribe = platform.onResume(() => {
      if (disposed || !platform.isActive()) return;
      attempt = 0;
      connect();
    });

    return () => {
      disposed = true;
      clearTimeout(retryTimer);
      unsubscribe();
      const socket = socketRef.current;
      socketRef.current = null;
      if (socket) {
        socket.onclose = null;
        socket.close();
      }
    };
  }, [platform, code, hasProfile]);

  const send = useCallback((message: ClientMessage) => {
    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message));
  }, []);

  return { room, logo, messages, reactions, floats, status, error, send };
}

export type RoomConnection = ReturnType<typeof useRoomConnection>;
