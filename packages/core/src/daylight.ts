// Światło dzienne na bieg: wschód, zachód i koniec zmierzchu cywilnego dla miast PL (algorytm NOAA, ±2 min).
// Czyste funkcje, bez lokalizacji użytkownika — miasto wybiera się z listy. Czas lokalny Europe/Warsaw (CET/CEST)
// liczony regułą UE (ostatnia niedziela marca/października, 01:00 UTC), bez Intl.

import { addDays, isIsoDate } from "./calendar";

export interface DaylightCity {
  id: string;
  name: string;
  lat: number;
  lon: number;
}

export const DAYLIGHT_CITIES: readonly DaylightCity[] = [
  { id: "warszawa", name: "Warszawa", lat: 52.2297, lon: 21.0122 },
  { id: "krakow", name: "Kraków", lat: 50.0647, lon: 19.945 },
  { id: "lodz", name: "Łódź", lat: 51.7592, lon: 19.456 },
  { id: "wroclaw", name: "Wrocław", lat: 51.1079, lon: 17.0385 },
  { id: "poznan", name: "Poznań", lat: 52.4064, lon: 16.9252 },
  { id: "gdansk", name: "Gdańsk", lat: 54.352, lon: 18.6466 },
  { id: "szczecin", name: "Szczecin", lat: 53.4285, lon: 14.5528 },
  { id: "bydgoszcz", name: "Bydgoszcz", lat: 53.1235, lon: 18.0084 },
  { id: "lublin", name: "Lublin", lat: 51.2465, lon: 22.5684 },
  { id: "bialystok", name: "Białystok", lat: 53.1325, lon: 23.1688 },
  { id: "katowice", name: "Katowice", lat: 50.2649, lon: 19.0238 },
  { id: "rzeszow", name: "Rzeszów", lat: 50.0412, lon: 21.9991 },
  { id: "olsztyn", name: "Olsztyn", lat: 53.7784, lon: 20.4801 },
  { id: "kielce", name: "Kielce", lat: 50.8661, lon: 20.6286 },
  { id: "opole", name: "Opole", lat: 50.6751, lon: 17.9213 },
  { id: "zielona-gora", name: "Zielona Góra", lat: 51.9356, lon: 15.5062 },
];

export const DEFAULT_DAYLIGHT_CITY = "warszawa";

export function daylightCityById(id: string): DaylightCity | undefined {
  return DAYLIGHT_CITIES.find((c) => c.id === id);
}

const rad = (deg: number) => (deg * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

/** Ostatnia niedziela miesiąca (0-based) jako dzień miesiąca. */
function lastSunday(year: number, month: number): number {
  const last = new Date(Date.UTC(year, month + 1, 0));
  return last.getUTCDate() - last.getUTCDay();
}

/** Przesunięcie Europe/Warsaw względem UTC w minutach (60 zimą, 120 latem) dla dnia "YYYY-MM-DD" (o południu UTC). */
export function warsawOffsetMinutes(date: string): number {
  if (!isIsoDate(date)) throw new Error(`Niepoprawna data: ${date}`);
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  const noon = Date.UTC(y, m - 1, d, 12);
  const start = Date.UTC(y, 2, lastSunday(y, 2), 1);
  const end = Date.UTC(y, 9, lastSunday(y, 9), 1);
  return noon >= start && noon < end ? 120 : 60;
}

/** Minuty UTC (od północy) zdarzenia dla zenitu `zenithDeg`; null = zdarzenie nie występuje (noc/dzień polarny). */
function eventUtcMinutes(date: string, lat: number, lon: number, zenithDeg: number, rising: boolean): number | null {
  const [y, m, d] = date.split("-").map(Number) as [number, number, number];
  // doba juliańska o 12:00 UTC
  const jd = Date.UTC(y, m - 1, d, 12) / 86400000 + 2440587.5;
  const T = (jd - 2451545) / 36525;
  const L0 = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360;
  const M = 357.52911 + T * (35999.05029 - 0.0001537 * T);
  const e = 0.016708634 - T * (0.000042037 + 0.0000001267 * T);
  const Mr = rad(M);
  const C =
    Math.sin(Mr) * (1.914602 - T * (0.004817 + 0.000014 * T)) +
    Math.sin(2 * Mr) * (0.019993 - 0.000101 * T) +
    Math.sin(3 * Mr) * 0.000289;
  const trueLong = L0 + C;
  const omega = 125.04 - 1934.136 * T;
  const lambda = trueLong - 0.00569 - 0.00478 * Math.sin(rad(omega));
  const seconds = 21.448 - T * (46.815 + T * (0.00059 - T * 0.001813));
  const eps0 = 23 + (26 + seconds / 60) / 60;
  const eps = eps0 + 0.00256 * Math.cos(rad(omega));
  const decl = Math.asin(Math.sin(rad(eps)) * Math.sin(rad(lambda)));
  const y2 = Math.tan(rad(eps) / 2) ** 2;
  const eqTime =
    4 *
    deg(
      y2 * Math.sin(2 * rad(L0)) -
        2 * e * Math.sin(Mr) +
        4 * e * y2 * Math.sin(Mr) * Math.cos(2 * rad(L0)) -
        0.5 * y2 * y2 * Math.sin(4 * rad(L0)) -
        1.25 * e * e * Math.sin(2 * Mr),
    );
  const cosH = Math.cos(rad(zenithDeg)) / (Math.cos(rad(lat)) * Math.cos(decl)) - Math.tan(rad(lat)) * Math.tan(decl);
  if (cosH < -1 || cosH > 1) return null;
  const ha = deg(Math.acos(cosH));
  return 720 - 4 * (lon + (rising ? ha : -ha)) - eqTime;
}

const ZENITH_SUN = 90.833; // wschód/zachód z refrakcją
const ZENITH_CIVIL = 96; // zmierzch cywilny

export interface DaylightDay {
  date: string;
  cityId: string;
  /** minuty od północy czasu lokalnego Europe/Warsaw */
  civilDawn: number;
  sunrise: number;
  sunset: number;
  civilDusk: number;
  /** długość dnia (wschód→zachód) w minutach */
  dayLengthMin: number;
}

/** Wschód, zachód i zmierzch cywilny dla miasta i dnia; null dla nieznanego miasta lub błędnej daty. */
export function daylightForDay(cityId: string, date: string): DaylightDay | null {
  const city = daylightCityById(cityId);
  if (!city || !isIsoDate(date)) return null;
  const offset = warsawOffsetMinutes(date);
  const at = (zenith: number, rising: boolean) => {
    const utc = eventUtcMinutes(date, city.lat, city.lon, zenith, rising);
    return utc === null ? null : utc + offset;
  };
  const sunrise = at(ZENITH_SUN, true);
  const sunset = at(ZENITH_SUN, false);
  const civilDawn = at(ZENITH_CIVIL, true);
  const civilDusk = at(ZENITH_CIVIL, false);
  if (sunrise === null || sunset === null || civilDawn === null || civilDusk === null) return null;
  return { date, cityId, civilDawn, sunrise, sunset, civilDusk, dayLengthMin: sunset - sunrise };
}

/** Minuty od północy → "H:MM" (zaokrąglone do pełnej minuty, w obrębie doby). */
export function formatClockMinutes(minutes: number): string {
  if (!Number.isFinite(minutes)) return "";
  const total = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

/** Długość dnia w minutach → "7 h 45 min". */
export function formatDayLength(minutes: number): string {
  const total = Math.round(minutes);
  return `${Math.floor(total / 60)} h ${String(total % 60).padStart(2, "0")} min`;
}

/**
 * Najpóźniejszy start biegu trwającego `durationMin` minut, żeby skończyć przed zachodem słońca;
 * w wersji „zmierzch” przed końcem zmierzchu cywilnego. Zwraca minuty od północy lub null, gdy bieg się nie mieści w dniu.
 */
export function latestStartMinutes(day: DaylightDay, durationMin: number, until: "sunset" | "civilDusk" = "sunset"): number | null {
  if (!Number.isFinite(durationMin) || durationMin <= 0 || durationMin > 24 * 60) return null;
  const start = (until === "sunset" ? day.sunset : day.civilDusk) - durationMin;
  const dawn = until === "sunset" ? day.sunrise : day.civilDawn;
  return start >= dawn ? start : null;
}

/** Granice `daylightSeries`: zła liczba wierszy lub krok dają pustą listę, nie pętlę bez końca ani wyjątek. */
const MAX_SERIES_ROWS = 60;
const MAX_SERIES_STEP_DAYS = 366;

/** Dni co `stepDays` (domyślnie 14) od `from`, `count` wierszy — do tabeli „jak zmienia się światło”. */
export function daylightSeries(cityId: string, from: string, count = 9, stepDays = 14): DaylightDay[] {
  const rows: DaylightDay[] = [];
  if (!isIsoDate(from) || !daylightCityById(cityId)) return rows;
  if (!Number.isInteger(count) || count < 1 || count > MAX_SERIES_ROWS) return rows;
  if (!Number.isFinite(stepDays) || stepDays < 1 || stepDays > MAX_SERIES_STEP_DAYS) return rows;
  for (let i = 0; i < count; i++) {
    const row = daylightForDay(cityId, addDays(from, i * stepDays));
    if (row) rows.push(row);
  }
  return rows;
}

/** Rok odniesienia dla statycznej tabeli „światło w ciągu roku” (zmiana czasu wg reguły UE; wschody różnią się między latami o ≤ 1 min). */
export const DAYLIGHT_TABLE_YEAR = 2027;

/** Dwanaście wierszy (15. dzień każdego miesiąca) dla miasta i roku — statyczna tabela bez „dziś”. Pusta lista dla nieznanego miasta lub roku spoza 1901–2099. */
export function daylightMonthRows(cityId: string, year: number = DAYLIGHT_TABLE_YEAR): DaylightDay[] {
  if (!daylightCityById(cityId) || !Number.isInteger(year) || year < 1901 || year > 2099) return [];
  const rows: DaylightDay[] = [];
  for (let month = 1; month <= 12; month++) {
    const row = daylightForDay(cityId, `${year}-${String(month).padStart(2, "0")}-15`);
    if (row) rows.push(row);
  }
  return rows;
}
