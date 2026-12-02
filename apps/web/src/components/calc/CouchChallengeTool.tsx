"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { todayLocal, nextMonday } from "@wydolni/core/calendar";
import {
  COUCH_CHALLENGE_WEEKS,
  couchChallenge,
  couchProgress,
  decodeCouchState,
  encodeCouchState,
  toggleCouchSession,
} from "@wydolni/core/couch-challenge";
import { DEFAULT_TRAINING_DAYS } from "@wydolni/core/run-walk";
import { printSiteUrl } from "@wydolni/core/site";
import { afterChallengeOptions } from "@wydolni/core/after-challenge";
import { t } from "@wydolni/ui-tokens/i18n";
import { AfterChallengeCards } from "./AfterChallengeCards";
import { TOOL_SPACE } from "./ToolSpace";
import { Button } from "@/components/ui/Button";
import { useTransientState } from "@/components/ui/useTransientState";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { fieldClass } from "./fields";

const HASH_KEY = "cz=";
const STORAGE_KEY = "wydolni.couchChallenge.v1";

/** Zapisany stan własnego wyzwania; storage bywa niedostępny (tryb prywatny), wtedy działamy bez niego. */
function loadSaved() {
  try {
    return decodeCouchState(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}
function save(code: string) {
  try {
    window.localStorage.setItem(STORAGE_KEY, code);
  } catch {
    /* brak zapisu — strona działa dalej */
  }
}
const fmtDate = (iso: string): string =>
  new Intl.DateTimeFormat("pl-PL", { weekday: "short", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

interface View {
  start: string;
  days: number[];
  done: number[];
  shared: boolean;
}

/** „Wyzwanie 4 tygodnie”: plan 12 treningów marszobiegu, stan w #cz=…, „Wyślij znajomemu”. Własne odhaczanie dni trzymamy w localStorage. */
const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

export function CouchChallengeTool() {
  // Hash znamy tylko w przeglądarce: po stronie serwera snapshot to null → komunikat ładowania.
  const hash = useSyncExternalStore(subscribeHash, () => window.location.hash, () => null);
  const [override, setOverride] = useState<View | null>(null);
  const [message, setMessage] = useTransientState("");

  let view: View | null = override;
  if (!view && hash !== null) {
    const raw = hash.startsWith(`#${HASH_KEY}`) ? hash.slice(1 + HASH_KEY.length) : null;
    const decoded = decodeCouchState(raw);
    view = decoded
      ? { start: decoded.start, days: decoded.days, done: [], shared: true }
      : (() => {
          const saved = loadSaved();
          return saved
            ? { ...saved, shared: false }
            : { start: nextMonday(todayLocal()), days: [...DEFAULT_TRAINING_DAYS], done: [], shared: false };
        })();
  }

  // Rezerwacja wysokości (CLS): bez niej cała strona pod narzędziem skacze po hydratacji.
  if (!view) return <p role="status" className={`text-md text-muted ${TOOL_SPACE.challenge}`}>{t("calc.couchChallenge.loading")}</p>;

  const challenge = couchChallenge({ start: view.start, days: view.days });
  const code = encodeCouchState({ start: challenge.start, days: view.days, done: [] });
  const progress = couchProgress(challenge, view.done, todayLocal());
  const link = () => `${window.location.origin}${window.location.pathname}#${HASH_KEY}${code}`;

  const share = async () => {
    const url = link();
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: t("calc.couchChallenge.shareTitle"), text: t("calc.couchChallenge.shareText"), url });
        return;
      }
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setMessage(t("calc.couchChallenge.linkCopied"));
    } catch {
      setMessage(t("calc.couchChallenge.copyFailed"));
    }
  };

  const makeOwn = () => {
    window.history.replaceState(null, "", window.location.pathname);
    const saved = loadSaved();
    setOverride(saved ? { ...saved, shared: false } : { start: nextMonday(todayLocal()), days: [...DEFAULT_TRAINING_DAYS], done: [], shared: false });
    setMessage("");
  };

  const toggle = (index: number) => {
    const next = toggleCouchSession({ start: challenge.start, days: view.days, done: view.done }, index);
    setOverride({ ...view, done: next.done });
    if (!view.shared) save(encodeCouchState(next));
  };

  const onStart = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
    const next = couchChallenge({ start: value, days: view.days });
    // Nowy start = nowy plan, więc odhaczenia zaczynają od zera.
    setOverride({ ...view, shared: false, start: next.start, done: [] });
    save(encodeCouchState({ start: next.start, days: view.days, done: [] }));
    window.history.replaceState(null, "", window.location.pathname);
  };

  const workoutText = (s: (typeof challenge.sessions)[number]) =>
    t(s.final ? "calc.couchChallenge.final" : "calc.couchChallenge.workout", { reps: s.stage.reps, run: s.stage.runMin, walk: s.stage.walkMin });

  return (
    <div className="flex flex-col gap-6">
      <div className="print-sheet" aria-hidden="true">
        <h2 className="text-lg font-bold">{t("calc.couchChallenge.printTitle")}</h2>
        <p>{t("calc.couchChallenge.summary", { weeks: COUCH_CHALLENGE_WEEKS, from: fmtDate(challenge.start), to: fmtDate(challenge.end) })}</p>
        <ul className="mt-2 list-none p-0">
          {challenge.sessions.map((s, i) => (
            <li key={s.date} className="py-1">
              {view.done.includes(i) ? "☑" : "☐"} {fmtDate(s.date)} · {t("calc.couchChallenge.weekN", { n: s.week })}: {workoutText(s)}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-sm">{t("calc.couchChallenge.disclaimer")}</p>
        <p className="text-sm">{t("site.printFooter", { url: printSiteUrl("/kalkulatory/wyzwanie-4-tygodnie") })}</p>
      </div>
      {view.shared ? (
        <div role="note" className="flex flex-col gap-3 rounded-lg border border-line p-4 print:hidden">
          <p className="text-md font-semibold text-ink">{t("calc.couchChallenge.sharedBanner")}</p>
          <div>
            <Button type="button" onClick={makeOwn}>{t("calc.couchChallenge.makeOwn")}</Button>
          </div>
        </div>
      ) : (
        <div className="flex max-w-xs flex-col gap-1 print:hidden">
          <label htmlFor="couch-start" className="text-sm font-medium text-ink">{t("calc.couchChallenge.start")}</label>
          <input
            id="couch-start"
            type="date"
            value={view.start}
            onChange={(e) => onStart(e.target.value)}
            className={fieldClass}
          />
          <p className="text-sm text-muted">{t("calc.couchChallenge.startHint")}</p>
        </div>
      )}

      <p className="text-md text-ink print:hidden" aria-live="polite">
        {t("calc.couchChallenge.summary", { weeks: COUCH_CHALLENGE_WEEKS, from: fmtDate(challenge.start), to: fmtDate(challenge.end) })}
      </p>

      <div className="print:hidden"><ScrollRegion label={t("calc.couchChallenge.tableLabel")}>
        <table className="w-full border-collapse text-md">
          <caption className="sr-only">{t("calc.couchChallenge.tableLabel")}</caption>
          <thead>
            <tr className="border-b border-line">
              {!view.shared && <th scope="col" className="py-2 pr-3 text-left text-sm font-medium text-muted">{t("calc.couchChallenge.colDone")}</th>}
              <th scope="col" className="py-2 pr-3 text-left text-sm font-medium text-muted">{t("calc.couchChallenge.colDay")}</th>
              <th scope="col" className="px-2 py-2 text-left text-sm font-medium text-muted">{t("calc.couchChallenge.colWeek")}</th>
              <th scope="col" className="px-2 py-2 text-left text-sm font-medium text-muted">{t("calc.couchChallenge.colWorkout")}</th>
            </tr>
          </thead>
          <tbody>
            {challenge.sessions.map((s, i) => (
              <tr key={s.date} className="border-b border-line last:border-b-0">
                {!view.shared && (
                  <td className="py-1 pr-3">
                    <label className="flex min-h-10 min-w-10 pointer-coarse:min-h-11 pointer-coarse:min-w-11 items-center">
                      <input
                        type="checkbox"
                        checked={view.done.includes(i)}
                        onChange={() => toggle(i)}
                        aria-label={t("calc.couchChallenge.doneLabel", { day: fmtDate(s.date) })}
                        className="size-6 accent-current"
                      />
                    </label>
                  </td>
                )}
                <th scope="row" className="py-2 pr-3 text-left font-normal whitespace-nowrap text-ink">{fmtDate(s.date)}</th>
                <td className="px-2 py-2 whitespace-nowrap text-ink">{t("calc.couchChallenge.weekN", { n: s.week })}</td>
                <td className="px-2 py-2 text-ink">
                  {workoutText(s)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion></div>

      {!view.shared && (
        <div className="flex flex-col gap-2 print:hidden" aria-live="polite">
          <p className="text-md font-semibold text-ink">{t("calc.couchChallenge.progress", { done: progress.doneCount, total: progress.total })}</p>
          {progress.completedWeeks.map((n) => (
            <p key={n} className="text-md text-ink">{t("calc.couchChallenge.weekDone", { n })}</p>
          ))}
          {progress.allDone ? (
            <p className="text-md text-ink">
              {t("calc.couchChallenge.allDone", { total: progress.total })}{" "}
              <Link href="/plany/od-zera-do-5-km" className="underline">{t("calc.couchChallenge.nextPlan")}</Link>
            </p>
          ) : (
            progress.missedBefore > 0 && <p className="text-md text-muted">{t("calc.couchChallenge.missedHint")}</p>
          )}
          <p className="text-sm text-muted">{t("calc.couchChallenge.storageNote")}</p>
        </div>
      )}
      {!view.shared && <AfterChallengeCards options={afterChallengeOptions({ doneCount: progress.doneCount })} />}
      <p className="text-sm text-muted print:hidden">{t("calc.couchChallenge.disclaimer")}</p>

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Button type="button" onClick={share}>{t("calc.couchChallenge.share")}</Button>
        <Button type="button" onClick={() => window.print()}>{t("calc.couchChallenge.print")}</Button>
        <span role="status" className="text-sm text-muted">{message}</span>
      </div>
    </div>
  );
}
