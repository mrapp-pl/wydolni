// Parametry widżetów /embed/*: tylko biała lista wartości; wszystko inne wraca do domyślnych (nic z URL nie trafia do CSS ani HTML).
import { z } from "zod";

export const EMBED_DISTANCE_IDS = ["5k", "10k", "hm", "marathon"] as const;
export const EMBED_THEMES = ["light", "dark", "auto"] as const;

export type EmbedDistanceId = (typeof EMBED_DISTANCE_IDS)[number];
export type EmbedTheme = (typeof EMBED_THEMES)[number];
export type EmbedParams = { distance: EmbedDistanceId; theme: EmbedTheme };

export const EMBED_DEFAULTS: EmbedParams = { distance: "10k", theme: "auto" };

/** Pierwsza wartość parametru (Next daje `string | string[] | undefined`). */
const first = (v: unknown): unknown => (Array.isArray(v) ? v[0] : v);

const distance = z.preprocess(first, z.enum(EMBED_DISTANCE_IDS)).catch(EMBED_DEFAULTS.distance);
const theme = z.preprocess(first, z.enum(EMBED_THEMES)).catch(EMBED_DEFAULTS.theme);

/** Parsuje `searchParams` strony widżetu; nieznane lub złośliwe wartości dają domyślne. */
export function parseEmbedParams(raw: Record<string, unknown> | undefined): EmbedParams {
  return { distance: distance.parse(raw?.distance), theme: theme.parse(raw?.theme) };
}

/** Jedyna wiadomość widżetu do strony gospodarza: sama wysokość (liczba całkowita px), bez danych użytkownika. */
export const EMBED_HEIGHT_MESSAGE = "wydolni:height";

export function heightMessage(height: number): { type: typeof EMBED_HEIGHT_MESSAGE; height: number } | null {
  if (!Number.isFinite(height) || height <= 0) return null;
  return { type: EMBED_HEIGHT_MESSAGE, height: Math.min(Math.ceil(height), 5000) };
}
