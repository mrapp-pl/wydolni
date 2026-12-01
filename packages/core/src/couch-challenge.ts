// „Wyzwanie 4 tygodnie”: pierwsze 4 etapy marszobiegu (3 treningi w tygodniu, bez dwóch dni pod rząd) i stan
// odhaczania w krótkim, wersjonowanym kodzie do adresu URL (#cz=…) i localStorage. Bez kont i bazy.
// Import: `@wydolni/core/couch-challenge`. Parser jest odporny: obcy lub zmanipulowany kod daje `null`, nigdy wyjątek.

import { isIsoDate, startOfWeek } from "./calendar";
import { DEFAULT_TRAINING_DAYS, runWalkPlan, validTrainingDays, type RunWalkSession } from "./run-walk";

export const COUCH_CHALLENGE_WEEKS = 4;
export const COUCH_CHALLENGE_SESSIONS = COUCH_CHALLENGE_WEEKS * 3;
export const COUCH_STATE_VERSION = 1;
export const COUCH_STATE_MAX_LENGTH = 40;

export interface CouchChallenge {
  /** poniedziałek pierwszego tygodnia */
  start: string;
  end: string;
  sessions: RunWalkSession[];
}

/** Plan wyzwania: etapy 1–4 marszobiegu od poniedziałku tygodnia zawierającego `start`. */
export function couchChallenge(input: { start: string; days?: readonly number[] }): CouchChallenge {
  const monday = startOfWeek(input.start);
  const plan = runWalkPlan({ start: "zero", today: monday, days: input.days });
  const sessions = plan.sessions
    .filter((s) => s.week <= COUCH_CHALLENGE_WEEKS)
    .map((s) => ({ ...s, final: s.week === COUCH_CHALLENGE_WEEKS && s.session === 3 }));
  return { start: plan.start, end: sessions.at(-1)!.date, sessions };
}

export interface CouchChallengeState {
  start: string;
  days: number[];
  /** odhaczone treningi: indeksy 0–11 (kolejność jak w `couchChallenge().sessions`) */
  done: number[];
}

/** Kod stanu: `1-RRRRMMDD-246-hhh` (wersja, poniedziałek startu, dni tygodnia, maska 12 bitów hex). */
export function encodeCouchState(state: CouchChallengeState): string {
  const mask = state.done.reduce((m, i) => (Number.isInteger(i) && i >= 0 && i < COUCH_CHALLENGE_SESSIONS ? m | (1 << i) : m), 0);
  const days = [...new Set(state.days)].sort((a, b) => a - b);
  return [
    COUCH_STATE_VERSION,
    startOfWeek(state.start).replaceAll("-", ""),
    (validTrainingDays(days) ? days : DEFAULT_TRAINING_DAYS).join(""),
    mask.toString(16).padStart(3, "0"),
  ].join("-");
}

/** Odczyt kodu; `null` dla złej wersji, długości, formatu, daty lub dni tygodnia. */
export function decodeCouchState(raw: string | null | undefined): CouchChallengeState | null {
  if (typeof raw !== "string" || raw.length > COUCH_STATE_MAX_LENGTH) return null;
  const m = /^(\d{1,2})-(\d{4})(\d{2})(\d{2})-([1-7]{3})-([0-9a-f]{3})$/.exec(raw);
  if (!m || Number(m[1]) !== COUCH_STATE_VERSION) return null;
  const start = `${m[2]}-${m[3]}-${m[4]}`;
  if (!isIsoDate(start) || startOfWeek(start) !== start) return null;
  const days = m[5]!.split("").map(Number);
  if (!validTrainingDays(days) || days.some((d, i) => i > 0 && d <= days[i - 1]!)) return null;
  const mask = parseInt(m[6]!, 16);
  if (mask >= 1 << COUCH_CHALLENGE_SESSIONS) return null;
  const done = Array.from({ length: COUCH_CHALLENGE_SESSIONS }, (_, i) => i).filter((i) => mask & (1 << i));
  return { start, days, done };
}

/** Odhacza lub cofa trening; zwraca nowy stan (indeksy poza zakresem są ignorowane). */
export function toggleCouchSession(state: CouchChallengeState, index: number): CouchChallengeState {
  if (!Number.isInteger(index) || index < 0 || index >= COUCH_CHALLENGE_SESSIONS) return state;
  const done = state.done.includes(index) ? state.done.filter((i) => i !== index) : [...state.done, index].sort((a, b) => a - b);
  return { ...state, done };
}

export interface CouchProgress {
  doneCount: number;
  total: number;
  /** numery tygodni (1–4), w których odhaczono wszystkie 3 treningi */
  completedWeeks: number[];
  /** indeks pierwszego nieodhaczonego treningu; `null`, gdy wszystko zrobione */
  nextIndex: number | null;
  /** treningi z dat przed `today`, których nie odhaczono (do łagodnej wskazówki, nigdy do „kary”) */
  missedBefore: number;
  allDone: boolean;
}

/** Postęp wyzwania z odhaczonych indeksów; indeksy spoza zakresu są ignorowane. */
export function couchProgress(challenge: CouchChallenge, done: readonly number[], today: string): CouchProgress {
  const doneSet = new Set(done.filter((i) => Number.isInteger(i) && i >= 0 && i < challenge.sessions.length));
  const completedWeeks: number[] = [];
  for (let w = 1; w <= COUCH_CHALLENGE_WEEKS; w++) {
    const idx = challenge.sessions.flatMap((s, i) => (s.week === w ? [i] : []));
    if (idx.length > 0 && idx.every((i) => doneSet.has(i))) completedWeeks.push(w);
  }
  const next = challenge.sessions.findIndex((_, i) => !doneSet.has(i));
  const missedBefore = challenge.sessions.filter((s, i) => s.date < today && !doneSet.has(i)).length;
  return {
    doneCount: doneSet.size,
    total: challenge.sessions.length,
    completedWeeks,
    nextIndex: next === -1 ? null : next,
    missedBefore,
    allDone: next === -1,
  };
}
