import { useState } from "react";
import { View } from "react-native";
import { estimateHrmax } from "@wydolni/core/calculators";
import { resolveHrZones } from "@wydolni/core/zones";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { AdvancedOptions, CalcInput, Chips, FieldPair, formatHrRange, numberValue, ResultEmpty, ResultHero, ResultNote, ResultRow } from "./parts";

// Wzór: apps/web/src/components/calc/HrZonesCalc.tsx (te same reguły i teksty).

type Mode = "hrmax" | "lthr" | "lab";

const hrValue = (text: string) => {
  const n = numberValue(text, 79.5, 230);
  return n === null ? null : Math.round(n);
};

function HrInput({ label, hint, value, onChange }: { label: string; hint?: string; value: string; onChange: (v: string) => void }) {
  return (
    <CalcInput
      label={label}
      hint={hint}
      value={value}
      onChange={onChange}
      error={t("calc.common.errors.hr")}
      valid={hrValue(value) !== null}
      keyboard="number"
    />
  );
}

export function HrZonesCalc() {
  const [mode, setMode] = useState<Mode>("hrmax");
  const [hrmax, setHrmax] = useState("");
  const [age, setAge] = useState("");
  const [lthr, setLthr] = useState("");
  const [lt1, setLt1] = useState("");
  const [lt2, setLt2] = useState("");

  const measuredHrmax = hrValue(hrmax);
  const ageYears = numberValue(age, 0, 200);
  const estimated = mode === "hrmax" && measuredHrmax === null && ageYears !== null ? estimateHrmax(ageYears) : null;
  const effectiveHrmax = measuredHrmax ?? estimated ?? undefined;
  const lthrValue = hrValue(lthr);
  const lab = { lt1: hrValue(lt1), lt2: hrValue(lt2) };
  const labOrderError = mode === "lab" && lab.lt1 !== null && lab.lt2 !== null && lab.lt1 >= lab.lt2;

  const set =
    mode === "hrmax"
      ? effectiveHrmax !== undefined
        ? resolveHrZones({ hrmax: effectiveHrmax })
        : null
      : mode === "lthr"
        ? lthrValue !== null
          ? resolveHrZones({ lthr: lthrValue, hrmax: measuredHrmax ?? undefined })
          : null
        : lab.lt1 !== null && lab.lt2 !== null && !labOrderError
          ? resolveHrZones({ lab: { lt1: lab.lt1, lt2: lab.lt2 }, hrmax: measuredHrmax ?? undefined })
          : null;

  const heroValue = mode === "hrmax" ? effectiveHrmax : mode === "lthr" ? lthrValue : lab.lt2;
  const heroLabel = mode === "hrmax" ? "HRmax" : mode === "lthr" ? "LTHR" : "LT2";

  return (
    <>
      <Card>
        <Chips
          label={t("calc.calculators.hrZones.basedOn")}
          value={mode}
          onChange={setMode}
          options={(["hrmax", "lthr", "lab"] as const).map((v) => ({ value: v, label: t(`calc.calculators.hrZones.modes.${v}`) }))}
        />
        {mode === "hrmax" ? (
          <>
            <HrInput label={t("calc.calculators.hrZones.hrmax")} hint={t("calc.calculators.hrZones.hrmaxHint")} value={hrmax} onChange={setHrmax} />
            <CalcInput
              label={t("calc.calculators.hrZones.age")}
              hint={t("calc.calculators.hrZones.ageHint")}
              value={age}
              onChange={setAge}
              error={t("calc.common.errors.age")}
              valid={ageYears !== null && estimateHrmax(ageYears) !== null}
              keyboard="number"
            />
          </>
        ) : null}
        {mode === "lthr" ? (
          <HrInput label={t("calc.calculators.hrZones.lthr")} hint={t("calc.calculators.hrZones.lthrHint")} value={lthr} onChange={setLthr} />
        ) : null}
        {mode === "lab" ? (
          <View style={{ gap: space.xs }}>
            <FieldPair>
              <HrInput label={t("calc.calculators.hrZones.lt1")} value={lt1} onChange={setLt1} />
              <HrInput label={t("calc.calculators.hrZones.lt2")} value={lt2} onChange={setLt2} />
            </FieldPair>
            <AppText variant="caption" tone="muted">
              {t("calc.calculators.hrZones.labHint")}
            </AppText>
          </View>
        ) : null}
        {mode !== "hrmax" ? (
          <AdvancedOptions>
            <HrInput
              label={t("calc.calculators.hrZones.hrmaxOptional")}
              hint={t("calc.calculators.hrZones.hrmaxFillHint")}
              value={hrmax}
              onChange={setHrmax}
            />
          </AdvancedOptions>
        ) : null}
      </Card>

      <Card accessibilityLiveRegion="polite">
        {set && heroValue !== null && heroValue !== undefined ? (
          <>
            <ResultHero label={heroLabel} value={String(heroValue)} unit={t("calc.common.bpm")} />
            {estimated !== null ? <ResultNote tone="warn" text={t("calc.calculators.hrZones.estimated", { value: estimated })} /> : null}
            <ResultRow header first cells={[t("calc.common.zone"), `${t("calc.calculators.hrZones.range")} (${t("calc.common.bpm")})`]} />
            {set.zones.map((zone) => (
              <ResultRow
                key={zone.code}
                cells={[
                  <AppText key="z">
                    <AppText variant="number">{zone.code}</AppText>
                    <AppText tone="muted">{`  ${t(`calc.zones.${zone.code}.name`)}`}</AppText>
                  </AppText>,
                  <View key="r" style={{ alignItems: "flex-end" }}>
                    <AppText variant="number">{formatHrRange(zone)}</AppText>
                    <AppText variant="caption" tone="muted">
                      {`${t("calc.calculators.hrZones.source")}: ${t(`calc.calculators.hrZones.sourceNames.${zone.source}`)}`}
                    </AppText>
                  </View>,
                ]}
              />
            ))}
          </>
        ) : labOrderError ? (
          <ResultNote tone="warn" text={t("calc.calculators.hrZones.labOrder")} />
        ) : (
          <ResultEmpty text={t("calc.calculators.hrZones.empty")} />
        )}
      </Card>
    </>
  );
}
