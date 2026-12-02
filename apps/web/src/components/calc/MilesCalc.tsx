"use client";

import Link from "next/link";
import { useState } from "react";
import { convertDistance, formatDecimal, formatDistance, paceInUnit, popularDistancesTable, type DistanceUnit } from "@wydolni/core/calculators";
import { MILE_PACE_TABLE_SLUG } from "@wydolni/core/pace-table";
import { formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { CalcField, CalcLayout, numberValue, PaceField, paceValue, Segmented, UnitSwitch } from "./fields";
import { ResultEmpty, ResultHero, ResultTable } from "./results";

type Mode = "distance" | "pace";

export function MilesCalc() {
  const [mode, setMode] = useState<Mode>("distance");
  const [unit, setUnit] = useState<DistanceUnit>("km");
  const [distance, setDistance] = useState("");
  const [pace, setPace] = useState("");
  const other: DistanceUnit = unit === "km" ? "mi" : "km";
  const otherLabel = t(`calc.common.${other}`);

  const distanceValue = mode === "distance" ? numberValue(distance, 0, 1000) : null;
  const converted = distanceValue !== null ? convertDistance(distanceValue, unit) : null;
  const paceSec = mode === "pace" ? paceValue(pace, unit) : null; // s/km
  const paceConverted = paceSec !== null ? formatPace(paceInUnit(paceSec, other)) : null;

  return (
    <CalcLayout
      inputs={
        <>
          <Segmented
            label={t("calc.calculators.milesKm.mode")}
            value={mode}
            onChange={setMode}
            options={[
              { value: "distance", label: t("calc.calculators.milesKm.modeDistance") },
              { value: "pace", label: t("calc.calculators.milesKm.modePace") },
            ]}
          />
          <UnitSwitch value={unit} onChange={setUnit} />
          {mode === "distance" ? (
            <CalcField
              label={t("calc.calculators.milesKm.distanceLabel", { unit: t(`calc.common.${unit}`) })}
              hint={t("calc.calculators.milesKm.distanceHint")}
              value={distance}
              onChange={setDistance}
              error={t("calc.calculators.milesKm.distanceError")}
              valid={distanceValue !== null}
              inputMode="decimal"
            />
          ) : (
            <PaceField value={pace} onChange={setPace} unit={unit} />
          )}
        </>
      }
      result={
        <div className="flex flex-col gap-6">
          {converted !== null ? (
            <ResultHero label={t("calc.calculators.milesKm.resultDistance")} value={formatDecimal(converted, 2)} unit={otherLabel} />
          ) : paceConverted !== null ? (
            <ResultHero
              label={t("calc.calculators.milesKm.resultPace")}
              value={paceConverted}
              unit={other === "mi" ? t("calc.common.perMi") : t("calc.common.perKm")}
            />
          ) : (
            <ResultEmpty text={t("calc.calculators.milesKm.empty")} />
          )}
          <PopularDistances />
          <Link
            href={`/tabela-tempa/${MILE_PACE_TABLE_SLUG}`}
            className="flex min-h-11 w-fit items-center rounded-pill bg-lane px-4 text-sm font-medium text-ink hover:bg-line"
          >
            {t("calc.calculators.milesKm.paceTableLink")}
          </Link>
        </div>
      }
    />
  );
}

/** Tabela popularnych dystansów w km i milach — część treści strony. */
export function PopularDistances() {
  return (
    <ResultTable
      caption={t("calc.calculators.milesKm.tableCaption")}
      columns={[
        { label: t("calc.calculators.milesKm.colDistance") },
        { label: t("calc.common.km"), numeric: true },
        { label: t("calc.common.mi"), numeric: true },
      ]}
      rows={popularDistancesTable().map((r) => [
        t(`calc.calculators.milesKm.race.${r.id}`),
        formatDistance(r.km, 1),
        formatDecimal(r.miles, 2),
      ])}
    />
  );
}
