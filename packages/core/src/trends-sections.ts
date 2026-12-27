// Sections of the Trends screen (ux-kierunek §5.5 order; web #2168 jumps to them, phone #2169 folds them).
// The phone remembers which sections are open, per device. "week" (the weekly notes) is always open.

export const TRENDS_SECTIONS = ["week", "form", "load", "weight", "sleep", "patterns", "charts"] as const;
export type TrendsSection = (typeof TRENDS_SECTIONS)[number];

/** Open by default: the week notes and the easy-run comparison; everything else opens on tap (#2169). */
export const DEFAULT_OPEN_SECTIONS: readonly TrendsSection[] = ["week", "form"];

const isSection = (value: unknown): value is TrendsSection => typeof value === "string" && (TRENDS_SECTIONS as readonly string[]).includes(value);

/** Saved preference (JSON from device storage) → open sections; anything broken = the default. Week is always in. */
export function parseOpenSections(raw: string | null): TrendsSection[] {
  if (raw === null) return [...DEFAULT_OPEN_SECTIONS];
  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return [...DEFAULT_OPEN_SECTIONS];
  }
  if (!Array.isArray(value)) return [...DEFAULT_OPEN_SECTIONS];
  const picked = new Set<TrendsSection>(["week", ...value.filter(isSection)]);
  return TRENDS_SECTIONS.filter((s) => picked.has(s));
}

/** Opens or closes one section; the week cannot be closed. Keeps the screen order. */
export function toggleOpenSection(open: readonly TrendsSection[], section: TrendsSection): TrendsSection[] {
  if (section === "week") return TRENDS_SECTIONS.filter((s) => open.includes(s) || s === "week");
  const next = new Set(open);
  if (next.has(section)) next.delete(section);
  else next.add(section);
  next.add("week");
  return TRENDS_SECTIONS.filter((s) => next.has(s));
}
