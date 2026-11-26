import { renderAsync } from "@resvg/resvg-js";
import type { InkMap, Stroke } from "./eraser";
import type { LogoArt } from "./types";

/** Logos live in a 24×24 box; the board adds this much room around it. */
const PADDING = 2.5;
const BOX = 24;
const VIEW = `${-PADDING} ${-PADDING} ${BOX + 2 * PADDING} ${BOX + 2 * PADDING}`;
/** Side of the PNG sent to players. Phones show it at ~350px, desktops a bit larger. */
export const FRAME_SIZE = 480;
/** Resolution of the ink map used to plan the eraser (coarse is plenty, and fast). */
export const INK_MAP_SIZE = 96;

const LIGHT_BOARD = "#ffffff";
const DARK_BOARD = "#16142e";
/** Ink for every logo when the host turns brand colors off. */
const NEUTRAL_INK = "#1f1d36";

/** Pale brand colors (Snapchat yellow, …) would vanish on white, so they get a dark board. */
export function boardColor(art: LogoArt, colors: boolean): string {
  if (art.kind === "image") return art.background ?? LIGHT_BOARD;
  return colors && luminance(art.color) > 0.72 ? DARK_BOARD : LIGHT_BOARD;
}

function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => c / 255) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function artMarkup(art: LogoArt, colors: boolean): string {
  if (art.kind === "path") return `<path d="${art.path}" fill="${colors ? art.color : NEUTRAL_INK}"/>`;
  // Plain-ink mode repaints every pixel in the neutral ink. On the default white board, white
  // pixels are knocked out first, or a JPEG's solid background would become a black square.
  const mono = colors ? "" : ` filter="url(#${art.background ? "mono" : "mono-knockout"})"`;
  return `<image href="${art.href}" x="0" y="0" width="${BOX}" height="${BOX}" preserveAspectRatio="xMidYMid meet"${mono}/>`;
}

const MONO_FILTER = (() => {
  const [r, g, b] = [1, 3, 5].map((i) => (Number.parseInt(NEUTRAL_INK.slice(i, i + 2), 16) / 255).toFixed(3));
  const ink = `<feColorMatrix type="matrix" values="0 0 0 0 ${r} 0 0 0 0 ${g} 0 0 0 0 ${b} 0 0 0 1 0"/>`;
  // alpha × 3 − (r + g + b): white → transparent, any real color stays solid.
  const knockout = `<feColorMatrix type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 -1 -1 -1 3 0"/>`;
  const srgb = `color-interpolation-filters="sRGB"`;
  return `<filter id="mono" ${srgb}>${ink}</filter><filter id="mono-knockout" ${srgb}>${knockout}${ink}</filter>`;
})();

function strokeMarkup(strokes: Stroke[]): string {
  return strokes
    .map(({ points, width }) => {
      const d = points.map(([x, y], i) => `${i ? "L" : "M"}${(x * BOX).toFixed(2)} ${(y * BOX).toFixed(2)}`).join("");
      return `<path d="${d}" stroke="#000" stroke-width="${(width * BOX).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`;
    })
    .join("");
}

/**
 * Which pixels of the logo are ink, for planning the eraser: reasonably opaque, and not the same
 * color as the board (JPEGs and many PNGs come with a solid white background that isn't logo).
 */
export async function renderInkMap(art: LogoArt): Promise<InkMap> {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${BOX} ${BOX}">${artMarkup(art, true)}</svg>`;
  const image = await renderAsync(svg, { fitTo: { mode: "width", value: INK_MAP_SIZE } });
  const board = hexToRgb(boardColor(art, true));
  const px = image.pixels;
  const ink = new Uint8Array(INK_MAP_SIZE * INK_MAP_SIZE);
  for (let i = 0; i < ink.length; i++) {
    const [r, g, b, a] = [px[i * 4] ?? 0, px[i * 4 + 1] ?? 0, px[i * 4 + 2] ?? 0, px[i * 4 + 3] ?? 0];
    const differs = Math.abs(r - board[0]) + Math.abs(g - board[1]) + Math.abs(b - board[2]) > 60;
    ink[i] = a > 96 && differs ? 1 : 0;
  }
  return { size: INK_MAP_SIZE, ink };
}

function hexToRgb(hex: string): [number, number, number] {
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
}

/** The logo with `strokes` erased, as a PNG data URL. The erased parts show the bare board. */
export async function renderFrame(art: LogoArt, colors: boolean, strokes: Stroke[]): Promise<string> {
  const board = boardColor(art, colors);
  const full = `x="${-PADDING}" y="${-PADDING}" width="${BOX + 2 * PADDING}" height="${BOX + 2 * PADDING}"`;
  const mask = strokes.length
    ? `<mask id="eraser" maskUnits="userSpaceOnUse" ${full}><rect ${full} fill="#fff"/>${strokeMarkup(strokes)}</mask>`
    : "";
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${VIEW}"><defs>${MONO_FILTER}${mask}</defs>` +
    `<rect ${full} fill="${board}"/>` +
    `<g${strokes.length ? ` mask="url(#eraser)"` : ""}>${artMarkup(art, colors)}</g></svg>`;
  const image = await renderAsync(svg, { fitTo: { mode: "width", value: FRAME_SIZE } });
  return `data:image/png;base64,${Buffer.from(image.asPng()).toString("base64")}`;
}
