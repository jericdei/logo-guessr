import type { RoomSettings } from "@logo-guessr/shared";
import { pickOne } from "../game/random";
import { answerKeys } from "../game/text";
import { ERASE_TARGETS, type InkMap, planErasure } from "./eraser";
import { renderFrame, renderInkMap } from "./render";
import type { Logo } from "./types";

/** Everything a room needs to play one logo. Images are ready to send. */
export interface PreparedRound {
  logoId: string;
  answer: string;
  /** Normalized forms of every accepted answer (see `answerKeys`). */
  accepted: string[];
  /** PNG data URLs, most erased first: one at the start, then one per hint. */
  frames: string[];
  /** The untouched logo, shown when the round ends. */
  reveal: string;
}

/** Picks a logo the room hasn't seen this game and renders its frames. */
export type RoundPreparer = (settings: RoomSettings, exclude: ReadonlySet<string>) => Promise<PreparedRound>;

export function createRoundPreparer(logos: Logo[], random = Math.random): RoundPreparer {
  const inkMaps = new Map<string, Promise<InkMap>>();
  const inkMapFor = (logo: Logo) => {
    let map = inkMaps.get(logo.id);
    if (!map) {
      map = renderInkMap(logo.art);
      map.catch(() => inkMaps.delete(logo.id)); // Don't cache failures.
      inkMaps.set(logo.id, map);
    }
    return map;
  };

  return async (settings, exclude) => {
    const pool = logos.filter((logo) => settings.categories.includes(logo.category));
    if (pool.length === 0) throw new Error("No logos in the selected categories");
    const fresh = pool.filter((logo) => !exclude.has(logo.id));
    // Ran out of unseen logos in these categories: allow repeats rather than stop the game.
    const logo = pickOne(fresh.length ? fresh : pool, random);

    const plan = planErasure(await inkMapFor(logo), ERASE_TARGETS[settings.difficulty], settings.hints + 1, random);
    const [reveal, ...frames] = await Promise.all([
      renderFrame(logo.art, settings.colors, []),
      ...plan.stageStrokeCounts.map((count) => renderFrame(logo.art, settings.colors, plan.strokes.slice(0, count))),
    ]);
    return {
      logoId: logo.id,
      answer: logo.name,
      accepted: [...new Set([logo.name, ...logo.aliases].flatMap(answerKeys))],
      frames,
      reveal: reveal!,
    };
  };
}
