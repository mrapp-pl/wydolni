"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { parseClock } from "@wydolni/core/calculators";
import { MAX_GROUPS, MAX_REPS, VOLUME_VARIANT_IDS, groupPaces, staggerStarts, volumeVariants, type VolumeVariantId } from "@wydolni/core/group-session";
import {
  GROUP_RESULT_KINDS,
  parseGroupState,
  parseGroupVariant,
  serializeGroupState,
  toGroupInputs,
  type GroupResultEntry,
  type GroupResultKind,
} from "@wydolni/core/group-session-url";
import { PACE_ZONES, type PaceZone } from "@wydolni/core/paces";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { PrintFooter } from "@/components/site/PrintFooter";
import { Button } from "@/components/ui/Button";
import { useTransientState } from "@/components/ui/useTransientState";
import { ScrollRegion } from "@/components/ui/ScrollRegion";
import { GroupAnnouncement } from "./GroupAnnouncement";
import { CalcField, Segmented, SelectField, TimeField, numberValue } from "./fields";
import { SectionTitle } from "@/components/ui/SectionTitle";

interface GroupRow {
  kind: GroupResultKind;
  time: string;
}

const intText = (text: string, min: number, max: number): number | null => {
  const n = numberValue(text, min - 1, max);
  return n !== null && Number.isInteger(n) ? n : null;
};

/** „Trening grupowy”: to samo zadanie, 2–5 grup A/B/C… o różnej formie; tempa, czasy odcinków i przesunięcia startu. */
export function GroupSessionTool() {
  const params = useSearchParams();
  const [initial] = useState(() => parseGroupState(params));
  const [zone, setZone] = useState<PaceZone>(initial.workout.zone);
  const [reps, setReps] = useState(String(initial.workout.reps));
  const [distance, setDistance] = useState(String(initial.workout.distanceM));
  const [rest, setRest] = useState(String(initial.workout.restS));
  const [rows, setRows] = useState<GroupRow[]>(() => initial.groups.map((g) => ({ kind: g.kind, time: formatDuration(g.timeSeconds) })));
  const [variant, setVariant] = useState<VolumeVariantId>(() => parseGroupVariant(params));
  const [message, setMessage] = useTransientState("");

  const repsN = intText(reps, 1, MAX_REPS);
  const distanceN = intText(distance, 50, 10_000);
  const restN = intText(rest, 0, 1800);
  const entries: (GroupResultEntry | null)[] = rows.map((r) => {
    const s = parseClock(r.time);
    return s === null || s < 60 ? null : { kind: r.kind, timeSeconds: Math.round(s) };
  });
  const valid = repsN !== null && distanceN !== null && restN !== null && entries.every((e) => e !== null);
  const baseWorkout = valid ? { reps: repsN, distanceM: distanceN, zone, restS: restN } : null;
  const variants = baseWorkout ? volumeVariants(baseWorkout) : null;
  const chosen = variants?.find((x) => x.id === variant)?.workout ?? null;
  const plans = chosen ? groupPaces(chosen, toGroupInputs(entries as GroupResultEntry[])) : null;
  const delays = plans ? staggerStarts(plans) : null;

  const href = (v: VolumeVariantId = variant) => {
    const base = window.location.pathname;
    return valid
      ? `${base}${serializeGroupState({ workout: { reps: repsN, distanceM: distanceN, zone, restS: restN }, groups: entries as GroupResultEntry[] }, v)}`
      : base;
  };
  const syncUrl = () => window.history.replaceState(null, "", href());

  const updateRows = (next: GroupRow[]) => {
    setRows(next);
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${href()}`);
      setMessage(t("calc.groupSession.linkCopied"));
    } catch {
      setMessage(t("calc.groupSession.copyFailed"));
    }
  };

  const label = (i: number) => String.fromCharCode(65 + i);
  const workoutText = `${chosen?.reps ?? repsN ?? "?"} × ${distanceN ?? "?"} m · ${t(`calc.zones.${zone}.name`)}`;

  return (
    <div className="print-area flex flex-col gap-6" onBlur={syncUrl}>
      <div className="flex flex-col gap-4 print:hidden">
        <SectionTitle size="lg">{t("calc.groupSession.workout")}</SectionTitle>
        <div className="grid gap-3 sm:grid-cols-2">
          <SelectField
            label={t("calc.groupSession.zone")}
            value={zone}
            options={PACE_ZONES.map((z) => ({ value: z, label: t(`calc.zones.${z}.name`) }))}
            onChange={setZone}
          />
          <CalcField
            label={t("calc.groupSession.reps")}
            value={reps}
            onChange={setReps}
            error={t("calc.groupSession.errors.reps", { max: MAX_REPS })}
            valid={repsN !== null}
            inputMode="numeric"
          />
          <CalcField
            label={t("calc.groupSession.distance")}
            value={distance}
            onChange={setDistance}
            error={t("calc.groupSession.errors.distance")}
            valid={distanceN !== null}
            inputMode="numeric"
          />
          <CalcField
            label={t("calc.groupSession.rest")}
            hint={t("calc.groupSession.restHint")}
            value={rest}
            onChange={setRest}
            error={t("calc.groupSession.errors.rest")}
            valid={restN !== null}
            inputMode="numeric"
          />
        </div>

        <SectionTitle size="lg">{t("calc.groupSession.groups")}</SectionTitle>
        <ul className="flex flex-col gap-3">
          {rows.map((row, i) => (
            <li key={i} className="grid items-start gap-3 sm:grid-cols-[auto_1fr_1fr_auto]">
              <span className="font-numeric pt-8 text-lg font-bold text-ink">{label(i)}</span>
              <SelectField
                label={t("calc.groupSession.resultKind", { group: label(i) })}
                value={row.kind}
                options={GROUP_RESULT_KINDS.map((k) => ({ value: k, label: t(`calc.distances.${k}`) }))}
                onChange={(kind) => updateRows(rows.map((r, j) => (j === i ? { ...r, kind } : r)))}
              />
              <TimeField
                label={t("calc.groupSession.resultTime", { group: label(i) })}
                value={row.time}
                onChange={(time) => updateRows(rows.map((r, j) => (j === i ? { ...r, time } : r)))}
              />
              {rows.length > 1 ? (
                <Button
                  type="button"
                  variant="ghost"
                  className="sm:mt-6"
                  aria-label={t("calc.groupSession.removeGroup", { group: label(i) })}
                  onClick={() => updateRows(rows.filter((_, j) => j !== i))}
                >
                  {t("calc.groupSession.remove")}
                </Button>
              ) : (
                <span />
              )}
            </li>
          ))}
        </ul>
        {rows.length < MAX_GROUPS ? (
          <div>
            <Button type="button" variant="secondary" onClick={() => updateRows([...rows, { kind: "10k", time: "" }])}>
              {t("calc.groupSession.addGroup")}
            </Button>
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-3">
        <p className="hidden text-lg font-bold print:block">
          {t("calc.groupSession.printTitle")}: {workoutText}
          {variants ? ` (${t(`calc.groupSession.variant.${variant}`)})` : ""}
        </p>
        {variants ? (
          <div className="flex flex-col gap-2 print:hidden">
            <Segmented
              label={t("calc.groupSession.variantLabel")}
              value={variant}
              options={VOLUME_VARIANT_IDS.map((id) => ({ value: id, label: t(`calc.groupSession.variant.${id}`) }))}
              onChange={(v) => { setVariant(v); window.history.replaceState(null, "", href(v)); }}
            />
            <p className="text-sm text-muted">
              {variants.map((x) => `${t(`calc.groupSession.variant.${x.id}`)}: ${x.workout.reps} × ${x.workout.distanceM} m, ${t("calc.groupSession.restShort", { rest: formatDuration(x.workout.restS) })}`).join(" · ")}
            </p>
          </div>
        ) : null}
        {plans && delays ? (
          <>
            <p className="text-md text-ink">{t("calc.groupSession.summary", { workout: workoutText, rest: formatDuration(chosen?.restS ?? restN ?? 0) })}</p>
            <ScrollRegion label={t("calc.groupSession.tableLabel")}>
              <table className="w-full border-collapse text-md">
                <caption className="sr-only">{t("calc.groupSession.tableLabel")}</caption>
                <thead>
                  <tr className="border-b border-line">
                    <th scope="col" className="py-2 pr-3 text-left text-sm font-medium text-muted">{t("calc.groupSession.colGroup")}</th>
                    <th scope="col" className="px-2 py-2 text-right text-sm font-medium text-muted">{t("calc.groupSession.colPace")}</th>
                    <th scope="col" className="px-2 py-2 text-right text-sm font-medium text-muted">{t("calc.groupSession.colRep")}</th>
                    <th scope="col" className="px-2 py-2 text-right text-sm font-medium text-muted">{t("calc.groupSession.colStart")}</th>
                  </tr>
                </thead>
                <tbody>
                  {plans.map((p, i) => (
                    <tr key={p.label} className="border-b border-line last:border-b-0">
                      <th scope="row" className="py-2 pr-3 text-left font-semibold text-ink">{p.label}</th>
                      <td className="font-numeric px-2 py-2 text-right whitespace-nowrap text-ink">
                        {formatPace(p.range.fast)}–{formatPace(p.range.slow)}
                      </td>
                      <td className="font-numeric px-2 py-2 text-right whitespace-nowrap text-ink">{formatDuration(p.repSeconds)}</td>
                      <td className="font-numeric px-2 py-2 text-right whitespace-nowrap text-ink">
                        {delays[i] === 0 ? t("calc.groupSession.startNow") : `+${formatDuration(delays[i]!)}`}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ScrollRegion>
            <p className="text-sm text-muted">{t("calc.groupSession.staggerNote")}</p>
          </>
        ) : (
          <p className="text-md text-muted print:hidden" role="status">{t("calc.groupSession.invalid")}</p>
        )}
        <PrintFooter path="/narzedzia/trening-grupowy" />
        <p className="hidden text-sm print:block">{t("calc.groupSession.template")}</p>
      </div>

      {chosen && plans ? <GroupAnnouncement workout={chosen} plans={plans} /> : null}

      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <Button type="button" onClick={() => window.print()} disabled={!plans}>
          {t("calc.groupSession.print")}
        </Button>
        <Button type="button" variant="secondary" onClick={share} disabled={!valid}>
          {t("calc.groupSession.share")}
        </Button>
        <span role="status" className="text-sm text-muted">{message}</span>
      </div>
    </div>
  );
}
