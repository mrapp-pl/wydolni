/**
 * Sleep duration typed by a user → hours (decimal), or null when it cannot be read.
 * Accepts: 7,5 · 7.5 · 7:30 · 7h30 · 7 h 30 · 7 h 30 min · 7h · 450 min.
 * Result must be within 0–24 h. Minutes in "h:mm" form must be 0–59.
 */
export function parseSleepHours(text: string): number | null {
  const s = text.trim().toLowerCase().replace(/\s+/g, "");
  if (s === "") return null;
  let hours: number | null = null;

  let m = /^(\d+)(?:[.,](\d+))?$/.exec(s);
  if (m) hours = Number(`${m[1]}.${m[2] ?? "0"}`);

  if (hours === null && (m = /^(\d{1,2}):(\d{1,2})$/.exec(s))) {
    const minutes = Number(m[2]);
    if (minutes <= 59) hours = Number(m[1]) + minutes / 60;
  }
  if (hours === null && (m = /^(\d{1,2})(?:h|godz\.?)(?:(\d{1,2})(?:m|min\.?)?)?$/.exec(s))) {
    const minutes = m[2] === undefined ? 0 : Number(m[2]);
    if (minutes <= 59) hours = Number(m[1]) + minutes / 60;
  }
  if (hours === null && (m = /^(\d{1,4})(?:m|min\.?)$/.exec(s))) hours = Number(m[1]) / 60;

  if (hours === null || !Number.isFinite(hours) || hours < 0 || hours > 24) return null;
  return hours;
}
