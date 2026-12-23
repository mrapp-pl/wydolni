// After a failed save (#2244): move focus to the first field, in form order, that has an error. The field scrolls into
// view with the keyboard open, and a screen reader reads its label together with the error (the shared Field puts the
// error into its spoken label). No React Native import, so it stays a plain function.

type Focusable = { focus: () => void };

/** Focuses the first key of `order` with a truthy entry in `errors` whose input is mounted. Returns true when it did. */
export function focusFirstInvalid<K extends string>(
  order: readonly K[],
  errors: Partial<Record<K, unknown>>,
  inputs: Partial<Record<K, { current: Focusable | null } | null | undefined>>,
): boolean {
  for (const key of order) {
    if (!errors[key]) continue;
    const el = inputs[key]?.current;
    if (el) {
      el.focus();
      return true;
    }
  }
  return false;
}
