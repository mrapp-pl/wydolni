/**
 * Shared layout rules (UX direction §4). One place for the page rhythm so pages stop inventing their own.
 *
 *   PAGE_STACK   – vertical rhythm between blocks on a page: 24 px (`gap-6`), also header → first block.
 *   LIST_STACK   – between items of a list or grid: 12 px (`gap-3`).
 *   CARD_PAD     – inside a card: 16 px, 20 px from `sm`.
 *   H1 / H2 / LEAD – type roles: H1 = xl 24 bold, H2 = lg 18 semibold, lead = md 15 muted (never larger).
 *
 * Allowed gap steps follow the spacing scale 4/8/12/16/24/32/48 → `gap-1,2,3,4,6,8,12`.
 * `layout.test.ts` fails when a page template uses a step outside that scale.
 */
export const PAGE_STACK = "flex flex-col gap-6";
export const LIST_STACK = "flex flex-col gap-3";
export const CARD_PAD = "p-4 sm:p-5";

export const H1_CLASS = "text-xl font-bold text-ink [overflow-wrap:anywhere]";
export const H2_CLASS = "text-lg font-semibold text-ink";
export const LEAD_CLASS = "max-w-prose text-md text-muted";

/** Gap utilities (px = 4 × step) that page templates may use. */
export const ALLOWED_GAP_STEPS = ["1", "2", "3", "4", "6", "8", "12"] as const;

/** Panel screens ("kokpit"): header → blocks on a 16 px rhythm — denser than public pages, still on the spacing scale. */
export const PANEL_STACK = "flex flex-col gap-4";

/** Offset of anything pinned above the phone bottom navigation (3.5 rem bar + safe area). One literal for pinned bars (UX decision 31). */
export const ABOVE_BOTTOM_NAV = "bottom-[calc(3.5rem+env(safe-area-inset-bottom))]";

/** Search / filter text input: one look for every search field (control radius, visible focus, 44 px). */
export const SEARCH_INPUT_CLASS =
  "min-h-11 w-full rounded-control border border-line-strong bg-surface px-3 text-md text-ink placeholder:text-muted focus-visible:border-accent focus-visible:outline-offset-0";

/** Multi-line text input: same border, radius and focus as `Field` / search (line-strong ≥ 3:1). Add `min-h-*` / `resize-y` per use. */
export const TEXTAREA_CLASS =
  "w-full rounded-control border border-line-strong bg-surface px-3 py-2 text-md text-ink placeholder:text-muted focus-visible:border-accent focus-visible:outline-offset-0";
