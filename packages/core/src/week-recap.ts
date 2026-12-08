// Zgodność planu z wykonaniem i podsumowanie tygodnia. Progi zgodności jak w TrainingPeaks (powszechnie znane
// trenerom): 80–120% planu = zgodnie, 50–79% albo 121–150% = blisko, poza tym = rozjazd; plan bez wykonania po
// terminie = opuszczony; trening bez planu = dodatkowy. Porównujemy dystans, a gdy plan go nie ma — czas.

import { addDays, isoWeekday, startOfWeek } from "./calendar";
import { round1 } from "./round";

export type ComplianceStatus =
  /** brak planu i brak treningu */
  | "none"
  /** zaplanowany, termin jeszcze nie minął */
  | "pending"
  | "good"
  | "close"
  | "off"
  /** zaplanowany, termin minął, nic nie zrobiono */
  | "missed"
  /** oznaczony w planie jako pominięty */
  | "skipped"
  /** trening bez planu */
  | "extra";

/**
 * Shape that repeats a day's compliance colour so colour is never the only signal (phone "last week" card).
 * Empty for days with nothing to judge (pending, skipped, none); the words live in the accessible label.
 */
export function complianceMark(status: ComplianceStatus): string {
  switch (status) {
    case "good": return "✓";
    case "close": return "≈";
    case "off":
    case "missed": return "✕";
    case "extra": return "+";
    default: return "";
  }
}

export interface PlannedAmount {
  distanceKm: number;
  durationS: number;
  skipped?: boolean;
}

export interface DoneAmount {
  distanceKm: number;
  durationS: number;
}

export const COMPLIANCE_BANDS = { good: [0.8, 1.2], close: [0.5, 1.5] } as const;

/** Zgodność jednego dnia. `past` = dzień już się skończył (dzisiejszy plan bez treningu jest jeszcze „pending”). */
export function complianceOf(planned: PlannedAmount | null, done: DoneAmount | null, past: boolean): ComplianceStatus {
  const didSomething = done !== null && (done.distanceKm > 0 || done.durationS > 0);
  const hasPlan = planned !== null && (planned.distanceKm > 0 || planned.durationS > 0);
  if (planned?.skipped) return didSomething ? "extra" : "skipped";
  if (!hasPlan) return didSomething ? "extra" : "none";
  if (!didSomething) return past ? "missed" : "pending";
  const ratio = planned!.distanceKm > 0 ? done!.distanceKm / planned!.distanceKm : done!.durationS / planned!.durationS;
  if (!Number.isFinite(ratio)) return "good";
  if (ratio >= COMPLIANCE_BANDS.good[0] && ratio <= COMPLIANCE_BANDS.good[1]) return "good";
  if (ratio >= COMPLIANCE_BANDS.close[0] && ratio <= COMPLIANCE_BANDS.close[1]) return "close";
  return "off";
}

export interface RecapDay {
  date: string;
  planned: PlannedAmount | null;
  done: DoneAmount | null;
}

export interface WeekRecap {
  weekStart: string;
  doneKm: number;
  plannedKm: number;
  doneSessions: number;
  /** dni z treningiem w planie (bez pominiętych) */
  plannedSessions: number;
  /** dni zgodne albo bliskie wśród zaplanowanych, których termin minął; null = nic jeszcze nie było do zrobienia */
  compliancePct: number | null;
  longestKm: number;
  /** km biegu w tygodniu wcześniej (do porównania); null = brak danych */
  previousKm: number | null;
  statuses: { date: string; status: ComplianceStatus }[];
}


/** Podsumowanie jednego tygodnia (pon–nd). `today` decyduje, które dni już minęły. */
export function weekRecap(days: readonly RecapDay[], today: string, previousKm: number | null = null): WeekRecap {
  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));
  const statuses = sorted.map((d) => ({ date: d.date, status: complianceOf(d.planned, d.done, d.date < today) }));
  const due = statuses.filter((s) => ["good", "close", "off", "missed"].includes(s.status));
  const hit = due.filter((s) => s.status === "good" || s.status === "close");
  const planned = sorted.filter((d) => d.planned && !d.planned.skipped && (d.planned.distanceKm > 0 || d.planned.durationS > 0));
  return {
    weekStart: startOfWeek(sorted[0]?.date ?? today),
    doneKm: round1(sorted.reduce((s, d) => s + (d.done?.distanceKm ?? 0), 0)),
    plannedKm: round1(planned.reduce((s, d) => s + d.planned!.distanceKm, 0)),
    doneSessions: sorted.filter((d) => d.done && (d.done.distanceKm > 0 || d.done.durationS > 0)).length,
    plannedSessions: planned.length,
    compliancePct: due.length > 0 ? Math.round((hit.length / due.length) * 100) : null,
    longestKm: round1(Math.max(0, ...sorted.map((d) => d.done?.distanceKm ?? 0))),
    previousKm: previousKm === null ? null : round1(previousKm),
    statuses,
  };
}

/**
 * Seria tygodni z bieganiem (co najmniej jeden trening), licząc wstecz od bieżącego tygodnia. Bieżący tydzień bez
 * treningu nie przerywa serii — jeszcze trwa (seria „wybacza”, jak tygodniowe serie w Stravie).
 */
export function weekStreak(activeDates: readonly string[], today: string): number {
  const weeks = new Set(activeDates.map((d) => startOfWeek(d)));
  let week = startOfWeek(today);
  if (!weeks.has(week)) week = addDays(week, -7);
  let streak = 0;
  while (weeks.has(week)) {
    streak++;
    week = addDays(week, -7);
  }
  return streak;
}

export interface WeekConsistency {
  /** bieżąca seria tygodni z treningiem (jak `weekStreak`; trwający pusty tydzień jej nie przerywa) */
  current: number;
  /** najdłuższa seria tygodni z treningiem w całej historii */
  longest: number;
  /** tygodnie z treningiem w ostatnich 12 tygodniach (z bieżącym) */
  last12: number;
  /** poprzedni, pełny tydzień był bez treningu, ale wcześniej bieganie było */
  missedLastWeek: boolean;
  /** karta ma sens dopiero po co najmniej 2 tygodniach od pierwszego treningu (z bieżącym) */
  enough: boolean;
}

/** Regularność tygodniowa (pn–nd): tygodnie, nie dni — brak presji biegania mimo kontuzji. Tylko lokalne daty. */
export function weekConsistency(activeDates: readonly string[], today: string): WeekConsistency {
  const currentWeek = startOfWeek(today);
  const weeks = new Set(activeDates.filter((d) => d <= today).map((d) => startOfWeek(d)));
  const sorted = [...weeks].sort();
  const first = sorted[0];
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  for (const w of sorted) {
    run = prev !== null && addDays(prev, 7) === w ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = w;
  }
  const previousWeek = addDays(currentWeek, -7);
  let last12 = 0;
  for (let i = 0; i < 12; i++) if (weeks.has(addDays(currentWeek, -7 * i))) last12++;
  return {
    current: weekStreak(activeDates.filter((d) => d <= today), today),
    longest,
    last12,
    missedLastWeek: first !== undefined && first < previousWeek && !weeks.has(previousWeek),
    enough: first !== undefined && first <= previousWeek,
  };
}

export interface ForgivingStreak {
  /** tygodnie z treningiem w bieżącej serii (tygodnie uratowane tarczą nie są liczone) */
  weeks: number;
  /** ile razy tarcza uratowała pusty tydzień w bieżącej serii */
  shieldsUsed: number;
  /** czy tarcza czeka na następny pusty tydzień */
  shieldAvailable: boolean;
}

/** Co ile tygodni z treningiem seria zdobywa tarczę. */
export const SHIELD_EVERY_WEEKS = 4;

/**
 * Seria „z tarczą”: tygodnie z ≥ 1 treningiem. Po każdych 4 tygodniach z treningiem seria zdobywa tarczę (najwyżej
 * jedną naraz), która ratuje jeden pusty tydzień. Pusty tydzień bez tarczy kończy serię. Bieżący tydzień bez treningu
 * nic nie psuje — jeszcze trwa. Tygodnie po `today` są ignorowane.
 */
export function forgivingStreak(activeDates: readonly string[], today: string): ForgivingStreak {
  const currentWeek = startOfWeek(today);
  const weeks = new Set(activeDates.map((d) => startOfWeek(d)).filter((w) => w <= currentWeek));
  const empty: ForgivingStreak = { weeks: 0, shieldsUsed: 0, shieldAvailable: false };
  if (weeks.size === 0) return empty;
  const first = [...weeks].sort()[0]!;
  let state = { ...empty };
  let sinceShield = 0;
  for (let w = first; w <= currentWeek; w = addDays(w, 7)) {
    if (weeks.has(w)) {
      state.weeks++;
      sinceShield++;
      if (sinceShield >= SHIELD_EVERY_WEEKS) {
        sinceShield = 0;
        state.shieldAvailable = true;
      }
    } else if (w === currentWeek) {
      // bieżący tydzień jeszcze trwa
    } else if (state.shieldAvailable) {
      state.shieldAvailable = false;
      state.shieldsUsed++;
      sinceShield = 0;
    } else {
      state = { ...empty };
      sinceShield = 0;
    }
  }
  return state;
}

export interface StreakSummary extends ForgivingStreak {
  /** `none` — brak jakiegokolwiek biegania; `running` — seria trwa; `comeback` — seria się skończyła, czeka nowa */
  kind: "none" | "running" | "comeback";
}

/** Podsumowanie serii do kafla pulpitu: po przerwie nie „zerujemy”, tylko zapraszamy do nowej serii. */
export function streakSummary(activeDates: readonly string[], today: string): StreakSummary {
  const streak = forgivingStreak(activeDates, today);
  const hasPast = activeDates.some((d) => d <= today);
  const kind = streak.weeks > 0 ? "running" : hasPast ? "comeback" : "none";
  return { ...streak, kind };
}

/** Which shield note to show next to the streak: one is waiting, one was used, or nothing to say. */
export function streakShieldNote(streak: StreakSummary): "ready" | "used" | "plain" | "comeback" {
  if (streak.kind === "comeback") return "comeback";
  if (streak.shieldAvailable) return "ready";
  return streak.shieldsUsed > 0 ? "used" : "plain";
}

/** Lines of the "how rest shields work" explanation; the app maps each key to its translated copy. */
export type StreakExplainLine = "rule" | "shieldReady" | "shieldUsed" | "shieldNone" | "currentWeek" | "comebackStart";

export interface StreakExplainer {
  /** Weeks with a run needed to earn one shield (`{count}` in the copy). */
  shieldEvery: number;
  /** 2–3 plain lines, in reading order; never shaming. */
  lines: StreakExplainLine[];
}

/** Display model for the tap-to-explain sheet on the streak tile; null when the tile is hidden (no running at all). */
export function streakExplainer(streak: StreakSummary): StreakExplainer | null {
  if (streak.kind === "none") return null;
  if (streak.kind === "comeback") return { shieldEvery: SHIELD_EVERY_WEEKS, lines: ["comebackStart", "rule"] };
  const status = streak.shieldAvailable ? "shieldReady" : streak.shieldsUsed > 0 ? "shieldUsed" : "shieldNone";
  return { shieldEvery: SHIELD_EVERY_WEEKS, lines: ["rule", status, "currentWeek"] };
}

/** A weekly average rests on at least this many measured days; below it there is no number and no conclusion. */
export const MIN_DAYS_FOR_AVERAGE = 3;

export interface RecoveryAverages {
  /** measured days behind the weekly averages (the smallest count among the shown metrics); null when none is shown */
  basedOnDays: number | null;
  rhr: number | null;
  rhrBaseline: number | null;
  hrv: number | null;
  hrvBaseline: number | null;
  sleepH: number | null;
}

/** Średnie z tygodnia na tle norm osobistych (z 28 dni przed tygodniem); wartości zaokrąglone do pokazania. */
export function weekRecovery(
  rows: readonly { day: string; resting_hr?: number | null; hrv_ms?: number | null; sleep_minutes?: number | null }[],
  weekStart: string,
): RecoveryAverages {
  const weekEnd = addDays(weekStart, 6);
  const baseFrom = addDays(weekStart, -28);
  const known = (values: (number | null | undefined)[]) => values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const avg = (values: (number | null | undefined)[]) => {
    const xs = known(values);
    return xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : null;
  };
  // Missing days are not "bad days": the weekly average uses measured days only and needs at least MIN_DAYS_FOR_AVERAGE of them.
  const weekAvg = (values: (number | null | undefined)[]) => (known(values).length >= MIN_DAYS_FOR_AVERAGE ? avg(values) : null);
  const weekDays = (values: (number | null | undefined)[]) => (known(values).length >= MIN_DAYS_FOR_AVERAGE ? known(values).length : null);
  const inWeek = rows.filter((r) => r.day >= weekStart && r.day <= weekEnd);
  const base = rows.filter((r) => r.day >= baseFrom && r.day < weekStart);
  // Norma potrzebuje kilku pomiarów, inaczej porównanie jest szumem.
  const baseline = (values: (number | null | undefined)[]) =>
    values.filter((v) => typeof v === "number").length >= 5 ? avg(values) : null;
  const r = (n: number | null, d = 0) => (n === null ? null : Math.round(n * 10 ** d) / 10 ** d);
  const sleep = weekAvg(inWeek.map((x) => x.sleep_minutes));
  const counts = [inWeek.map((x) => x.resting_hr), inWeek.map((x) => x.hrv_ms), inWeek.map((x) => x.sleep_minutes)]
    .map(weekDays)
    .filter((n): n is number => n !== null);
  return {
    basedOnDays: counts.length ? Math.min(...counts) : null,
    rhr: r(weekAvg(inWeek.map((x) => x.resting_hr))),
    rhrBaseline: r(baseline(base.map((x) => x.resting_hr))),
    hrv: r(weekAvg(inWeek.map((x) => x.hrv_ms))),
    hrvBaseline: r(baseline(base.map((x) => x.hrv_ms))),
    sleepH: sleep === null ? null : round1(sleep / 60),
  };
}

/** Karta „Ostatni tydzień” pojawia się od poniedziałku do środy (dzień tygodnia z daty lokalnej, nie z UTC). */
export function isRecapWindow(today: string): boolean {
  return isoWeekday(today) <= 3;
}

/**
 * Zmiana wagi w tygodniu (ostatni pomiar minus pierwszy, wg dnia — kolejność wejścia nie ma znaczenia),
 * w kg z dokładnością 0,1; null przy mniej niż dwóch pomiarach.
 */
export function weightChangeKg(
  rows: readonly { day: string; weightKg?: number | null }[],
  weekStart: string,
): number | null {
  const weekEnd = addDays(weekStart, 6);
  const weights = rows
    .filter((r) => r.day >= weekStart && r.day <= weekEnd && typeof r.weightKg === "number" && Number.isFinite(r.weightKg))
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0))
    .map((r) => r.weightKg as number);
  if (weights.length < 2) return null;
  const change = round1(weights[weights.length - 1]! - weights[0]!);
  return change === 0 ? 0 : change;
}

export interface LastWeekInput {
  today: string;
  /** the seven days (Mon–Sun) of the previous week, planned vs done */
  days: readonly RecapDay[];
  /** run km in the week before the previous one; null = unknown */
  weekBeforeKm: number | null;
  /** dates with any run, used for the weekly streak */
  activeDates: readonly string[];
  /** wellness rows (weight, resting HR, HRV, sleep) — pass only with the health-data consent */
  wellness: readonly { day: string; weight_kg?: number | null; resting_hr?: number | null; hrv_ms?: number | null; sleep_minutes?: number | null }[] | null;
}

export interface LastWeekRecapView {
  recap: WeekRecap;
  streak: number;
  recovery: RecoveryAverages | null;
  weightChangeKg: number | null;
  hint: "low" | "rhrUp" | "good" | null;
}

/** Monday of the previous week. */
export function lastWeekStart(today: string): string {
  return addDays(startOfWeek(today), -7);
}

/**
 * "Last week" card (Mon–Wed): the previous week against the plan and the week before, the weekly streak and — only when
 * `wellness` is given (health consent) — recovery averages and weight change. null outside the window or when the
 * previous week had neither a plan nor a run. One hint from simple rules, no AI.
 */
export function lastWeekRecapView(input: LastWeekInput): LastWeekRecapView | null {
  if (!isRecapWindow(input.today)) return null;
  const recap = weekRecap(input.days, input.today, input.weekBeforeKm);
  if (recap.plannedSessions === 0 && recap.doneSessions === 0) return null;
  const start = lastWeekStart(input.today);
  const rows = input.wellness ?? [];
  const recovery = input.wellness ? weekRecovery(rows, start) : null;
  const weight = input.wellness ? weightChangeKg(rows.map((r) => ({ day: r.day, weightKg: r.weight_kg })), start) : null;
  const rhrUp = recovery?.rhr != null && recovery.rhrBaseline != null && recovery.rhr >= recovery.rhrBaseline + 5;
  const hint =
    recap.compliancePct !== null && recap.compliancePct < 50
      ? "low"
      : rhrUp
        ? "rhrUp"
        : recap.compliancePct !== null && recap.compliancePct >= 80
          ? "good"
          : null;
  return { recap, streak: weekStreak(input.activeDates, input.today), recovery, weightChangeKg: weight, hint };
}
