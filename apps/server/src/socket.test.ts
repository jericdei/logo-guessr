import { afterEach, describe, expect, test } from "bun:test";
import { type ClientMessage, type ClientMessageOf, PROTOCOL_VERSION, type ServerMessage } from "@logo-guessr/shared";
import { RoomManager } from "./game/RoomManager";
import { fakePreparer } from "./game/testing";
import { createSocketData, createSocketHandlers, OUTDATED_CLIENT_ERROR } from "./socket";

const managers: RoomManager[] = [];
afterEach(() => {
  for (const manager of managers.splice(0)) manager.dispose();
});

function setup() {
  const rooms = new RoomManager({ prepareRound: fakePreparer() });
  managers.push(rooms);
  const handlers = createSocketHandlers(rooms);
  const connect = () => {
    const received: ServerMessage[] = [];
    const ws = {
      data: createSocketData(),
      send: (raw: string) => received.push(JSON.parse(raw)),
      close: () => {},
    };
    const send = (message: ClientMessage) => handlers.message(ws as never, JSON.stringify(message));
    return { ws, received, send };
  };
  return { rooms, connect };
}

const joinMessage = (code: string, protocolVersion?: number): ClientMessageOf<"join"> => ({
  type: "join",
  code,
  token: "a".repeat(32),
  name: "Ada",
  avatar: { emoji: "🦊", color: "#f43f5e" },
  ...(protocolVersion === undefined ? {} : { protocolVersion }),
});

describe("join protocol version", () => {
  test("clients from before versioning (no protocolVersion) can still join", () => {
    const { rooms, connect } = setup();
    const code = rooms.create(true).code;
    const client = connect();
    client.send(joinMessage(code));
    expect(client.received.some((m) => m.type === "state")).toBe(true);
  });

  test("current clients join", () => {
    const { rooms, connect } = setup();
    const code = rooms.create(true).code;
    const client = connect();
    client.send(joinMessage(code, PROTOCOL_VERSION));
    expect(client.ws.data.room?.code).toBe(code);
  });

  test("outdated clients are told to update and don't join", () => {
    const { rooms, connect } = setup();
    const code = rooms.create(true).code;
    const client = connect();
    client.send(joinMessage(code, 0));
    expect(client.received).toEqual([{ type: "error", message: OUTDATED_CLIENT_ERROR }]);
    expect(client.ws.data.room).toBeNull();
  });
});
