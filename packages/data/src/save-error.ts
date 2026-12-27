// What a failed write means for a long import: is this one record bad, or is there no point in trying the next one?
// Codes only (Postgres / PostgREST / DOM), never the content of the row.

export type SaveErrorKind =
  /** the database refused this row (a value out of range); other rows are fine */
  | "rejected"
  /** no connection or the server is busy; worth trying again */
  | "connection"
  /** signed out or no right to write; every next row would fail too */
  | "session"
  /** the browser's storage is full (local mode); every next row would fail too */
  | "storage";

const isQuota = (error: unknown): boolean =>
  error instanceof Error && (error.name === "QuotaExceededError" || error.name === "NS_ERROR_DOM_QUOTA_REACHED");

/** null = not an error of saving (a bug or an unknown failure). */
export function saveErrorKind(error: unknown): SaveErrorKind | null {
  if (isQuota(error)) return "storage";
  if (!(error instanceof Error) || error.name !== "AccountDataError") return null;
  const code = String((error as Error & { code?: unknown }).code ?? "");
  if (/^2[23]/.test(code)) return "rejected";
  if (code === "401" || code === "42501" || /^PGRST30/.test(code)) return "session";
  return "connection";
}
