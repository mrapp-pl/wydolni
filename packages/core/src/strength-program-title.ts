// Program rename in the coach editor. Pure: trims, collapses inner whitespace, caps the length and says whether
// the result is worth saving. The raw text the coach typed is otherwise kept as is.

export const PROGRAM_TITLE_MAX = 80;

/** The title to save, or `null` when the input is empty or equals the current title (nothing to write). */
export function nextProgramTitle(input: string, current: string): string | null {
  const title = input.replace(/\s+/g, " ").trim().slice(0, PROGRAM_TITLE_MAX).trim();
  if (title === "" || title === current.trim()) return null;
  return title;
}
