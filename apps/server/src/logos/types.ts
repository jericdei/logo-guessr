import type { LogoCategory } from "@logo-guessr/shared";

/** How to draw a logo inside a 24×24 box (Simple Icons' coordinate system). */
export type LogoArt =
  /** A single-color vector shape. */
  | { kind: "path"; path: string; color: string }
  /** Any image (SVG, PNG, JPEG) as a data URI, fitted into the box. Transparent backgrounds work best. */
  | { kind: "image"; href: string; background?: string };

export interface Logo {
  /** Unique across all sources. */
  id: string;
  /** The answer players must type. */
  name: string;
  /** Other answers we accept. */
  aliases: string[];
  category: LogoCategory;
  art: LogoArt;
}
