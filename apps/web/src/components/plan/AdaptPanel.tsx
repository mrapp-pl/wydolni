"use client";

import { useEffect, useState } from "react";
import { addDays, startOfWeek } from "@wydolni/core/calendar";
import { adaptNextWeek, weeklyAdherence } from "@wydolni/core/plan-adherence";
import { chosenMoveChange, moveOptions, type MoveOption } from "@wydolni/core/week-missed";
import { adaptAfterMissed, adaptForFeeling, breakReturnCard, ILL_RETURN_DAYS, type AdaptChange, type FeelingReason } from "@wydolni/core/plan-adapt";
import { planDayHeadline, type ExecutedDay, type PlanDayRow } from "@wydolni/data/plan";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { changeText, toAdaptDay } from "./adapt";
import { useApplyChanges } from "./useApplyChanges";
import { repos } from "./data";
import { dayLabel } from "./format";
import { SectionTitle, Segmented, Select } from "./ui";
import { Notice } from "@/components/ui/Notice";
import { EmptyState } from "@/components/ui/EmptyState";

/** Kotwica, która otwiera panel „Nie czuję się na 100%” (np. z pulpitu). */
export const FEELING_HASH = "#samopoczucie";

const DAY_OPTIONS = [2, 3, 5, 7, 10, 14] as const;
const DEFAULT_DAYS: Record<FeelingReason, number> = { tired: 3, ill: 5, pain: 7 };

/** Wiersze planu od poniedziałku bieżącego tygodnia do końca najdłuższego okna (14 dni + powrót po chorobie). */
async function loadWindow(today: string): Promise<{ rows: PlanDayRow[]; doneDates: string[] }> {
  const plan = repos().plan;
  const monday = startOfWeek(today);
  const [rows, executed] = await Promise.all([plan.listRange(monday, addDays(today, 14 + ILL_RETURN_DAYS)), plan.executed(monday, today)]);
  return { rows, doneDates: executed.filter((e) => e.distanceKm > 0 || e.durationS > 0).map((e) => e.date) };
}

function ChangeList({ changes, rows }: { changes: readonly AdaptChange[]; rows: readonly PlanDayRow[] }) {
  const byId = new Map(rows.map((r) => [r.id, r]));
  return (
    <ul className="flex flex-col gap-2">
      {changes.map((c) => (
        <li key={c.id} className="rounded-control border border-line px-3 py-2 text-md text-ink">
          {changeText(c, byId.get(c.id))}
        </li>
      ))}
    </ul>
  );
}

/** „Nie czuję się na 100%”: powód i liczba dni → podgląd zmian z uzasadnieniem → zapis po akceptacji. */
export function FeelingPanel({ today, onApplied }: { today: string; onApplied: () => void }) {
  // Panel montuje się po wczytaniu danych w przeglądarce, więc odczyt adresu nie psuje hydratacji.
  const linked = typeof window !== "undefined" && window.location.hash === FEELING_HASH;
  const [open, setOpen] = useState(linked);
  const [reason, setReason] = useState<FeelingReason>("tired");
  const [days, setDays] = useState(DEFAULT_DAYS.tired);
  const [data, setData] = useState<{ rows: PlanDayRow[] } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const saving = useApplyChanges(() => setVersion((v) => v + 1));

  useEffect(() => {
    if (!open) return;
    let alive = true;
    void loadWindow(today).then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, [open, today, version]);

  const changes = data ? adaptForFeeling(data.rows.map(toAdaptDay), { reason, today, days }) : [];
  const applicable = changes.filter((c) => c.action !== "keep");

  async function apply() {
    if (!data) return;
    const count = await saving.apply(changes, data.rows);
    if (count === null) return;
    setMessage(tp("plan.adapt.applied", count));
    setOpen(false);
    setData(null);
    onApplied();
  }

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
          {t("plan.adapt.open")}
        </Button>
        {message ? (
          <p className="text-md text-ok" role="status">
            {message}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <Card className="flex flex-col gap-4" id="samopoczucie">
      <SectionTitle
        action={
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {t("plan.adapt.close")}
          </Button>
        }
      >
        {t("plan.adapt.title")}
      </SectionTitle>
      <p className="max-w-prose text-md text-muted">{t("plan.adapt.lead")}</p>
      <div className="flex flex-wrap items-end gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-sm font-medium text-ink">{t("plan.adapt.reason")}</span>
          <Segmented
            label={t("plan.adapt.reason")}
            value={reason}
            options={[
              { value: "tired", label: t("plan.adapt.reasonTired") },
              { value: "ill", label: t("plan.adapt.reasonIll") },
              { value: "pain", label: t("plan.adapt.reasonPain") },
            ]}
            onChange={(value) => {
              setReason(value);
              setDays(DEFAULT_DAYS[value]);
            }}
          />
        </div>
        <Select label={t("plan.adapt.days")} value={String(days)} onChange={(e) => setDays(Number(e.target.value))} className="min-w-0 basis-40">
          {DAY_OPTIONS.map((d) => (
            <option key={d} value={d}>
              {tp("plan.adapt.daysValue", d)}
            </option>
          ))}
        </Select>
      </div>
      <Notice tone={reason === "tired" ? "info" : "warn"}>{t(reason === "tired" ? "plan.adapt.adviceTired" : reason === "ill" ? "plan.adapt.adviceIll" : "plan.adapt.advicePain")}</Notice>
      {data ? (
        changes.length === 0 ? (
          <EmptyState icon="check" text={t("plan.adapt.nothing")} />
        ) : (
          <div className="flex flex-col gap-2">
            <h3 className="text-md font-semibold text-ink">{t("plan.adapt.preview")}</h3>
            <ChangeList changes={changes} rows={data.rows} />
          </div>
        )
      ) : null}
      {saving.error}
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => void apply()} disabled={applicable.length === 0 || saving.busy}>
          {t("plan.adapt.apply")}
        </Button>
        <Button variant="ghost" onClick={() => setOpen(false)}>
          {t("plan.adapt.cancel")}
        </Button>
      </div>
    </Card>
  );
}

/** Opuszczone treningi bieżącego tygodnia: propozycja (przenieść akcent albo pominąć) — widoczna tylko, gdy jest co zmienić. */
export function MissedCard({ today, onApplied, onVisible }: { today: string; onApplied: () => void; onVisible?: (visible: boolean) => void }) {
  const [data, setData] = useState<{ rows: PlanDayRow[]; doneDates: string[] } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const saving = useApplyChanges(() => setVersion((v) => v + 1));

  useEffect(() => {
    let alive = true;
    void loadWindow(today).then((d) => alive && setData(d));
    return () => {
      alive = false;
    };
  }, [today, version]);

  const adaptDays = data ? data.rows.map(toAdaptDay) : [];
  const changes = data ? adaptAfterMissed(adaptDays, { today, doneDates: data.doneDates }) : [];
  const visible = changes.length > 0;
  useEffect(() => onVisible?.(visible), [visible, onVisible]);
  const options = data ? moveOptions(adaptDays, { today, doneDates: data.doneDates }) : [];

  async function apply() {
    if (!data) return;
    const count = await saving.apply(changes, data.rows);
    if (count === null) return;
    setMessage(tp("plan.adapt.applied", count));
    setVersion((v) => v + 1);
    onApplied();
  }

  async function moveTo(change: AdaptChange, toDate: string) {
    const chosen = chosenMoveChange(change.id, change.date, toDate, options);
    if (!data || !chosen) return;
    const count = await saving.apply([chosen], data.rows);
    if (count === null) return;
    setMessage(tp("plan.adapt.applied", count));
    setVersion((v) => v + 1);
    onApplied();
  }

  if (changes.length === 0) {
    return message ? (
      <p className="text-md text-ok" role="status">
        {message}
      </p>
    ) : null;
  }
  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("plan.adapt.missedTitle")}</SectionTitle>
      <p className="max-w-prose text-md text-muted">{t("plan.adapt.missedLead")}</p>
      <ChangeList changes={changes} rows={data?.rows ?? []} />
      {saving.error}
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => void apply()} disabled={saving.busy}>{t("plan.adapt.apply")}</Button>
      </div>
      {options.length > 0
        ? changes
            .filter((c) => c.action === "move" || c.action === "skip")
            .map((c) => <MoveDayPicker key={c.id} change={c} rows={data?.rows ?? []} options={options} onPick={(d) => void moveTo(c, d)} />)
        : null}
    </Card>
  );
}

/** „Wybierz inny dzień”: wolne dni do końca tygodnia; dzień obok mocnego treningu ma uwagę, ale zostaje do wyboru. */
function MoveDayPicker({ change, rows, options, onPick }: { change: AdaptChange; rows: readonly PlanDayRow[]; options: readonly MoveOption[]; onPick: (toDate: string) => void }) {
  const row = rows.find((r) => r.id === change.id);
  const head = row ? planDayHeadline(row) : null;
  const what = row ? row.title?.trim() || head?.catalog?.name || head?.text || "" : "";
  return (
    <details className="rounded-control border border-line px-3 py-2">
      <summary className="min-h-11 cursor-pointer py-2 text-md font-medium text-ink">
        {t("plan.adapt.chooseDay")}: {dayLabel(change.date)} {what}
      </summary>
      <p className="mb-2 max-w-prose text-md text-muted">{t("plan.adapt.chooseDayLead")}</p>
      <ul className="flex flex-wrap gap-2">
        {options.map((o) => (
          <li key={o.date}>
            <Button variant="secondary" size="sm" onClick={() => onPick(o.date)}>
              {o.flag === "adjacent-hard" ? t("plan.adapt.chooseDayCaution", { day: dayLabel(o.date) }) : t("plan.adapt.chooseDayOption", { day: dayLabel(o.date) })}
            </Button>
          </li>
        ))}
      </ul>
    </details>
  );
}

const BREAK_LOOKBACK_DAYS = 60;
const BREAK_AHEAD_DAYS = 21;
const BREAK_DISMISS_KEY = "wydolni.breakReturn.dismissed";

const dismissedToday = (today: string) => {
  try {
    return window.localStorage.getItem(BREAK_DISMISS_KEY) === today;
  } catch {
    return false;
  }
};

/**
 * Powrót po przerwie: gdy od kilku dni nie było biegu (dziennik albo odhaczony trening), pokazuje ciepły komunikat i jedną
 * propozycję z uzasadnieniem. Plan zmienia się dopiero po „Zastosuj zmiany”; „Nie teraz” chowa kartę do jutra.
 * `onVisible` — czy karta jest widoczna (pulpit wtedy nie dubluje propozycji opuszczonych treningów).
 */
export function BreakReturnCard({ today, onApplied, onVisible }: { today: string; onApplied: () => void; onVisible?: (visible: boolean) => void }) {
  const [data, setData] = useState<{ rows: PlanDayRow[]; activeDates: string[] } | null>(null);
  const [hidden, setHidden] = useState(false);
  const [version, setVersion] = useState(0);
  const saving = useApplyChanges(() => setVersion((v) => v + 1));

  useEffect(() => {
    let alive = true;
    const plan = repos().plan;
    const from = addDays(today, -BREAK_LOOKBACK_DAYS);
    void Promise.all([plan.listRange(from, addDays(today, BREAK_AHEAD_DAYS)), plan.executed(from, addDays(today, -1))]).then(([rows, executed]) => {
      if (!alive) return;
      const activeDates = [
        ...executed.filter((e) => e.distanceKm > 0 || e.durationS > 0).map((e) => e.date),
        ...rows.filter((r) => r.status === "done" || r.status === "changed").map((r) => r.day),
      ];
      setData({ rows, activeDates });
      setHidden(dismissedToday(today));
    });
    return () => {
      alive = false;
    };
  }, [today, version]);

  const proposal = data ? breakReturnCard(data.rows.map(toAdaptDay), data.activeDates, today) : null;
  const visible = !hidden && proposal !== null;

  useEffect(() => onVisible?.(visible), [visible, onVisible]);

  if (!visible || !data || !proposal) return null;

  async function apply() {
    if (!data || !proposal) return;
    if ((await saving.apply(proposal.changes, data.rows)) === null) return;
    setVersion((v) => v + 1);
    onApplied();
  }

  function dismiss() {
    try {
      window.localStorage.setItem(BREAK_DISMISS_KEY, today);
    } catch {
      // brak pamięci przeglądarki — karta schowa się do odświeżenia
    }
    setHidden(true);
  }

  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("plan.adapt.breakTitle")}</SectionTitle>
      <p className="max-w-prose text-md text-muted">{t("plan.adapt.breakLead", { days: tp("plan.adapt.breakDays", proposal.skippedDays) })}</p>
      <ChangeList changes={proposal.changes.filter((c) => c.action !== "keep")} rows={data.rows} />
      {saving.error}
      <div className="flex flex-wrap gap-3">
        <Button onClick={() => void apply()} disabled={saving.busy}>{t("plan.adapt.apply")}</Button>
        <Button variant="ghost" onClick={dismiss}>
          {t("plan.adapt.breakDismiss")}
        </Button>
      </div>
    </Card>
  );
}

const ADHERENCE_DISMISS_KEY = "wydolni.adherence.dismissed";

const adherenceDismissed = (weekStart: string) => {
  try {
    return window.localStorage.getItem(ADHERENCE_DISMISS_KEY) === weekStart;
  } catch {
    return false;
  }
};

/**
 * Propozycja na bieżący tydzień po przeglądzie poprzedniego (`weeklyAdherence`): po tygodniu z mniej niż połową treningów
 * — krótsze biegi; po częściowo zrobionym — tylko informacja, bez nadrabiania. Nic nie zmienia się samo: „Zastosuj zmiany”
 * zapisuje, „Zostaw plan bez zmian” chowa kartę do końca tygodnia (pamięć przeglądarki, bez bazy).
 * `onVisible` — czy karta proponuje krótsze biegi (pulpit nie mówi wtedy „trenuj, jak zaplanowano”).
 */
export function AdherenceCard({ today, onApplied, onVisible }: { today: string; onApplied: () => void; onVisible?: (easierPlan: boolean) => void }) {
  const weekStart = startOfWeek(today);
  const [data, setData] = useState<{ rows: PlanDayRow[]; runs: ExecutedDay[] } | null>(null);
  const [hidden, setHidden] = useState(true);
  const [version, setVersion] = useState(0);
  const saving = useApplyChanges(() => setVersion((v) => v + 1));

  useEffect(() => {
    let alive = true;
    const plan = repos().plan;
    // Logged runs of the reviewed week count for unticked plan days, as on the last-week card (#2130).
    void Promise.all([plan.listRange(addDays(weekStart, -7), addDays(weekStart, 6)), plan.executed(addDays(weekStart, -7), addDays(weekStart, -1)).catch(() => [])])
      .then(([rows, runs]) => {
        if (!alive) return;
        setData({ rows, runs });
        setHidden(adherenceDismissed(weekStart));
      });
    return () => {
      alive = false;
    };
  }, [weekStart, version]);

  const days = data ? data.rows.map(toAdaptDay) : [];
  const { next } = weeklyAdherence(days, { weekOf: addDays(weekStart, -7), runs: data?.runs ?? [] });
  const changes = data ? adaptNextWeek(days, { proposal: next, from: today }) : [];
  const info = next.code === "REPEAT_WEEK";
  const easier = !hidden && !info && changes.length > 0;
  useEffect(() => onVisible?.(easier), [easier, onVisible]);
  if (!data || hidden || (changes.length === 0 && !info)) return null;

  function dismiss() {
    try {
      window.localStorage.setItem(ADHERENCE_DISMISS_KEY, weekStart);
    } catch {
      // brak pamięci przeglądarki — karta schowa się do odświeżenia
    }
    setHidden(true);
  }

  async function apply() {
    if ((await saving.apply(changes, data?.rows ?? [])) === null) return;
    setVersion((v) => v + 1);
    onApplied();
  }

  return (
    <Card className="flex flex-col gap-3">
      <SectionTitle>{t("plan.adapt.adherence.title")}</SectionTitle>
      <p className="max-w-prose text-md text-muted">{t(info ? "plan.adapt.adherence.repeat" : "plan.adapt.adherence.reduce")}</p>
      {info ? null : <ChangeList changes={changes} rows={data.rows} />}
      {saving.error}
      <div className="flex flex-wrap gap-3">
        {info ? (
          <Button variant="secondary" onClick={dismiss}>
            {t("plan.adapt.adherence.ok")}
          </Button>
        ) : (
          <>
            <Button onClick={() => void apply()} disabled={saving.busy}>{t("plan.adapt.apply")}</Button>
            <Button variant="ghost" onClick={dismiss}>
              {t("plan.adapt.adherence.dismiss")}
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}
