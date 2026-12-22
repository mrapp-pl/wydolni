// Eksport do kalendarza: plik iCalendar (RFC 5545) ze startami i dniami planu.
// Zdarzenia z godziną mają strefę Europe/Warsaw (VTIMEZONE w pliku), bez godziny — całodniowe.
// UID jest stały (z id rekordu), więc ponowny import aktualizuje wpisy zamiast je dublować.

import { addDays } from "./calendar";
import { clockAt, parseClockTime } from "./race-day";

export interface ICalEvent {
  /** stały identyfikator (bez domeny — dokleja ją `buildICalendar`) */
  uid: string;
  summary: string;
  /** dzień "YYYY-MM-DD" */
  date: string;
  /** godzina lokalna "HH:MM" w Europe/Warsaw; brak = wydarzenie całodniowe */
  startTime?: string | null;
  durationMin?: number;
  description?: string | null;
  location?: string | null;
  url?: string | null;
  /** powtarzaj co tydzień przez tyle tygodni (RRULE:FREQ=WEEKLY;COUNT=n); brak = jednorazowe */
  weeklyCount?: number;
  /** numer wersji wydarzenia (SEQUENCE); rośnie przy każdej zmianie, żeby klient podmienił wpis */
  sequence?: number;
  /** ostatnia zmiana rekordu (ISO UTC) → DTSTAMP i LAST-MODIFIED w kanale (stabilne między odczytami) */
  updatedAt?: string;
}

export const ICAL_DOMAIN = "wydolni.app";
const TZID = "Europe/Warsaw";

// Reguły czasu letniego w UE od 1996 r. (ostatnia niedziela marca i października).
const VTIMEZONE = [
  "BEGIN:VTIMEZONE",
  `TZID:${TZID}`,
  "BEGIN:DAYLIGHT",
  "TZOFFSETFROM:+0100",
  "TZOFFSETTO:+0200",
  "TZNAME:CEST",
  "DTSTART:19700329T020000",
  "RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU",
  "END:DAYLIGHT",
  "BEGIN:STANDARD",
  "TZOFFSETFROM:+0200",
  "TZOFFSETTO:+0100",
  "TZNAME:CET",
  "DTSTART:19701025T030000",
  "RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU",
  "END:STANDARD",
  "END:VTIMEZONE",
];

/** Tekst wartości wg RFC 5545 § 3.3.11: \\ ; , i nowe linie. */
export function escapeText(value: string): string {
  return stripControl(value.replace(/\r\n?|\n/g, "\n"), true)
    .replace(/\\/g, "\\\\")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,")
    .replace(/\n/g, "\\n");
}

/** Usuwa znaki sterujące (CR, LF, TAB itd.); `keepLf` zostawia \n do późniejszego zapisu jako "\\n". */
function stripControl(value: string, keepLf = false): string {
  // eslint-disable-next-line no-control-regex
  return value.replace(keepLf ? /[\u0000-\u0009\u000B-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g, "");
}

const utf8Length = (cp: number) => (cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4);

/** Zawijanie linii po 75 oktetach UTF-8 (bez rozcinania znaku), kontynuacja od spacji. */
export function foldLine(line: string): string {
  const parts: string[] = [];
  let current = "";
  let octets = 0;
  for (const ch of line) {
    const len = utf8Length(ch.codePointAt(0)!);
    const limit = parts.length === 0 ? 75 : 74; // linia kontynuacji zaczyna się od spacji
    if (octets + len > limit) {
      parts.push(current);
      current = "";
      octets = 0;
    }
    current += ch;
    octets += len;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/** Upper bounds so one bad record can never produce a runaway or throwing event. */
export const ICAL_MAX_DURATION_MIN = 1440;
export const ICAL_MAX_WEEKLY_COUNT = 520;
const DEFAULT_DURATION_MIN = 60;

function safeDuration(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return DEFAULT_DURATION_MIN;
  return Math.min(ICAL_MAX_DURATION_MIN, Math.max(1, Math.round(value)));
}

/** Number of weekly repeats, or null for a one-off event (missing, non-finite or ≤ 1). */
function safeWeeklyCount(value: number | undefined): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 1) return null;
  return Math.min(ICAL_MAX_WEEKLY_COUNT, Math.floor(value));
}

function safeSequence(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

const compactDate = (date: string) => date.replace(/-/g, "");

function utcStamp(now: Date): string {
  return now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

const MIN_MS = 60_000;

/** Last Sunday of the month at 01:00 UTC (EU summer-time switch instant). */
function euSwitchUtc(year: number, monthIndex: number): number {
  const last = new Date(Date.UTC(year, monthIndex + 1, 0, 1, 0, 0));
  return last.getTime() - last.getUTCDay() * 86_400_000;
}

function warsawOffsetMinAtUtc(utcMs: number): number {
  const year = new Date(utcMs).getUTCFullYear();
  return utcMs >= euSwitchUtc(year, 2) && utcMs < euSwitchUtc(year, 9) ? 120 : 60;
}

/** Wall-clock "YYYYMMDDTHHMMSS" of the real instant `durationMin` after a Warsaw local start (DST-safe). */
function localEndDateTime(date: string, startMin: number, durationMin: number): string {
  const [y = 0, m = 1, d = 1] = date.split("-").map(Number);
  const wall = Date.UTC(y, m - 1, d, 0, startMin);
  const cet = wall - 60 * MIN_MS;
  const startUtc = warsawOffsetMinAtUtc(cet) === 120 ? wall - 120 * MIN_MS : cet;
  const endUtc = startUtc + durationMin * MIN_MS;
  const local = new Date(endUtc + warsawOffsetMinAtUtc(endUtc) * MIN_MS);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${local.getUTCFullYear()}${pad(local.getUTCMonth() + 1)}${pad(local.getUTCDate())}T${pad(local.getUTCHours())}${pad(local.getUTCMinutes())}00`;
}

function localDateTime(date: string, minutesFromMidnight: number): string {
  const { time, dayOffset } = clockAt(minutesFromMidnight);
  return `${compactDate(addDays(date, dayOffset))}T${time.replace(":", "")}00`;
}

/** Plik .ics (linie CRLF). `now` → DTSTAMP (wymagany przez RFC). */
export function buildICalendar(events: readonly ICalEvent[], options: { now: Date; name?: string }): string {
  return render(events, { stampFor: () => utcStamp(options.now), name: options.name, feed: false });
}

/** Najwcześniejsza poprawna data używana, gdy rekord nie ma `updatedAt` (stały DTSTAMP = kanał bez losowości). */
const FEED_EPOCH = "19700101T000000Z";
/** Jak często klient ma odświeżać kanał (RFC 7986 REFRESH-INTERVAL; Google ignoruje, Apple respektuje). */
export const FEED_REFRESH = "PT6H";

/**
 * Kanał subskrypcji (webcal / „dodaj z URL”): ten sam wejściowy zestaw zdarzeń daje identyczny plik bajt w bajt.
 * UID jest stały, SEQUENCE i DTSTAMP pochodzą z rekordu (nie z zegara), więc zmiana rekordu podmienia wpis,
 * a brak zmian nic nie zmienia. Zdarzenia sortujemy po dacie i UID.
 */
export function buildFeed(events: readonly ICalEvent[], options: { name: string }): string {
  const sorted = [...events].sort((a, b) => a.date.localeCompare(b.date) || a.uid.localeCompare(b.uid));
  return render(sorted, {
    stampFor: (e) => {
      const ms = e.updatedAt ? Date.parse(e.updatedAt) : NaN;
      return Number.isFinite(ms) ? utcStamp(new Date(ms)) : FEED_EPOCH;
    },
    name: options.name,
    feed: true,
  });
}

function render(
  events: readonly ICalEvent[],
  options: { stampFor: (e: ICalEvent) => string; name?: string; feed: boolean },
): string {
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Wydolni//Kalendarz//PL", "CALSCALE:GREGORIAN", "METHOD:PUBLISH"];
  if (options.name) lines.push(`X-WR-CALNAME:${escapeText(options.name)}`);
  if (options.feed) lines.push(`REFRESH-INTERVAL;VALUE=DURATION:${FEED_REFRESH}`, `X-PUBLISHED-TTL:${FEED_REFRESH}`);
  lines.push(`X-WR-TIMEZONE:${TZID}`);
  const timed = events.some((e) => e.startTime && parseClockTime(e.startTime) !== null);
  if (timed) lines.push(...VTIMEZONE);
  for (const e of events) {
    const stamp = options.stampFor(e);
    const start = e.startTime ? parseClockTime(e.startTime) : null;
    lines.push("BEGIN:VEVENT", `UID:${stripControl(e.uid)}@${ICAL_DOMAIN}`, `DTSTAMP:${stamp}`);
    if (options.feed) lines.push(`SEQUENCE:${safeSequence(e.sequence)}`, `LAST-MODIFIED:${stamp}`);
    if (start !== null) {
      const duration = safeDuration(e.durationMin);
      lines.push(`DTSTART;TZID=${TZID}:${localDateTime(e.date, start)}`, `DTEND;TZID=${TZID}:${localEndDateTime(e.date, start, duration)}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${compactDate(e.date)}`, `DTEND;VALUE=DATE:${compactDate(addDays(e.date, 1))}`);
    }
    const repeats = safeWeeklyCount(e.weeklyCount);
    if (repeats !== null) lines.push(`RRULE:FREQ=WEEKLY;COUNT=${repeats}`);
    lines.push(`SUMMARY:${escapeText(e.summary)}`);
    if (e.description) lines.push(`DESCRIPTION:${escapeText(e.description)}`);
    if (e.location) lines.push(`LOCATION:${escapeText(e.location)}`);
    if (e.url) { const url = stripControl(e.url); if (url) lines.push(`URL:${url}`); };
    lines.push("TRANSP:" + (start !== null ? "OPAQUE" : "TRANSPARENT"), "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
