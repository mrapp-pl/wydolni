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
