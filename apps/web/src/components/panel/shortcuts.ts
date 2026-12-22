// Panel keyboard shortcuts (#2175): one table and one decision function, shared by the listener, the help dialog
// and the tests. Additive only — every target stays reachable with Tab and the menu.
import { ADD_WORKOUT_HASH } from "@/components/journal/links";
import { MEAL_FOCUS_HREF, mealFocusHref } from "@/components/nutrition/focus-link";

/** Event the quick jump (PanelJump) listens to, so "/" opens the same dialog as Ctrl/Cmd+K. */
export const OPEN_JUMP_EVENT = "wydolni:open-jump";

export type ShortcutId = "meal" | "workout" | "weight";

export const PANEL_SHORTCUTS: readonly { key: string; id: ShortcutId; href: string }[] = [
  { key: "n", id: "meal", href: MEAL_FOCUS_HREF },
  { key: "t", id: "workout", href: `/app/dziennik${ADD_WORKOUT_HASH}` },
  { key: "w", id: "weight", href: "/app/zywienie#waga" },
];

export interface KeyLike {
  key: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  target: EventTarget | null;
  /** an IME is composing (Polish diacritics on some layouts) */
  isComposing?: boolean;
}

/** True while the user types: inputs, text areas, selects and editable content never trigger shortcuts. */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof (target as Element).closest !== "function") return false;
  const el = target as HTMLElement;
  if (el.isContentEditable) return true;
  return el.closest("input, textarea, select, [contenteditable=''], [contenteditable='true']") !== null;
}

/** Device preference: single-key shortcuts can be turned off (WCAG 2.1.4, e.g. for speech input). Stored only when off. */
export const SHORTCUTS_OFF_KEY = "wydolni:shortcuts-off";

export function shortcutsOff(): boolean {
  try {
    return window.localStorage.getItem(SHORTCUTS_OFF_KEY) === "1";
  } catch {
    return false;
  }
}

export function setShortcutsOff(off: boolean): void {
  try {
    if (off) window.localStorage.setItem(SHORTCUTS_OFF_KEY, "1");
    else window.localStorage.removeItem(SHORTCUTS_OFF_KEY);
  } catch {
    // blocked storage: the choice lasts until the page is reloaded
  }
}

/** What a key press means in the panel: a shortcut, the help list ("?"), the quick jump ("/") or nothing. */
export function panelKeyAction(e: KeyLike): { kind: "go"; href: string } | { kind: "help" } | { kind: "jump" } | null {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || isTypingTarget(e.target)) return null;
  if (e.key === "?") return { kind: "help" };
  if (e.key === "/") return { kind: "jump" };
  const hit = PANEL_SHORTCUTS.find((s) => s.key === e.key);
  return hit ? { kind: "go", href: hit.href } : null;
}

/** Where a shortcut leads from the current page: on the nutrition screen it stays on the day that is open there. */
export function shortcutTarget(href: string, here: { pathname: string; search: string }): string {
  const onNutrition = here.pathname === new URL(href, "https://panel.invalid").pathname;
  return href === MEAL_FOCUS_HREF && onNutrition ? mealFocusHref(here.search) : href;
}
