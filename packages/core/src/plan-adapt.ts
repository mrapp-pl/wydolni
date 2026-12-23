// Wyjaśnialna adaptacja planu: „Nie czuję się na 100%” (zmęczenie, choroba, ból) i opuszczony akcent.
// Same reguły, bez AI. Każda zmiana ma kod powodu, z którego UI składa zdanie „zmieniliśmy X, bo Y”.
// Zasady (powszechne w trenerstwie biegowym):
// - zmęczenie: akcent → trucht regeneracyjny (~70% km), długi bieg → ~75% km; spokojne biegi bez zmian;
// - choroba: w oknie choroby nic (odpoczynek), potem 3 dni łagodnego powrotu (~60% km, bez akcentów);
// - ból: w oknie odpoczynek i rada konsultacji; powrotu nie układamy automatycznie;
// - opuszczony akcent lub długi bieg: przenosimy na wolny dzień w tym samym tygodniu (do 2 dni naprzód), jeśli
//   sąsiednie dni nie są ciężkie, tydzień nie robi się za pełny i nie zbliża się start; inaczej nie nadrabiamy —
//   pomijamy. Opuszczony spokojny bieg: pominięty;
// - start nigdy nie jest zmieniany automatycznie.

import { addDays, daysBetween, startOfWeek } from "./calendar";
import { getUnit } from "./catalog";

export type AdaptStatus = "planned" | "done" | "changed" | "skipped";

export interface AdaptDay {
  id: string;
  date: string;
  /** kod jednostki z katalogu albo null */
  unit: string | null;
  distanceKm: number;
  durationS: number;
  kind: "run" | "race";
  status: AdaptStatus;
}

export type FeelingReason = "tired" | "ill" | "pain";

export type AdaptReason =
  | "tiredQuality"
  | "tiredLong"
  | "illRest"
  | "illReturn"
  | "breakReturn"
  | "painRest"
  | "missedMove"
  | "missedDrop"
  | "missedEasy"
  | "plannedMove"
  | "minimum"
  | "raceKept"
  | "pauseShift"
  | "pauseDrop"
  | "availableDrop"
  | "availableEase"
  | "adherenceEase";

export type AdaptChange =
  | { id: string; date: string; action: "skip"; reason: AdaptReason }
  /** zamiana na spokojny bieg: nowy kod jednostki (E4 = trucht regeneracyjny) i km albo czas */
  | { id: string; date: string; action: "ease"; unit: string; distanceKm: number; durationS: number; reason: AdaptReason }
  /** krótszy bieg tej samej jednostki */
  | { id: string; date: string; action: "shorten"; distanceKm: number; durationS: number; reason: AdaptReason }
  | { id: string; date: string; action: "move"; toDate: string; reason: AdaptReason }
  /** „wersja minimum”: 10 minut; `unit` = nowa jednostka (trucht) albo null = zostaje dotychczasowa */
  | { id: string; date: string; action: "minimum"; unit: string | null; durationS: number; reason: AdaptReason }
  /** bez zmiany, tylko informacja (start) */
  | { id: string; date: string; action: "keep"; reason: AdaptReason };

/** Trucht regeneracyjny z katalogu — zamiennik akcentu przy zmęczeniu i w powrocie po chorobie. */
export const EASE_UNIT = "E4";
export const FEELING_FACTORS = { tiredQuality: 0.7, tiredLong: 0.75, illReturn: 0.6 } as const;
/** Dni łagodnego powrotu po chorobie. */
export const ILL_RETURN_DAYS = 3;

/** Długość „wersji minimum” treningu. */
export const MINIMUM_SESSION_S = 10 * 60;

/** Km do pół kilometra, co najmniej 3 km (krótszy bieg nie ma sensu jako trening). */
const halfKm = (km: number) => Math.max(3, Math.round(km * 2) / 2);
/** Czas do pełnych 5 minut, co najmniej 20 min. */
const fiveMin = (s: number) => Math.max(20 * 60, Math.round(s / 300) * 300);

export const isQualityDay = (d: Pick<AdaptDay, "unit" | "kind">) => d.kind === "run" && !!d.unit && getUnit(d.unit)?.quality === true;
export const isLongDay = (d: Pick<AdaptDay, "unit" | "kind">) => d.kind === "run" && !!d.unit && getUnit(d.unit)?.long === true;
export const isHard = (d: AdaptDay) => d.kind === "race" || isQualityDay(d) || isLongDay(d);

function scaled(d: AdaptDay, factor: number): { distanceKm: number; durationS: number } {
  return {
    distanceKm: d.distanceKm > 0 ? halfKm(d.distanceKm * factor) : 0,
    durationS: d.distanceKm > 0 || d.durationS <= 0 ? 0 : fiveMin(d.durationS * factor),
  };
}

/** Plan dni od `from` przez `days` dni (włącznie z `from`), tylko jeszcze niewykonane. */
const pendingIn = (plan: readonly AdaptDay[], from: string, to: string) =>
  plan.filter((d) => d.status === "planned" && d.date >= from && d.date <= to).sort((a, b) => a.date.localeCompare(b.date));

/**
 * „Nie czuję się na 100%”: propozycja zmian w planie od dziś przez `days` dni (zmęczenie i ból) albo okno choroby
 * plus 3 dni łagodnego powrotu. Nic nie zapisuje — UI pokazuje podgląd i zapisuje po akceptacji.
 */
export function adaptForFeeling(plan: readonly AdaptDay[], input: { reason: FeelingReason; today: string; days: number }): AdaptChange[] {
  const days = Math.max(1, Math.min(14, Math.round(input.days)));
  const end = addDays(input.today, days - 1);
  const changes: AdaptChange[] = [];
  for (const d of pendingIn(plan, input.today, end)) {
    if (d.kind === "race") {
      changes.push({ id: d.id, date: d.date, action: "keep", reason: "raceKept" });
      continue;
    }
    if (input.reason === "ill" || input.reason === "pain") {
      changes.push({ id: d.id, date: d.date, action: "skip", reason: input.reason === "ill" ? "illRest" : "painRest" });
    } else if (isQualityDay(d)) {
      changes.push({ id: d.id, date: d.date, action: "ease", unit: EASE_UNIT, ...scaled(d, FEELING_FACTORS.tiredQuality), reason: "tiredQuality" });
    } else if (isLongDay(d)) {
      changes.push({ id: d.id, date: d.date, action: "shorten", ...scaled(d, FEELING_FACTORS.tiredLong), reason: "tiredLong" });
    }
  }
  if (input.reason === "ill") {
    for (const d of pendingIn(plan, addDays(end, 1), addDays(end, ILL_RETURN_DAYS))) {
      if (d.kind === "race") changes.push({ id: d.id, date: d.date, action: "keep", reason: "raceKept" });
      else changes.push({ id: d.id, date: d.date, action: "ease", unit: EASE_UNIT, ...scaled(d, FEELING_FACTORS.illReturn), reason: "illReturn" });
    }
  }
  return changes;
}

export interface MissedInput {
  today: string;
  /** Dni z biegiem w dzienniku (trening zrobiony, choć nie odhaczony). */
  doneDates: readonly string[];
  /** Wszystkie dni z biegiem, gdy różnią się od `doneDates` (bieg połączony z treningiem z innego dnia): te dni nie są wolne. */
  busyDates?: readonly string[];
  /** Starty spoza planu (np. z listy startów); starty będące dniami planu liczą się same. */
  raceDates?: readonly string[];
  /** Dziś lepiej odpocząć (np. gotowość „odpoczynek” albo „lżej” na tym samym ekranie): szukamy od jutra. */
  notToday?: boolean;
}

/** Zasady przenoszenia opuszczonego treningu. */
export const MISSED_MOVE_RULES = {
  /** ile dni od dziś szukamy wolnego dnia (0 = dziś) */
  withinDays: 2,
  /** najwyżej tyle dni treningowych z rzędu po przeniesieniu; więcej = tydzień robi się za pełny */
  maxStreakDays: 4,
  /** start w ciągu tylu dni od nowego terminu (albo w tym samym tygodniu) = nic nie przenosimy */
  raceWithinDays: 6,
} as const;

/** Opuszczone treningi bieżącego tygodnia: zaplanowane przed dziś, bez wykonania w planie i w dzienniku. */
export function missedInWeek(plan: readonly AdaptDay[], input: MissedInput): AdaptDay[] {
  const done = new Set(input.doneDates);
  return pendingIn(plan, startOfWeek(input.today), addDays(input.today, -1)).filter((d) => d.kind === "run" && !done.has(d.date));
}

/**
 * Szuka dnia dla opuszczonego treningu: wolny, w tym samym tygodniu, `withinDays` od dziś, nie w tygodniu startu i nie
 * wtedy, gdy zrobiłby się z tego zbyt długi ciąg dni treningowych. Ciężki trening nie staje obok innego ciężkiego.
 * Pominięte treningi od dziś (choroba, ból, odpuszczenie) znaczą, że biegacz odpoczywa: do ostatniego z nich żaden dzień
 * tygodnia nie jest wolny. Dzisiaj odpada też przy `notToday`.
 * `take` zajmuje dzień, żeby kolejny trening go nie dostał.
 */
export function missedDayFinder(plan: readonly AdaptDay[], input: MissedInput) {
  const R = MISSED_MOVE_RULES;
  const { today } = input;
  const monday = startOfWeek(today);
  const sunday = addDays(monday, 6);
  const done = new Set(input.doneDates);
  const ran = new Set([...input.doneDates, ...(input.busyDates ?? [])]);
  // Dni zajęte od dziś i ciężkie dni do sprawdzania sąsiedztwa: od dziś to, co w planie; przed dziś — tylko to, co
  // naprawdę zrobiono (opuszczony akcent nie męczył).
  const occupied = new Map<string, AdaptDay[]>();
  const add = (date: string, d: AdaptDay) => occupied.set(date, [...(occupied.get(date) ?? []), d]);
  const finished = (d: AdaptDay) => d.status === "done" || d.status === "changed" || done.has(d.date);
  for (const d of plan) if (d.status !== "skipped" && d.date >= today) add(d.date, d);
  const past = plan.filter((d) => d.date < today && finished(d));
  const pastHard = new Set(past.filter(isHard).map((d) => d.date));
  const pastRuns = new Set([...past.map((d) => d.date), ...[...ran].filter((d) => d < today)]);
  const restUntil = plan.reduce((last, d) => (d.status === "skipped" && d.date >= today && d.date <= sunday && d.date > last ? d.date : last), "");
  const races = [...(input.raceDates ?? []), ...plan.filter((d) => d.kind === "race" && d.status !== "skipped").map((d) => d.date)];
  const hardOn = (date: string) => (date < today ? pastHard.has(date) : (occupied.get(date) ?? []).some(isHard) || races.includes(date));
  const runOn = (date: string) => (date < today ? pastRuns.has(date) : occupied.has(date) || ran.has(date) || races.includes(date));
  const raceNear = (date: string) => races.some((r) => r >= monday && r <= addDays(date, R.raceWithinDays));
  const streakWith = (date: string) => {
    let days = 1;
    for (let d = addDays(date, -1); runOn(d) && days <= R.maxStreakDays; d = addDays(d, -1)) days++;
    for (let d = addDays(date, 1); runOn(d) && days <= R.maxStreakDays; d = addDays(d, 1)) days++;
    return days;
  };
  return {
    /** Start w tym tygodniu albo tuż po nim: opuszczone treningi zostają opuszczone. */
    raceWeek: raceNear(today),
    find(d: AdaptDay): string | null {
      const hard = isHard(d);
      for (let i = input.notToday ? 1 : 0; i <= R.withinDays; i++) {
        const date = addDays(today, i);
        if (date > sunday || date <= restUntil || occupied.has(date) || ran.has(date) || raceNear(date)) continue;
        if (hard && (hardOn(addDays(date, -1)) || hardOn(addDays(date, 1)))) continue;
        if (streakWith(date) > R.maxStreakDays) continue;
        return date;
      }
      return null;
    },
    take: (date: string, d: AdaptDay) => add(date, { ...d, date }),
  };
}

/**
 * Opuszczone treningi bieżącego tygodnia: akcent lub długi bieg — przeniesienie na dzień z `missedDayFinder` albo
 * pominięcie; spokojny bieg — pominięcie.
 */
export function adaptAfterMissed(plan: readonly AdaptDay[], input: MissedInput): AdaptChange[] {
  const days = missedDayFinder(plan, input);
  return missedInWeek(plan, input).map((d): AdaptChange => {
    if (!isHard(d)) return { id: d.id, date: d.date, action: "skip", reason: "missedEasy" };
    const target = days.find(d);
    if (target === null) return { id: d.id, date: d.date, action: "skip", reason: "missedDrop" };
    days.take(target, d);
    return { id: d.id, date: d.date, action: "move", toDate: target, reason: "missedMove" };
  });
}

/** Stopnie łagodnego powrotu po przerwie (wg liczby pominiętych dni). */
export type BreakTier = "none" | "short" | "week" | "fortnight" | "long";

/** Progi i zasady powrotu: od ilu dni pominiętych, okno (dni od dziś), mnożnik km i dni bez akcentów. */
export const BREAK_RULES = [
  { tier: "short", fromDays: 3, windowDays: 4, factor: 0.85, noQualityDays: 0 },
  { tier: "week", fromDays: 7, windowDays: 7, factor: 0.75, noQualityDays: 3 },
  { tier: "fortnight", fromDays: 14, windowDays: 14, factor: 0.65, noQualityDays: 7 },
  { tier: "long", fromDays: 28, windowDays: 21, factor: 0.5, noQualityDays: 14 },
] as const;

export interface BreakReturnProposal {
  tier: BreakTier;
  skippedDays: number;
  changes: AdaptChange[];
  /** Zdanie „zmieniliśmy X, bo Y” z szablonów (pusty tekst, gdy nic nie zmieniamy). */
  summary: string;
}

/**
 * Łagodny powrót po przerwie: wejście = plan i liczba pominiętych dni (bez powodu przerwy). W oknie od dziś
 * akcenty zamieniamy na trucht (E4), a pozostałe biegi skracamy; start zostaje. Nic nie zapisuje — to propozycja.
 * Dni 0–2: bez zmian.
 */
export function adaptAfterBreak(plan: readonly AdaptDay[], input: { today: string; skippedDays: number }): BreakReturnProposal {
  const skippedDays = Math.max(0, Math.floor(Number.isFinite(input.skippedDays) ? input.skippedDays : 0));
  const rule = [...BREAK_RULES].reverse().find((r) => skippedDays >= r.fromDays);
  if (!rule) return { tier: "none", skippedDays, changes: [], summary: "" };
  const end = addDays(input.today, rule.windowDays - 1);
  const changes: AdaptChange[] = [];
  for (const d of pendingIn(plan, input.today, end)) {
    if (d.kind === "race") {
      changes.push({ id: d.id, date: d.date, action: "keep", reason: "raceKept" });
      continue;
    }
    const noQuality = d.date < addDays(input.today, rule.noQualityDays);
    if (isQualityDay(d) && noQuality) {
      changes.push({ id: d.id, date: d.date, action: "ease", unit: EASE_UNIT, ...scaled(d, rule.factor), reason: "breakReturn" });
    } else {
      const next = scaled(d, rule.factor);
      const smaller = d.distanceKm > 0 ? next.distanceKm < d.distanceKm : next.durationS < d.durationS;
      if (smaller) changes.push({ id: d.id, date: d.date, action: "shorten", ...next, reason: "breakReturn" });
    }
  }
  const pct = Math.round((1 - rule.factor) * 100);
  const summary = `Skróciliśmy najbliższe biegi o ok. ${pct}%${rule.noQualityDays > 0 ? ` i zamieniliśmy akcenty na trucht przez ${rule.noQualityDays} dni` : ""}, bo przerwa trwała ${skippedDays} dni i ciało wraca stopniowo.`;
  return { tier: rule.tier, skippedDays, changes, summary };
}

/**
 * Ile dni z rzędu przed `today` bez biegu (do `adaptAfterBreak`). `activeDates` — dni z biegiem w dzienniku albo
 * odhaczonym treningiem planu. Dziś się nie liczy (dzień jeszcze trwa). Brak jakiejkolwiek aktywności w danych
 * (nowe konto, pusty dziennik) = null: nie wiemy, czy to przerwa, więc niczego nie proponujemy.
 */
export function skippedDaysBefore(activeDates: readonly string[], today: string): number | null {
  let last: string | null = null;
  for (const d of activeDates) if (d < today && (last === null || d > last)) last = d;
  return last === null ? null : Math.max(0, daysBetween(last, today) - 1);
}

/**
 * Karta „Wracasz po przerwie” (web i telefon): propozycja po przerwie albo `null`, gdy karty nie pokazujemy —
 * brak aktywności w danych, przerwa krótsza niż próg `adaptAfterBreak` albo nic do zmiany w planie.
 * `activeDates` — dni z biegiem w dzienniku i dni planu odhaczone jako zrobione/zmienione.
 */
export function breakReturnCard(plan: readonly AdaptDay[], activeDates: readonly string[], today: string): BreakReturnProposal | null {
  const skipped = skippedDaysBefore(activeDates, today);
  if (skipped === null) return null;
  const proposal = adaptAfterBreak(plan, { today, skippedDays: skipped });
  return proposal.changes.some((c) => c.action !== "keep") ? proposal : null;
}

/**
 * „Dziś nie mam ochoty / czasu”: skraca dzisiejszy trening do 10 minut zamiast go pomijać. Akcent i długi bieg
 * zamieniają się w trucht (E4); spokojny bieg i marszobieg zachowują swój rodzaj. Start i dni już wykonane lub
 * pominięte — bez zmian (`null`). Nic nie zapisuje. Przy bólu i chorobie działa `adaptForFeeling`, nie to.
 */
export function minimumSession(day: AdaptDay): AdaptChange | null {
  if (day.status !== "planned" || day.kind === "race") return null;
  if (day.distanceKm <= 0 && day.durationS > 0 && day.durationS <= MINIMUM_SESSION_S) return null;
  const unit = isQualityDay(day) || isLongDay(day) ? EASE_UNIT : null;
  return { id: day.id, date: day.date, action: "minimum", unit, durationS: MINIMUM_SESSION_S, reason: "minimum" };
}

/** Najdłuższa pauza planu (dni); dłuższą traktujemy jak nowy plan. */
export const MAX_PAUSE_DAYS = 56;

export interface PauseProposal {
  /** pierwszy dzień po pauzie */
  resumeDate: string;
  /** przesunięcia (`move`) i pominięcia (`skip`) niewykonanych dni od początku pauzy */
  shifts: AdaptChange[];
  /** łagodne wejście po pauzie wg `BREAK_RULES` (na planie już przesuniętym) */
  comeback: BreakReturnProposal;
  /** true, gdy start wypada w pauzie albo część treningów nie mieści się przed startem */
  raceAffected: boolean;
}

/**
 * „Pauza planu” (choroba, urlop): niewykonane dni od `from` przesuwamy o `days` dni, żeby kolejność została ta sama.
 * Start nie jest ruszany; trening, który po przesunięciu wypadłby na dzień startu lub po nim, pomijamy. Po pauzie
 * liczymy łagodny powrót tą samą regułą co po przerwie (`adaptAfterBreak`). Nic nie zapisuje; null, gdy `days` poza 1…56.
 */
export function pausePlan(plan: readonly AdaptDay[], input: { from: string; days: number }): PauseProposal | null {
  const { from, days } = input;
  if (!Number.isInteger(days) || days < 1 || days > MAX_PAUSE_DAYS) return null;
  const resumeDate = addDays(from, days);
  const nextRace = plan
    .filter((d) => d.kind === "race" && d.status === "planned" && d.date >= from)
    .map((d) => d.date)
    .sort()[0];
  const pending = plan.filter((d) => d.status === "planned" && d.kind !== "race" && d.date >= from).sort((a, b) => a.date.localeCompare(b.date));
  const shifts: AdaptChange[] = [];
  const shifted: AdaptDay[] = [];
  for (const d of pending) {
    const toDate = addDays(d.date, days);
    if (nextRace !== undefined && d.date < nextRace && toDate >= nextRace) {
      shifts.push({ id: d.id, date: d.date, action: "skip", reason: "pauseDrop" });
    } else {
      shifts.push({ id: d.id, date: d.date, action: "move", toDate, reason: "pauseShift" });
      shifted.push({ ...d, date: toDate });
    }
  }
  const rest = plan.filter((d) => !(d.status === "planned" && d.kind !== "race" && d.date >= from));
  const comeback = adaptAfterBreak([...rest, ...shifted], { today: resumeDate, skippedDays: days });
  const raceAffected = nextRace !== undefined && (nextRace < resumeDate || shifts.some((c) => c.action === "skip"));
  return { resumeDate, shifts, comeback, raceAffected };
}

/**
 * „Plan B na tydzień” (#408): użytkownik wie, że w tym tygodniu zrobi tylko `sessions` treningów (0–7). Zostawiamy
 * najcenniejsze z jeszcze niewykonanych dni od dziś do niedzieli (długi bieg, potem akcent, potem spokojne biegi),
 * resztę pomijamy — bez nadrabiania i bez dokładania km do pozostałych. Treningi już zrobione w tym tygodniu
 * zaliczają się do limitu. Dwa ciężkie dni z rzędu: późniejszy akcent zamieniamy na trucht (E4). Start nigdy
 * nie jest ruszany. Nic nie zapisuje — to propozycja; brak zmian = pusta lista.
 */
export function adaptForAvailableSessions(plan: readonly AdaptDay[], input: { today: string; sessions: number }): AdaptChange[] {
  const sessions = Math.max(0, Math.min(7, Math.floor(Number.isFinite(input.sessions) ? input.sessions : 0)));
  const monday = startOfWeek(input.today);
  const sunday = addDays(monday, 6);
  const doneInWeek = plan.filter((d) => d.kind === "run" && (d.status === "done" || d.status === "changed") && d.date >= monday && d.date <= sunday).length;
  const budget = Math.max(0, sessions - doneInWeek);
  const pending = pendingIn(plan, input.today, sunday).filter((d) => d.kind === "run");
  if (pending.length <= budget) return [];
  const rank = (d: AdaptDay) => (isLongDay(d) ? 0 : isQualityDay(d) ? 1 : 2);
  const keep = [...pending].sort((a, b) => rank(a) - rank(b) || a.date.localeCompare(b.date)).slice(0, budget);
  const keepIds = new Set(keep.map((d) => d.id));
  const changes: AdaptChange[] = [];
  for (const d of pending) if (!keepIds.has(d.id)) changes.push({ id: d.id, date: d.date, action: "skip", reason: "availableDrop" });
  const kept = keep.sort((a, b) => a.date.localeCompare(b.date));
  const hardDates = new Set(plan.filter((d) => d.status !== "skipped" && d.date >= monday && d.date <= sunday && isHard(d) && (d.status === "done" || d.status === "changed" || d.kind === "race")).map((d) => d.date));
  for (const d of kept) {
    if (isQualityDay(d) && !isLongDay(d) && (hardDates.has(addDays(d.date, -1)) || hardDates.has(addDays(d.date, 1)))) {
      changes.push({ id: d.id, date: d.date, action: "ease", unit: EASE_UNIT, ...scaled(d, FEELING_FACTORS.tiredQuality), reason: "availableEase" });
    } else if (isHard(d)) hardDates.add(d.date);
  }
  return changes.sort((a, b) => a.date.localeCompare(b.date));
}
