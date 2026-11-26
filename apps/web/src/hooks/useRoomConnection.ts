"use client";

import { type ClientPlatform, type Profile, useRoomConnection as useSharedRoomConnection } from "@logo-guessr/client";
import { getWebSocketUrl } from "@/lib/config";
import { getSessionToken } from "@/lib/session";

/** The browser side of the shared connection: localStorage token, tab visibility, bfcache and network events. */
const browser: ClientPlatform = {
  webSocketUrl: getWebSocketUrl,
  sessionToken: getSessionToken,
  isActive: () => document.visibilityState !== "hidden",
  onResume(listener) {
    document.addEventListener("visibilitychange", listener);
    window.addEventListener("pageshow", listener);
    window.addEventListener("online", listener);
    return () => {
      document.removeEventListener("visibilitychange", listener);
      window.removeEventListener("pageshow", listener);
      window.removeEventListener("online", listener);
    };
  },
};

export function useRoomConnection(code: string, profile: Profile | null) {
  return useSharedRoomConnection(browser, code, profile);
}
