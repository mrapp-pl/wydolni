// Europe/Warsaw clock rule in one small module (no heavy imports) so ical.ts and activity-model.ts share it.
// EU rule: summer time from the last Sunday of March 01:00 UTC to the last Sunday of October 01:00 UTC.

function lastSundayUtc(year: number, monthIndex: number): number {
  const lastDay = new Date(Date.UTC(year, monthIndex + 1, 0));
  const back = lastDay.getUTCDay();
  return Date.UTC(year, monthIndex, lastDay.getUTCDate() - back, 1, 0, 0);
}

/** Przesunięcie Europe/Warsaw względem UTC w minutach (60 zimą, 120 latem) dla chwili UTC. */
export function warsawOffsetMinutes(utcMs: number): number {
  const year = new Date(utcMs).getUTCFullYear();
  const summer = utcMs >= lastSundayUtc(year, 2) && utcMs < lastSundayUtc(year, 9);
  return summer ? 120 : 60;
}

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{1,2}):(\d{2})$/;

/** Data i godzina wpisane w Polsce → ISO UTC; null dla niepoprawnych wartości. */
export function warsawDateTimeToIso(date: string, time = "12:00"): string | null {
  const d = DATE_RE.exec(date.trim());
  const tm = TIME_RE.exec(time.trim());
  if (!d || !tm) return null;
  const [y, mo, da, h, mi] = [Number(d[1]), Number(d[2]), Number(d[3]), Number(tm[1]), Number(tm[2])];
  if (mo < 1 || mo > 12 || da < 1 || da > 31 || h > 23 || mi > 59) return null;
  const asUtc = Date.UTC(y, mo - 1, da, h, mi);
  if (new Date(asUtc).getUTCDate() !== da) return null;
  // Najpierw zgadujemy offset z czasu „jakby UTC”, potem poprawiamy (zmiana czasu w nocy).
  let ms = asUtc - warsawOffsetMinutes(asUtc) * 60_000;
  ms = asUtc - warsawOffsetMinutes(ms) * 60_000;
  return new Date(ms).toISOString();
}

