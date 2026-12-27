"use client";

import { type ReactNode, useEffect, useMemo, useState } from "react";
import { dayDotMonth } from "@wydolni/core/activity-format";
import type { ActivitySample } from "@wydolni/core/activity-model";
import { parseDecimal } from "@wydolni/core/calculators";
import { todayLocal } from "@wydolni/core/calendar";
import { resolveHrLoadInputs } from "@wydolni/core/hr-load";
import { compareStepTests, type Crossing, LACTATE_RANGE, type LactateReading, lactateReading, paceAtHr, type StepTest, stepTestFromSamples } from "@wydolni/core/step-test";
import type { ActivitiesRepo, ActivityRow } from "@wydolni/data/activities";
import type { ProfileRepo, ZonesRow } from "@wydolni/data/profile";
import { type EarlierStepTest, earlierStepTests } from "@wydolni/data/step-tests";
import { t } from "@wydolni/ui-tokens/i18n";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { formatDuration, formatPace } from "./format";

/** Heart rate the runner already knows as their threshold; the test itself never sets one. */
type Known = { kind: "lt2" | "lthr"; hr: number };

/** Same order as the training load (lab LT2, then LTHR). A share of HRmax is a guess, not a known value, so it is left out. */
function knownThreshold(row: ZonesRow | null): Known | null {
  const inputs = resolveHrLoadInputs({ lthr: row?.lthr, lt1: row?.lt1_hr, lt2: row?.lt2_hr });
  if (inputs.kind !== "ready") return null;
  const hr = inputs.profile.hrThreshold;
  return { kind: hr === row?.lt2_hr ? "lt2" : "lthr", hr };
}

const testDate = (localDate: string) => `${dayDotMonth(localDate)}.${localDate.slice(0, 4)}`;

function SubTitle({ children }: { children: ReactNode }) {
  return <h3 className="text-md font-semibold text-ink">{children}</h3>;
}

function Table({ label, head, rows }: { label: string; head: string[]; rows: string[][] }) {
  return (
    <ScrollRegion label={label} className="-mx-4 px-4 sm:mx-0 sm:px-0">
      <table className="w-full font-numeric text-md">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr className="border-b border-line text-left text-sm text-muted">
            {head.map((h, i) => (
              <th key={h} scope="col" className={["py-2 font-medium whitespace-nowrap", i ? "pl-3 text-right" : ""].join(" ")}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((cells, r) => (
            <tr key={r} className="even:bg-zebra">
              {cells.map((cell, i) =>
                i === 0 ? (
                  <th key={i} scope="row" className="py-2 pl-1 text-left font-medium text-ink">
                    {cell}
                  </th>
                ) : (
                  <td key={i} className="py-2 pl-3 text-right whitespace-nowrap text-ink">
                    {cell}
                  </td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </ScrollRegion>
  );
}

const crossingText = (c: Crossing | null) =>
  c === null ? "–" : c.kind === "at" ? t("stepTest.known.at", { pace: formatPace(c.paceSPerKm) }) : t(`stepTest.known.${c.kind}`);

const signedDiff = (d: number) => (d > 0 ? `+${d}` : d < 0 ? `−${-d}` : "0");

/**
 * „Test progu”: shows itself when the recording reads as a step test (`stepTestFromSamples`) and compares it with the
 * runner's earlier tests, found the same way. Without lactate no pace is called a threshold. Lactate values stay in
 * this component: not saved, not sent anywhere. Read-only otherwise, so the coach's view uses it unchanged.
 */
export function StepTestCard({
  repo,
  activity,
  samples,
  profile,
}: {
  repo: Pick<ActivitiesRepo, "list" | "getStream">;
  activity: ActivityRow;
  samples: readonly ActivitySample[] | undefined;
  profile: Pick<ProfileRepo, "current">;
}) {
  const test = useMemo(() => (activity.source === "strava" ? null : stepTestFromSamples(samples)), [activity.source, samples]);
  const [earlier, setEarlier] = useState<EarlierStepTest[] | null>(null);
  const [known, setKnown] = useState<Known | null | undefined>(undefined);

  // Pola zamiast całego wiersza: zapis notatki lub RPE nie ma czytać nagrań od nowa.
  const { id, distance_m, started_at } = activity;
  useEffect(() => {
    if (!test) return;
    let alive = true;
    earlierStepTests(repo, { id, distance_m, started_at }).then(
      (list) => alive && setEarlier(list),
      () => alive && setEarlier([]),
    );
    profile.current(todayLocal()).then(
      (row) => alive && setKnown(knownThreshold(row)),
      () => alive && setKnown(null),
    );
    return () => {
      alive = false;
    };
  }, [repo, id, distance_m, started_at, test, profile]);

  if (!test) return null;
  const { steps } = test;
  const hasHr = steps.some((s) => s.hrLast60 !== null);
  const typical = [...steps].map((s) => s.durationS).sort((a, b) => a - b)[Math.floor(steps.length / 2)]!;
  const whole = (v: number | null) => (v === null ? "–" : String(Math.round(v)));

  return (
    <Card className="flex flex-col gap-4" aria-labelledby="step-test-title">
      {/* Długość stopnia co 10 s: granice z nagrania są dokładne do kilku sekund. */}
      <SectionTitle id="step-test-title" size="lg" note={t("stepTest.lead", { count: steps.length, time: formatDuration(Math.round(typical / 10) * 10) })}>
        {t("stepTest.title")}
      </SectionTitle>
      <Table
        label={t("stepTest.title")}
        head={[t("stepTest.step"), t("stepTest.pace"), t("stepTest.hr"), t("stepTest.max")]}
        rows={steps.map((s) => [String(s.index), formatPace(s.paceSPerKm), whole(s.hrLast60), whole(s.maxHr)])}
      />
      <p className="max-w-prose text-sm text-muted">{t(hasHr ? "stepTest.hrNote" : "stepTest.noHr")}</p>

      {hasHr && known !== undefined ? (
        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <SubTitle>{t("stepTest.known.title")}</SubTitle>
          {known ? (
            <>
              <p className="text-md text-ink">{t(`stepTest.known.${known.kind}`, { hr: known.hr })}</p>
              <ul className="flex flex-col gap-1 text-md text-ink">
                <li>
                  {t("stepTest.known.thisTest")}: <span className="font-numeric font-semibold">{crossingText(paceAtHr(test, known.hr))}</span>
                </li>
                {(earlier ?? []).map((e) => (
                  <li key={e.id}>
                    {testDate(e.localDate)}: <span className="font-numeric">{crossingText(paceAtHr(e.test, known.hr))}</span>
                  </li>
                ))}
              </ul>
              <p className="max-w-prose text-sm text-muted">{t("stepTest.known.note")}</p>
            </>
          ) : (
            <p className="max-w-prose text-md text-muted">{t("stepTest.known.none")}</p>
          )}
        </div>
      ) : null}

      {hasHr && earlier ? (
        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <SubTitle>{t("stepTest.compare.title")}</SubTitle>
          {earlier.length ? (
            <>
              <Table
                label={t("stepTest.compare.title")}
                head={[t("stepTest.pace"), t("stepTest.known.thisTest"), ...earlier.map((e) => testDate(e.localDate))]}
                rows={compareStepTests(test, earlier.map((e) => e.test)).map((r) => [
                  formatPace(r.paceSPerKm),
                  whole(r.hr),
                  ...r.earlier.map((e) => (e.hr === null ? "–" : e.diff === null ? String(e.hr) : `${e.hr} (${signedDiff(e.diff)})`)),
                ])}
              />
              <p className="max-w-prose text-sm text-muted">{t("stepTest.compare.note")}</p>
            </>
          ) : (
            <p className="max-w-prose text-md text-muted">{t("stepTest.compare.first")}</p>
          )}
        </div>
      ) : null}

      <LactateSection test={test} />
    </Card>
  );
}

function LactateSection({ test }: { test: StepTest }) {
  const [texts, setTexts] = useState<Record<number, string>>({});
  const parsed = test.steps.map((s) => {
    const text = texts[s.index]?.trim() ?? "";
    const value = parseDecimal(text);
    const ok = value !== null && value >= LACTATE_RANGE.min && value <= LACTATE_RANGE.max;
    return { value: ok ? value : null, error: text !== "" && !ok };
  });
  const typed = parsed.some((p) => p.value !== null);
  const reading = lactateReading(test, parsed.map((p) => p.value));

  return (
    <details className="rounded-control border border-line px-4 py-2">
      <summary className="min-h-10 pointer-coarse:min-h-11 cursor-pointer content-center text-md font-medium text-ink">{t("stepTest.lactate.open")}</summary>
      <div className="flex flex-col gap-4 pt-2 pb-2">
        <p className="max-w-prose text-sm text-muted">{t("stepTest.lactate.lead")}</p>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          {test.steps.map((s, i) => (
            <Field
              key={s.index}
              label={t("stepTest.lactate.field", { step: s.index, pace: formatPace(s.paceSPerKm) })}
              inputMode="decimal"
              numeric
              value={texts[s.index] ?? ""}
              onChange={(e) => setTexts((prev) => ({ ...prev, [s.index]: e.target.value }))}
              error={parsed[i]!.error ? t("stepTest.lactate.error") : undefined}
            />
          ))}
        </div>
        <div aria-live="polite" className="flex flex-col gap-3">
          {reading ? <LactateResult reading={reading} /> : typed ? <p className="text-md text-muted">{t("stepTest.lactate.needMore")}</p> : null}
        </div>
      </div>
    </details>
  );
}

function LactateResult({ reading }: { reading: LactateReading }) {
  const at = (r: { paceSPerKm: number; hr: number | null }) =>
    r.hr === null ? t("stepTest.lactate.at", { pace: formatPace(r.paceSPerKm) }) : t("stepTest.lactate.atHr", { pace: formatPace(r.paceSPerKm), hr: Math.round(r.hr) });
  const { fixed4, dmax } = reading;
  const items = [
    { name: t("stepTest.lactate.fixed4"), value: fixed4 === null ? "–" : fixed4.kind === "at" ? at(fixed4.reading) : t(`stepTest.lactate.${fixed4.kind}`), note: t("stepTest.lactate.fixed4Note") },
    { name: t("stepTest.lactate.dmax"), value: dmax ? at(dmax) : t("stepTest.lactate.dmaxNone"), note: t("stepTest.lactate.dmaxNote") },
  ];
  return (
    <>
      <dl className="flex flex-col gap-3">
        {items.map((item) => (
          <div key={item.name}>
            <dt className="text-sm font-medium text-ink">{item.name}</dt>
            <dd className="flex flex-col">
              <span className="font-numeric text-md font-semibold text-ink">{item.value}</span>
              <span className="max-w-prose text-sm text-muted">{item.note}</span>
            </dd>
          </div>
        ))}
      </dl>
      <p className="max-w-prose text-sm text-muted">{t("stepTest.lactate.note")}</p>
    </>
  );
}
