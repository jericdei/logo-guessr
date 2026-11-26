import { afterEach, describe, expect, jest, test } from "bun:test";
import {
  type ChatMessage,
  type ClientMessage,
  LIVE_REACTION_COOLDOWN_MS,
  type LogoFrame,
  REACTION_COOLDOWN_MS,
  type RoomSnapshot,
  type ServerMessage,
  TIMINGS,
} from "@logo-guessr/shared";
import type { RoundPreparer } from "../logos/deck";
import { AWAY_TIMEOUT_MS, type PlayerConnection, Room, type Standing } from "./Room";
import { fakePreparer } from "./testing";

const rooms: Room[] = [];

/** Connects a player. Reusing a name reuses its token, i.e. the same browser coming back. */
function connect(room: Room, name: string) {
  const inbox: ServerMessage[] = [];
  const closed: string[] = [];
  const connection: PlayerConnection = {
    token: `token-${name}-0123456789`,
    name,
    avatar: { emoji: "🦊", color: "#f43f5e" },
    send: (m) => inbox.push(m),
    close: (_code, reason) => closed.push(reason),
  };
  const result = room.join(connection);
  const state = (): RoomSnapshot => {
    const last = inbox.findLast((m) => m.type === "state");
    if (last?.type !== "state") throw new Error("no state received");
    return last.state;
  };
  const logo = (): LogoFrame | null => {
    const last = inbox.findLast((m) => m.type === "logo");
    if (last?.type !== "logo") throw new Error("no logo received");
    return last.logo;
  };
  return {
    result,
    inbox,
    closed,
    state,
    logo,
    act: (message: ClientMessage) => room.handle(connection, message),
    leave: () => room.leave(connection),
    disconnect: () => room.disconnect(connection),
    chats: () => inbox.flatMap((m) => (m.type === "chat" ? [m.message] : [])),
    self: () => state().players.find((p) => p.id === state().selfId)!,
  };
}

function setup({
  prepareRound = fakePreparer(),
  onGameEnd,
}: {
  prepareRound?: RoundPreparer;
  onGameEnd?: (code: string, s: Standing[]) => void;
} = {}) {
  const room = new Room("TEST", true, { prepareRound, onGameEnd });
  rooms.push(room);
  const join = (name: string) => connect(room, name);
  return { room, join, alice: join("alice"), bob: join("bob") };
}

/** Lets pending logo renders (promises) settle. Microtasks only: timers are faked. */
async function settle() {
  for (let i = 0; i < 10; i++) await Promise.resolve();
}

/** Host starts, the "get ready" countdown runs out and the first logo is on the board. */
async function startGame(host: ReturnType<typeof connect>, settings: ClientMessage | null = null) {
  if (settings) host.act(settings);
  host.act({ type: "start" });
  await settle();
  jest.advanceTimersByTime(TIMINGS.starting);
}

afterEach(() => {
  for (const room of rooms.splice(0)) room.dispose();
  jest.useRealTimers();
});

describe("Room", () => {
  test("a game starts with a countdown, then everyone sees the same erased logo", async () => {
    jest.useFakeTimers();
    const { alice, bob } = setup();
    alice.act({ type: "start" });
    expect(alice.state().phase).toBe("starting");

    await settle();
    jest.advanceTimersByTime(TIMINGS.starting);
    expect(bob.state()).toMatchObject({ phase: "guessing", round: 1, answer: "_________" });
    expect(bob.logo()).toEqual({ image: "frame:Starbucks:0", stage: 0, stages: 4, complete: false });
  });

  test("only the host can start, and solo games are allowed", async () => {
    jest.useFakeTimers();
    const room = new Room("SOLO", true, { prepareRound: fakePreparer() });
    rooms.push(room);
    const solo = connect(room, "solo");
    await startGame(solo);
    expect(solo.state().phase).toBe("guessing");

    const { bob } = setup();
    bob.act({ type: "start" });
    expect(bob.state().phase).toBe("lobby");
  });

  test("a correct guess scores, reveals the logo to the guesser only, and isn't shown in chat", async () => {
    jest.useFakeTimers();
    const { alice, bob, join } = setup();
    const carol = join("carol");
    await startGame(alice);

    bob.act({ type: "chat", text: "star bucks!" });
    expect(bob.self()).toMatchObject({ hasGuessed: true });
    expect(bob.self().score).toBeGreaterThan(500);
    expect(bob.state().answer).toBe("Starbucks");
    expect(bob.logo()).toMatchObject({ image: "reveal:Starbucks", complete: true });

    expect(alice.state().answer).toBe("_________");
    expect(alice.logo()?.complete).toBe(false);
    expect(alice.chats().some((m) => m.kind === "chat" && m.text.includes("star"))).toBe(false);
    expect(carol.chats().at(-1)).toMatchObject({ kind: "system", text: "bob got it!" });
  });

  test("later guesses score less", async () => {
    jest.useFakeTimers();
    const { alice, bob } = setup();
    await startGame(alice);
    bob.act({ type: "chat", text: "starbucks" });
    jest.advanceTimersByTime(30_000);
    alice.act({ type: "chat", text: "starbucks" });
    const scores = Object.fromEntries(alice.state().players.map((p) => [p.name, p.score]));
    expect(scores.bob).toBeGreaterThan(scores.alice!);
  });

  test("players who got it chat privately", async () => {
    jest.useFakeTimers();
    const { alice, bob, join } = setup();
    const carol = join("carol");
    await startGame(alice);
    bob.act({ type: "chat", text: "starbucks" });
    bob.act({ type: "chat", text: "so easy" });

    expect(bob.chats().at(-1)).toMatchObject({ kind: "insider", text: "so easy" });
    expect(carol.chats().some((m: ChatMessage) => m.kind !== "system" && m.text === "so easy")).toBe(false);
    expect(alice.chats().some((m: ChatMessage) => m.kind !== "system" && m.text === "so easy")).toBe(false);
  });

  test("close guesses get a private nudge", async () => {
    jest.useFakeTimers();
    const { alice, bob } = setup();
    await startGame(alice);
    bob.act({ type: "chat", text: "starbuck" });
    expect(bob.chats().at(-1)).toMatchObject({ kind: "system", tone: "warning" });
    expect(alice.chats().at(-1)).toMatchObject({ kind: "chat", text: "starbuck" });
  });

  test("hints shrink the eraser marks and reveal letters", async () => {
    jest.useFakeTimers();
    const { alice, bob } = setup();
    await startGame(alice, { type: "settings", settings: { hints: 3, guessTime: 40 } });

    jest.advanceTimersByTime(10_000);
    expect(bob.logo()).toMatchObject({ image: "frame:Starbucks:1", stage: 1 });
    jest.advanceTimersByTime(20_000);
    expect(bob.logo()).toMatchObject({ image: "frame:Starbucks:3", stage: 3 });
    // "Starbucks" has 9 letters: up to 3 letter hints.
    expect([...bob.state().answer!].filter((c) => c !== "_")).toHaveLength(3);
  });

  test("the round ends when everyone got it, then the next logo comes", async () => {
    jest.useFakeTimers();
    const { alice, bob } = setup();
    await startGame(alice, { type: "settings", settings: { rounds: 3 } });

    alice.act({ type: "chat", text: "starbucks" });
    bob.act({ type: "chat", text: "Starbucks" });
    expect(alice.state()).toMatchObject({ phase: "reveal", answer: "Starbucks" });
    expect(alice.state().lastRound?.answer).toBe("Starbucks");
    expect(alice.logo()).toMatchObject({ image: "reveal:Starbucks", complete: true });

    jest.advanceTimersByTime(TIMINGS.reveal);
    expect(alice.state()).toMatchObject({ phase: "guessing", round: 2, answer: "____-____" });
    expect(alice.logo()?.image).toBe("frame:Coca-Cola:0");
  });

  test("time running out reveals the answer", async () => {
    jest.useFakeTimers();
    const { alice } = setup();
    await startGame(alice);
    jest.advanceTimersByTime(alice.state().settings.guessTime * 1000);
    expect(alice.state()).toMatchObject({ phase: "reveal", answer: "Starbucks" });
    expect(alice.chats().at(-1)).toMatchObject({ text: "Nobody got it! It was Starbucks." });
  });

  test("a full game ends on the podium, gets recorded, then goes back to the lobby", async () => {
    jest.useFakeTimers();
    const recorded: Standing[][] = [];
    const { alice, bob } = setup({ onGameEnd: (_code, standings) => recorded.push(standings) });
    await startGame(alice, { type: "settings", settings: { rounds: 3 } });

    for (let i = 0; i < 3; i++) {
      bob.act({ type: "chat", text: ["starbucks", "coke", "netflix"][i]! });
      jest.advanceTimersByTime(alice.state().settings.guessTime * 1000);
      await settle();
      jest.advanceTimersByTime(TIMINGS.reveal);
    }
    expect(alice.state().phase).toBe("gameEnd");
    expect(recorded[0]).toEqual([
      { name: "bob", score: expect.any(Number), rank: 1 },
      { name: "alice", score: 0, rank: 2 },
    ]);

    jest.advanceTimersByTime(TIMINGS.gameEnd);
    expect(alice.state()).toMatchObject({ phase: "lobby", round: 0, answer: null });
    expect(alice.logo()).toBeNull();
  });

  test("logos don't repeat within a game", async () => {
    jest.useFakeTimers();
    const { alice } = setup();
    await startGame(alice, { type: "settings", settings: { rounds: 4 } });
    const seen: string[] = [];
    for (let i = 0; i < 4; i++) {
      seen.push(alice.logo()!.image);
      jest.advanceTimersByTime(alice.state().settings.guessTime * 1000);
      await settle();
      jest.advanceTimersByTime(TIMINGS.reveal);
    }
    expect(new Set(seen).size).toBe(4);
  });

  test("a slow render holds the next round until the logo is ready", async () => {
    jest.useFakeTimers();
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const fast = fakePreparer();
    const { alice } = setup({
      prepareRound: async (settings, exclude) => {
        await gate;
        return fast(settings, exclude);
      },
    });
    alice.act({ type: "start" });
    jest.advanceTimersByTime(TIMINGS.starting);
    expect(alice.state().phase).toBe("starting");

    release();
    await settle();
    expect(alice.state().phase).toBe("guessing");
  });

  test("failing renders send the room back to the lobby", async () => {
    jest.useFakeTimers();
    const errors = jest.spyOn(console, "error").mockImplementation(() => {});
    const { alice } = setup({ prepareRound: async () => Promise.reject(new Error("boom")) });
    alice.act({ type: "start" });
    for (let i = 0; i < 4; i++) await settle();
    expect(alice.state().phase).toBe("lobby");
    expect(alice.chats().at(-1)).toMatchObject({ tone: "danger" });
    errors.mockRestore();
  });

  test("a stale render from a cancelled game is ignored", async () => {
    jest.useFakeTimers();
    const { alice, bob } = setup();
    alice.act({ type: "start" });
    bob.leave();
    alice.leave(); // Room empties and is disposed before the render resolves.
    await settle();
    expect(alice.state().phase).toBe("starting");
  });

  test("players joining mid-round see the current logo", async () => {
    jest.useFakeTimers();
    const { alice, join } = setup();
    await startGame(alice);
    const carol = join("carol");
    expect(carol.logo()).toMatchObject({ image: "frame:Starbucks:0" });
  });

  test("an away player doesn't hold up the round", async () => {
    jest.useFakeTimers();
    const { alice, bob } = setup();
    await startGame(alice);
    alice.act({ type: "chat", text: "starbucks" });
    expect(alice.state().phase).toBe("guessing");
    bob.disconnect();
    expect(alice.state().phase).toBe("reveal");
  });

  test("away players are removed after a while; returning players keep their score", async () => {
    jest.useFakeTimers();
    const { room, alice, bob } = setup();
    await startGame(alice);
    bob.act({ type: "chat", text: "starbucks" });
    const score = bob.self().score;
    bob.leave();
    expect(alice.state().players).toHaveLength(1);

    const bob2 = connect(room, "bob");
    expect(bob2.self().score).toBe(score);

    bob2.disconnect();
    jest.advanceTimersByTime(AWAY_TIMEOUT_MS);
    expect(alice.state().players).toHaveLength(1);
  });

  test("a second tab takes over the seat", () => {
    const { room, bob } = setup();
    const bob2 = connect(room, "bob");
    expect(bob.closed).toHaveLength(1);
    expect(bob2.state().players).toHaveLength(2);
  });

  test("the host can kick a player, who then can't rejoin", () => {
    const { alice, bob, join } = setup();
    const carol = join("carol");
    const bobId = bob.state().selfId;

    carol.act({ type: "kick", playerId: bobId });
    expect(alice.state().players).toHaveLength(3);
    alice.act({ type: "kick", playerId: alice.state().selfId });
    expect(alice.state().players).toHaveLength(3);

    alice.act({ type: "kick", playerId: bobId });
    expect(bob.closed).toHaveLength(1);
    expect(alice.state().players.map((p) => p.name)).toEqual(["alice", "carol"]);
    expect(join("bob").result.ok).toBe(false);
  });

  test("only the host changes settings, and only in the lobby", async () => {
    jest.useFakeTimers();
    const { alice, bob } = setup();
    bob.act({ type: "settings", settings: { difficulty: "hard" } });
    expect(alice.state().settings.difficulty).toBe("medium");
    alice.act({ type: "settings", settings: { difficulty: "hard", categories: ["cars", "cars"] } });
    expect(bob.state().settings).toMatchObject({ difficulty: "hard", categories: ["cars"] });

    await startGame(alice);
    alice.act({ type: "settings", settings: { difficulty: "easy" } });
    expect(bob.state().settings.difficulty).toBe("hard");
  });

  test("the host leaving hands the crown to the next player", () => {
    const { alice, bob } = setup();
    alice.leave();
    expect(bob.self().isHost).toBe(true);
  });

  test("players can rename themselves", () => {
    const { alice, bob } = setup();
    bob.act({ type: "rename", name: "bobby" });
    expect(alice.state().players.map((p) => p.name)).toEqual(["alice", "bobby"]);
    expect(alice.chats().at(-1)).toMatchObject({ kind: "system", text: "bob is now bobby" });
  });

  test("reactions on chat messages are rate limited and visible to the audience", () => {
    jest.useFakeTimers();
    const { alice, bob } = setup();
    alice.act({ type: "chat", text: "hi" });
    const id = bob.chats().at(-1)!.id;
    bob.act({ type: "react", messageId: id, emoji: "🔥" });
    bob.act({ type: "react", messageId: id, emoji: "😂" });
    expect(alice.inbox.findLast((m) => m.type === "reactions")).toMatchObject({
      reactions: { "🔥": [bob.state().selfId] },
    });
    jest.advanceTimersByTime(REACTION_COOLDOWN_MS);
    bob.act({ type: "react", messageId: id, emoji: "😂" });
    expect(alice.inbox.findLast((m) => m.type === "reactions")).toMatchObject({
      reactions: { "😂": [bob.state().selfId] },
    });
  });

  test("live reactions only fly while a logo is on the board", async () => {
    jest.useFakeTimers();
    const { alice, bob } = setup();
    bob.act({ type: "liveReact", emoji: "🔥" });
    expect(alice.inbox.some((m) => m.type === "float")).toBe(false);

    await startGame(alice);
    bob.act({ type: "liveReact", emoji: "🔥" });
    bob.act({ type: "liveReact", emoji: "🔥" });
    expect(alice.inbox.filter((m) => m.type === "float")).toHaveLength(1);
    jest.advanceTimersByTime(LIVE_REACTION_COOLDOWN_MS);
    bob.act({ type: "liveReact", emoji: "🔥" });
    expect(alice.inbox.filter((m) => m.type === "float")).toHaveLength(2);
  });
});
