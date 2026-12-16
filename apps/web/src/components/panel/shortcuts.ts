// Panel keyboard shortcuts (#2175): one table and one decision function, shared by the listener, the help dialog
// and the tests. Additive only — every target stays reachable with Tab and the menu.
import { ADD_WORKOUT_HASH } from "@/components/journal/links";
import { MEAL_FOCUS_HREF } from "@/components/nutrition/focus-link";

/** Event the quick jump (PanelJump) listens to, so "/" opens the same dialog as Ctrl/Cmd+K. */
export const OPEN_JUMP_EVENT = "wydolni:open-jump";

export type ShortcutId = "meal" | "workout" | "weight";

export const PANEL_SHORTCUTS: readonly { key: string; id: ShortcutId; href: string }[] = [
  { key: "n", id: "meal", href: MEAL_FOCUS_HREF },
  { key: "t", id: "workout", href: `/app/dziennik${ADD_WORKOUT_HASH}` },
  { key: "w", id: "weight", href: "/app/zywienie#wellness" },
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

/** What a key press means in the panel: a shortcut, the help list ("?"), the quick jump ("/") or nothing. */
export function panelKeyAction(e: KeyLike): { kind: "go"; href: string } | { kind: "help" } | { kind: "jump" } | null {
  if (e.ctrlKey || e.metaKey || e.altKey || e.isComposing || isTypingTarget(e.target)) return null;
  if (e.key === "?") return { kind: "help" };
  if (e.key === "/") return { kind: "jump" };
  const hit = PANEL_SHORTCUTS.find((s) => s.key === e.key);
  return hit ? { kind: "go", href: hit.href } : null;
}
