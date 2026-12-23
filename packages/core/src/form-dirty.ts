/**
 * Has the user typed anything into a form? Compares the current text values with the initial ones, ignoring
 * leading and trailing whitespace, so an untouched form (or one restored to its starting values) is never "dirty".
 * Used to ask "Discard changes?" before a mis-tap or Cancel throws away typed data.
 */
export function isFormDirty(initial: Readonly<Record<string, string>>, current: Readonly<Record<string, string>>): boolean {
  const keys = new Set([...Object.keys(initial), ...Object.keys(current)]);
  for (const key of keys) {
    if ((initial[key] ?? "").trim() !== (current[key] ?? "").trim()) return true;
  }
  return false;
}

/**
 * Fields show rounded numbers. While the text is still the one the form opened with, the exact stored number is kept
 * (0,35 g shown as "0,4" must not become 0,4 because the name was corrected); a changed text gives the typed number.
 */
export function editedNumber(text: string, shown: string, typed: number | null, stored: number | null | undefined): number | null {
  return text === shown ? (stored ?? null) : typed;
}
