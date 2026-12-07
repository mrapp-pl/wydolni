"use client";

import Link from "next/link";
import { useState } from "react";
import {
  formatDecimal,
  kmhPaceTable,
  paceFromSpeedKmh,
  paceFromSpeedMs,
  paceInUnit,
  speedKmh,
  speedMph,
  speedMs,
  speedPaceTable,
  treadmillGoalTable,
  type DistanceUnit,
} from "@wydolni/core/calculators";
import { formatDuration, formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import {
  CalcField,
  CalcLayout,
  numberValue,
  PaceField,
  paceValue,
  Segmented,
  UnitSwitch,
} from "./fields";
import { ResultEmpty, ResultHero, ResultList, ResultTable } from "./results";
import { SectionTitle } from "@/components/ui/SectionTitle";

type Mode = "pace" | "speed" | "ms";

export function SpeedCalc() {
  const [mode, setMode] = useState<Mode>("pace");
  const [unit, setUnit] = useState<DistanceUnit>("km");
  const [pace, setPace] = useState("");
  const [speed, setSpeed] = useState("");

  const paceSec = mode === "pace" ? paceValue(pace, "km") : null;
  const kmhInput = mode === "speed" ? numberValue(speed, 3 - 1e-9, 40) : null;
  const msInput = mode === "ms" ? numberValue(speed, 0.8 - 1e-9, 11) : null;
  const secPerKm =
    mode === "pace"
      ? paceSec
      : mode === "ms"
        ? msInput !== null
          ? paceFromSpeedMs(msInput)
          : null
        : kmhInput !== null
          ? paceFromSpeedKmh(kmhInput)
          : null;
  const kmh = secPerKm !== null ? speedKmh(secPerKm) : null;
  const mph = secPerKm !== null ? speedMph(secPerKm) : null;
  const ms = secPerKm !== null ? speedMs(secPerKm) : null;
  const unitLabel =
    unit === "mi" ? t("calc.common.perMi") : t("calc.common.perKm");

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented
            label={t("calc.calculators.speed.mode")}
            value={mode}
            onChange={setMode}
            options={[
              { value: "pace", label: t("calc.calculators.speed.modePace") },
              { value: "speed", label: t("calc.calculators.speed.modeSpeed") },
              { value: "ms", label: t("calc.calculators.speed.modeMs") },
            ]}
          />
          {mode === "pace" ? (
            <PaceField value={pace} onChange={setPace} unit="km" />
          ) : (
            <CalcField
              label={t(mode === "ms" ? "calc.calculators.speed.msLabel" : "calc.calculators.speed.speedLabel")}
              hint={t(mode === "ms" ? "calc.calculators.speed.msHint" : "calc.calculators.speed.speedHint")}
              value={speed}
              onChange={setSpeed}
              error={t(mode === "ms" ? "calc.calculators.speed.msError" : "calc.calculators.speed.speedError")}
              valid={mode === "ms" ? msInput !== null : kmhInput !== null}
              inputMode="decimal"
            />
          )}
          <UnitSwitch value={unit} onChange={setUnit} />
        </>
      }
      result={
        <div className="flex flex-col gap-6">
          {secPerKm !== null && kmh !== null && mph !== null && ms !== null ? (
            <>
              {mode === "pace" ? (
                <ResultHero
                  label={t("calc.calculators.speed.resultSpeed")}
                  value={formatDecimal(kmh, 1)}
                  unit={t("calc.common.kmh")}
                />
              ) : (
                <ResultHero
                  label={t("calc.calculators.speed.resultPace")}
                  value={formatPace(paceInUnit(secPerKm, unit))}
                  unit={unitLabel}
                />
              )}
              <ResultList
                items={[
                  ...(mode === "pace"
                    ? []
                    : [
                        {
                          label: t("calc.calculators.speed.resultSpeed"),
                          value: formatDecimal(kmh, 1),
                          unit: t("calc.common.kmh"),
                        },
                      ]),
                  ...(mode === "pace" && unit === "mi"
                    ? [
                        {
                          label: t("calc.common.pace"),
                          value: formatPace(paceInUnit(secPerKm, "mi")),
                          unit: t("calc.common.perMi"),
                        },
                      ]
                    : []),
                  ...(mode === "ms"
                    ? []
                    : [
                        {
                          label: t("calc.calculators.speed.ms"),
                          value: formatDecimal(ms, 2),
                          unit: t("calc.common.ms"),
                        },
                      ]),
                  {
                    label: t("calc.calculators.speed.mph"),
                    value: formatDecimal(mph, 2),
                    unit: t("calc.common.mph"),
                  },
                ]}
              />
            </>
          ) : (
            <ResultEmpty text={t("calc.calculators.speed.empty")} />
          )}
          <SpeedTable unit={unit} />
          <SpeedKmhTable unit={unit} />
          <TreadmillGoalsTable />
        </div>
      }
    />
  );
}

/** Tabela 3:00–9:00 co 15 s — część treści strony (renderowana też bez interakcji). */
export function SpeedTable({ unit = "km" }: { unit?: DistanceUnit }) {
  const unitLabel =
    unit === "mi" ? t("calc.common.perMi") : t("calc.common.perKm");
  return (
    <ResultTable
      caption={t("calc.calculators.speed.tableCaption")}
      columns={[
        { label: `${t("calc.common.pace")} ${unitLabel}`, numeric: true },
        { label: t("calc.common.kmh"), numeric: true },
        { label: t("calc.common.mph"), numeric: true },
      ]}
      rows={speedPaceTable().map((r) => [
        formatPace(paceInUnit(r.paceSecPerKm, unit)),
        formatDecimal(r.kmh, 1),
        formatDecimal(r.kmh / 1.609344, 2),
      ])}
    />
  );
}

/** Tabela 8–20 km/h co 0,5 — prędkość bieżni na tempo (renderowana też bez interakcji). */
export function SpeedKmhTable({ unit = "km" }: { unit?: DistanceUnit }) {
  const unitLabel = unit === "mi" ? t("calc.common.perMi") : t("calc.common.perKm");
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle size="lg">{t("calc.calculators.speed.kmhTitle")}</SectionTitle>
      <p className="max-w-prose text-md text-muted">{t("calc.calculators.speed.kmhLead")}</p>
      <ResultTable
        caption={t("calc.calculators.speed.kmhCaption")}
        columns={[
          { label: t("calc.common.kmh"), numeric: true },
          { label: `${t("calc.common.pace")} ${unitLabel}`, numeric: true },
        ]}
        rows={kmhPaceTable().map((r) => [formatDecimal(r.kmh, 1), formatPace(paceInUnit(r.paceSecPerKm, unit))])}
      />
      <p className="max-w-prose text-md text-ink">
        <Link href="/kalkulatory/nachylenie-biezni" className="inline-flex min-h-11 items-center font-semibold text-accent underline">
          {t("calc.calculators.speed.kmhLinkIncline")}
        </Link>
        {" · "}
        <Link href="/kalkulatory/okrazenia-biezni" className="inline-flex min-h-11 items-center font-semibold text-accent underline">
          {t("calc.calculators.speed.kmhLinkLaps")}
        </Link>
        {" · "}
        <Link href="/tabela-tempa/km-h-na-min-km" className="inline-flex min-h-11 items-center font-semibold text-accent underline">
          {t("calc.calculators.speed.kmhLinkTable")}
        </Link>
        {" · "}
        <Link href="/tabela-tempa/m-s-na-min-km" className="inline-flex min-h-11 items-center font-semibold text-accent underline">
          {t("calc.calculators.speed.msLinkTable")}
        </Link>
      </p>
    </section>
  );
}

/** Cele na bieżni: dystans × typowy czas mety → km/h i tempo (liczby z core; renderowane też bez JS). */
export function TreadmillGoalsTable() {
  return (
    <section className="flex flex-col gap-2">
      <SectionTitle size="lg">{t("calc.calculators.speed.goalsTitle")}</SectionTitle>
      <p className="max-w-prose text-md text-muted">{t("calc.calculators.speed.goalsLead")}</p>
      <ResultTable
        caption={t("calc.calculators.speed.goalsCaption")}
        columns={[
          { label: t("calc.calculators.speed.goalsDistance") },
          { label: t("calc.calculators.speed.goalsTime"), numeric: true },
          { label: t("calc.common.kmh"), numeric: true },
          { label: `${t("calc.common.pace")} ${t("calc.common.perKm")}`, numeric: true },
        ]}
        rows={treadmillGoalTable().map((r) => [
          t(`calc.calculators.speed.goalsDistances.${r.distance}`),
          formatDuration(r.timeSeconds),
          formatDecimal(r.kmh, 1),
          formatPace(r.paceSecPerKm),
        ])}
      />
      <p className="max-w-prose text-md text-ink">
        <Link href="/tempo" className="inline-flex min-h-11 items-center font-semibold text-accent underline">
          {t("calc.calculators.speed.goalsLinkPace")}
        </Link>
        {" · "}
        <Link href="/kalkulatory/nachylenie-biezni" className="inline-flex min-h-11 items-center font-semibold text-accent underline">
          {t("calc.calculators.speed.kmhLinkIncline")}
        </Link>
      </p>
    </section>
  );
}
