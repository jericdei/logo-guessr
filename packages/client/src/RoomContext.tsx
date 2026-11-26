import type { ClientMessage, PlayerInfo, RoomSnapshot } from "@logo-guessr/shared";
import { createContext, type ReactNode, useContext, useMemo } from "react";

interface RoomContextValue {
  room: RoomSnapshot;
  self: PlayerInfo;
  isHost: boolean;
  send: (message: ClientMessage) => void;
  /** Change your own name in the room and in your saved profile. */
  rename: (name: string) => void;
}

const RoomContext = createContext<RoomContextValue | null>(null);

export function RoomProvider({
  room,
  send,
  rename,
  children,
}: {
  room: RoomSnapshot;
  send: RoomContextValue["send"];
  rename: RoomContextValue["rename"];
  children: ReactNode;
}) {
  const value = useMemo(() => {
    const self = room.players.find((p) => p.id === room.selfId);
    if (!self) throw new Error("Snapshot does not include the current player");
    return { room, self, isHost: self.isHost, send, rename };
  }, [room, send, rename]);

  return <RoomContext.Provider value={value}>{children}</RoomContext.Provider>;
}

export function useRoom(): RoomContextValue {
  const context = useContext(RoomContext);
  if (!context) throw new Error("useRoom must be used inside <RoomProvider>");
  return context;
}

/** Players ordered by score, with shared ranks for ties. */
export function useRanking() {
  const { room } = useRoom();
  return useMemo(() => {
    const sorted = [...room.players].sort((a, b) => b.score - a.score);
    return sorted.map((player) => ({ player, rank: sorted.findIndex((p) => p.score === player.score) + 1 }));
  }, [room.players]);
}
