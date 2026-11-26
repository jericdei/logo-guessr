import { join } from "node:path";

export const config = {
  port: Number(process.env.PORT ?? 4000),
  databasePath: process.env.DATABASE_PATH ?? "logo-guessr.sqlite",
  corsOrigin: process.env.CORS_ORIGIN ?? "*",
  /** Folder with your own logos and their `logos.json` (see `logos/custom.ts`). Optional. */
  customLogosDir: process.env.CUSTOM_LOGOS_DIR ?? join(import.meta.dirname, "../custom-logos"),
} as const;
