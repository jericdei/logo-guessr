/**
 * Game audio. Sound effects are short recordings in `public/sounds` (all CC0, see CREDITS.txt
 * there), decoded once and played through the Web Audio API so they can overlap.
 *
 * Background music streams through an <audio> element instead of being decoded whole (a decoded
 * minute of stereo is ~20 MB, too much on a phone). It is routed through the same AudioContext
 * because iOS ignores `audio.volume`, so a GainNode is the only way to set its level or fade it.
 *
 * Browsers only allow audio after the user interacts with the page, and our sounds are fired by
 * socket messages, never by a tap. So every tap (re)unlocks audio until it's running, and again
 * whenever iOS suspends it (backgrounding, calls, lock screen). See the bottom of this file.
 */

export const SFX = [
  "correct-self",
  "correct-other",
  "close",
  "your-turn",
  "turn-start",
  "turn-end",
  "game-over",
  "tick",
  "chat",
  "join",
  "leave",
  "reaction",
] as const;
export type Sfx = (typeof SFX)[number];

export interface AudioPrefs {
  music: boolean;
  sfx: boolean;
}

/** Bump when a file in public/sounds changes, so browsers fetch the new one. */
const SOUND_VERSION = 1;
const STORAGE_KEY = "logo-guessr:audio";
const MUSIC_VOLUME = 0.22;
const SFX_VOLUME = 0.6;
const MUSIC_FADE_SECONDS = 1.5;
/** The same SFX fired again within this window is skipped (e.g. a burst of reactions). */
const SFX_MIN_GAP_MS = 70;
const DEFAULT_PREFS: AudioPrefs = { music: true, sfx: true };

const soundUrl = (name: string) => `/sounds/${name}.mp3?v=${SOUND_VERSION}`;

// ── Preferences (per device) ─────────────────────────────────────────────

let prefs: AudioPrefs | null = null;
const prefListeners = new Set<() => void>();

function loadPrefs(): AudioPrefs {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Partial<AudioPrefs> | null;
    return {
      music: typeof stored?.music === "boolean" ? stored.music : DEFAULT_PREFS.music,
      sfx: typeof stored?.sfx === "boolean" ? stored.sfx : DEFAULT_PREFS.sfx,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

function getPrefs(): AudioPrefs {
  if (typeof window === "undefined") return DEFAULT_PREFS;
  prefs ??= loadPrefs();
  return prefs;
}

// ── The shared AudioContext ──────────────────────────────────────────────

type AudioContextClass = typeof AudioContext;

let context: AudioContext | null = null;
let sfxBus: GainNode | null = null;

function audioContextClass(): AudioContextClass | null {
  if (typeof window === "undefined") return null;
  // Older iOS Safari (< 14.5) only has the prefixed constructor.
  return (
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextClass }).webkitAudioContext ?? null
  );
}

/** The page's one AudioContext, created on first use and resumed whenever it isn't running. */
function audio(): AudioContext | null {
  const Context = audioContextClass();
  if (!Context) return null;
  if (!context) {
    context = new Context();
    sfxBus = context.createGain();
    sfxBus.gain.value = SFX_VOLUME;
    sfxBus.connect(context.destination);
  }
  // "interrupted" is iOS-only: a phone call, Siri, or the app going to the background.
  if ((context.state as string) !== "running") void context.resume().catch(() => {});
  return context;
}

// ── Sound effects ────────────────────────────────────────────────────────

const samples = new Map<Sfx, AudioBuffer>();
const loading = new Map<Sfx, Promise<AudioBuffer | null>>();
const lastPlayed = new Map<Sfx, number>();

/** The callback form of decodeAudioData works everywhere; older Safari has no promise version. */
const decode = (ctx: AudioContext, data: ArrayBuffer) =>
  new Promise<AudioBuffer>((resolve, reject) => ctx.decodeAudioData(data, resolve, reject));

function loadSample(ctx: AudioContext, name: Sfx): Promise<AudioBuffer | null> {
  const cached = samples.get(name);
  if (cached) return Promise.resolve(cached);
  let pending = loading.get(name);
  if (!pending) {
    pending = fetch(soundUrl(name))
      .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error(res.statusText))))
      .then((data) => decode(ctx, data))
      .then((buffer) => {
        samples.set(name, buffer);
        return buffer;
      })
      .catch(() => null)
      .finally(() => loading.delete(name)); // A failed load is retried next time.
    loading.set(name, pending);
  }
  return pending;
}

function playSfx(name: Sfx): void {
  if (!getPrefs().sfx) return;
  const now = performance.now();
  if (now - (lastPlayed.get(name) ?? Number.NEGATIVE_INFINITY) < SFX_MIN_GAP_MS) return;
  lastPlayed.set(name, now);

  const ctx = audio();
  if (!ctx || !sfxBus) return;
  const bus = sfxBus;
  const start = (buffer: AudioBuffer | null) => {
    if (!buffer) return;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(bus);
    source.start();
  };
  const sample = samples.get(name);
  if (sample) start(sample);
  else void loadSample(ctx, name).then(start);
}

function preloadSfx(): void {
  if (!getPrefs().sfx) return;
  const ctx = audio();
  if (ctx) for (const name of SFX) void loadSample(ctx, name);
}

// ── Background music ─────────────────────────────────────────────────────

let musicEl: HTMLAudioElement | null = null;
let musicGain: GainNode | null = null;
let musicWanted = false;
let musicUnlocked = false;
let fadeId = 0;

function musicDeck(): HTMLAudioElement | null {
  if (musicEl) return musicEl;
  if (typeof window === "undefined") return null;
  const el = new Audio();
  el.loop = true;
  el.preload = "none";
  el.setAttribute("playsinline", "");
  const ctx = audio();
  if (ctx) {
    musicGain = ctx.createGain();
    musicGain.gain.value = 0;
    ctx.createMediaElementSource(el).connect(musicGain).connect(ctx.destination);
  } else {
    el.volume = 0;
  }
  musicEl = el;
  return el;
}

/** Fades the music to `to` (0 = silent, then paused). */
function fadeMusic(to: number): void {
  const el = musicEl;
  if (!el) return;
  const id = ++fadeId;
  const gain = musicGain;
  if (gain) {
    const now = gain.context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setValueAtTime(gain.gain.value, now);
    gain.gain.linearRampToValueAtTime(to, now + MUSIC_FADE_SECONDS);
  } else {
    el.volume = to; // No Web Audio: switch without a fade.
  }
  if (to === 0) {
    setTimeout(
      () => {
        if (fadeId === id) el.pause();
      },
      MUSIC_FADE_SECONDS * 1000 + 100,
    );
  }
}

/** Brings the music in line with what the page wants, the preference and page visibility. */
function applyMusic(): void {
  if (typeof window === "undefined") return;
  const shouldPlay = musicWanted && getPrefs().music && document.visibilityState === "visible";
  if (!shouldPlay) return fadeMusic(0);
  const el = musicDeck();
  if (!el) return;
  if (!el.src.includes("/sounds/music.mp3")) el.src = soundUrl("music");
  audio();
  // Rejected until a tap unlocks audio; `unlock` calls this again.
  el.play().then(
    () => fadeMusic(MUSIC_VOLUME),
    () => {},
  );
}

// ── Public API ───────────────────────────────────────────────────────────

export const sound = {
  play: playSfx,
  /** Warm the cache so the first play of each effect isn't delayed by a fetch. */
  preload: preloadSfx,
  getPrefs,
  setPrefs(patch: Partial<AudioPrefs>): void {
    prefs = { ...getPrefs(), ...patch };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Storage unavailable (private mode): the choice still holds for this session.
    }
    // Toggling happens in a tap, so audio can be unlocked right here.
    unlock();
    applyMusic();
    for (const listener of prefListeners) listener();
  },
  subscribe(listener: () => void): () => void {
    prefListeners.add(listener);
    return () => prefListeners.delete(listener);
  },
  /** Ask for background music while a screen is mounted; the user's preference still applies. */
  setMusicWanted(wanted: boolean): void {
    musicWanted = wanted;
    applyMusic();
  },
};

// ── Unlocking audio on phones ────────────────────────────────────────────

/**
 * Mobile browsers keep an AudioContext suspended until it's resumed inside a tap, and iOS also
 * wants a sound actually started in that tap. The same goes for the music element: playing it
 * once inside a tap lets it play later without one.
 */
function unlock(): void {
  const { sfx, music } = getPrefs();
  if (!sfx && !music) return;
  const ctx = audio();
  if (ctx && ctx.state !== "running") {
    const silence = ctx.createBufferSource();
    silence.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
    silence.connect(ctx.destination);
    silence.start(0);
  }
  if (music && musicWanted && !musicUnlocked) {
    const el = musicDeck();
    if (!el) return;
    if (!el.src.includes("/sounds/music.mp3")) el.src = soundUrl("music");
    musicUnlocked = true;
    el.play().then(
      () => applyMusic(),
      () => {
        musicUnlocked = false; // Try again on the next tap.
      },
    );
  }
}

if (typeof window !== "undefined") {
  // iOS routes Web Audio through the ringer, so the silent switch mutes it.
  // "playback" makes it behave like media audio instead.
  const audioSession = (navigator as unknown as { audioSession?: { type: string } }).audioSession;
  if (audioSession) audioSession.type = "playback";

  for (const event of ["pointerdown", "touchend", "keydown"]) {
    window.addEventListener(event, unlock, { capture: true, passive: true });
  }
  document.addEventListener("visibilitychange", applyMusic);
}
