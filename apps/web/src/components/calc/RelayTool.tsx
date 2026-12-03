"use client";

import { useState, useSyncExternalStore } from "react";
import {
  decodeRelayState,
  encodeRelayState,
  isRelayIssue,
  relayPlan,
  RELAY_MAX_LEGS,
  type RelayLegInput,
} from "@wydolni/core/relay";
import { formatDistance } from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { CopyCodeButton } from "@/components/ui/CopyCodeButton";
import { CalcField, clockValue, numberValue, paceValue } from "./fields";
import { ResultEmpty, ResultNote, ResultTable } from "./results";

const HASH_KEY = "sz=";
const DEFAULT_LEGS: LegText[] = [
  { km: "5", pace: "5:30" },
  { km: "5", pace: "5:00" },
  { km: "5", pace: "5:15" },
];

interface LegText {
  km: string;
  pace: string;
}
interface View {
  start: string;
  legs: LegText[];
}

const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};

const toText = (legs: RelayLegInput[]): LegText[] =>
  legs.map((l) => ({
    km: String(l.distanceKm),
    pace: formatPace(l.paceSPerKm),
  }));

/** Sztafeta: czas każdej zmiany, godziny przekazań i czas zespołu. Stan w #sz=… (tylko liczby, bez imion). Liczy @wydolni/core. */
export function RelayTool() {
  const hash = useSyncExternalStore(
    subscribeHash,
    () => window.location.hash,
    () => null,
  );
  const [override, setOverride] = useState<View | null>(null);

  let view: View = override ?? { start: "", legs: DEFAULT_LEGS };
  if (!override && hash !== null && hash.startsWith(`#${HASH_KEY}`)) {
    const decoded = decodeRelayState(hash.slice(1 + HASH_KEY.length));
    if (decoded)
      view = { start: decoded.startTime ?? "", legs: toText(decoded.legs) };
  }
  const update = (next: View) => setOverride(next);
  const setLeg = (i: number, patch: Partial<LegText>) =>
    update({
      ...view,
      legs: view.legs.map((l, j) => (j === i ? { ...l, ...patch } : l)),
    });

  const startOk = view.start.trim() === "" || clockValue(view.start) !== null;
  const parsed = view.legs.map((l) => ({
    distanceKm: numberValue(l.km, 0, 50),
    paceSPerKm: paceValue(l.pace, "km"),
  }));
  const complete = parsed.every(
    (l): l is RelayLegInput => l.distanceKm !== null && l.paceSPerKm !== null,
  );
  const result =
    complete && startOk
      ? relayPlan(parsed as RelayLegInput[], view.start.trim() || null)
      : null;
  const plan = result && !isRelayIssue(result) ? result : null;

  // origin znamy tylko w przeglądarce (po stronie serwera hash === null)
  const link =
    plan && hash !== null
      ? `${window.location.origin}${window.location.pathname}#${HASH_KEY}${encodeRelayState({ startTime: view.start.trim() || null, legs: plan.legs })}`
      : "";
  return (
    <div className="flex flex-col gap-6">
      <div className="max-w-xs">
        <CalcField
          label={t("calc.relay.startTime")}
          value={view.start}
          onChange={(start) => update({ ...view, start })}
          hint={t("calc.relay.startHint")}
          placeholder={t("calc.relay.startPlaceholder")}
          error={t("calc.relay.startError")}
          valid={startOk}
        />
      </div>
      <div className="flex flex-col gap-4">
        {view.legs.map((leg, i) => (
          <fieldset
            key={i}
            className="grid max-w-xl gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-start"
          >
            <legend className="mb-1 text-md font-semibold text-ink">
              {t("calc.relay.legTitle", { n: i + 1 })}
            </legend>
            <CalcField
              label={t("calc.relay.km")}
              value={leg.km}
              onChange={(km) => setLeg(i, { km })}
              error={t("calc.relay.kmError")}
              valid={parsed[i]!.distanceKm !== null}
              inputMode="decimal"
            />
            <CalcField
              label={t("calc.relay.pace")}
              value={leg.pace}
              onChange={(pace) => setLeg(i, { pace })}
              error={t("calc.relay.paceError")}
              valid={parsed[i]!.paceSPerKm !== null}
            />
            {view.legs.length > 1 ? (
              <Button
                variant="secondary"
                aria-label={t("calc.relay.removeLeg", { n: i + 1 })}
                onClick={() =>
                  update({ ...view, legs: view.legs.filter((_, j) => j !== i) })
                }
              >
                ×
              </Button>
            ) : null}
          </fieldset>
        ))}
        {view.legs.length < RELAY_MAX_LEGS ? (
          <div>
            <Button
              variant="secondary"
              onClick={() =>
                update({
                  ...view,
                  legs: [...view.legs, { ...view.legs.at(-1)! }],
                })
              }
            >
              {t("calc.relay.addLeg")}
            </Button>
          </div>
        ) : null}
      </div>
      {plan ? (
        <div className="flex max-w-2xl flex-col gap-3">
          <ResultNote>
            {t("calc.relay.summary", {
              km: formatDistance(plan.totalKm, 2),
              time: formatDuration(plan.totalSeconds),
              pace: formatPace(plan.avgPaceSPerKm),
            })}
          </ResultNote>
          <ResultTable
            label={t("calc.relay.tableLabel")}
            columns={[
              { label: t("calc.relay.colLeg") },
              { label: t("calc.relay.colDistance"), numeric: true },
              { label: t("calc.relay.colPace"), numeric: true },
              { label: t("calc.relay.colTime"), numeric: true },
              ...(plan.legs[0]!.endClock
                ? [{ label: t("calc.relay.colHandoff"), numeric: true }]
                : []),
            ]}
            rows={plan.legs.map((l) => [
              String(l.index),
              `${formatDistance(l.distanceKm, 2)} ${t("calc.common.km")}`,
              formatPace(l.paceSPerKm),
              formatDuration(l.seconds),
              ...(l.endClock
                ? [
                    l.endDayOffset > 0
                      ? `${l.endClock} ${t("calc.relay.nextDay")}`
                      : l.endClock,
                  ]
                : []),
            ])}
          />
          {link ? (
            <div className="flex flex-col gap-2 print:hidden">
              <label
                className="text-md font-semibold text-ink"
                htmlFor="relay-link"
              >
                {t("calc.relay.shareTitle")}
              </label>
              <input
                id="relay-link"
                readOnly
                value={link}
                className="min-h-10 w-full rounded-control border bg-surface px-3 text-md text-ink pointer-coarse:min-h-11"
                onFocus={(e) => e.currentTarget.select()}
              />
              <CopyCodeButton code={link} label={t("calc.relay.copy")} copied={t("badge.copied")} failed={t("badge.copyFailed")} />
              <ResultNote>{t("calc.relay.shareNote")}</ResultNote>
            </div>
          ) : null}
        </div>
      ) : (
        <ResultEmpty text={t("calc.relay.empty")} />
      )}
    </div>
  );
}
