import { useState } from "react";
import { View } from "react-native";
import { type TargetReason, type TargetReasonsInput, dayTargetReasons } from "@wydolni/core/target-reasons";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { Button } from "@/components/ui/Button";
import { TextLink } from "@/components/ui/TextLink";
import { fmt } from "./parts";

/** One plain-Polish sentence for a reason from core `dayTargetReasons`. */
export function targetReasonLine(r: TargetReason): string {
  switch (r.code) {
    case "noData":
      return t("nutrition.target.why.noData");
    case "energy":
      return r.runKcal > 0 ? t("nutrition.target.why.energy", { tdee: fmt(r.tdeeKcal, 0), run: fmt(r.runKcal, 0) }) : t("nutrition.target.why.energyNoRun", { tdee: fmt(r.tdeeKcal, 0) });
    case "run":
      return t(`nutrition.target.why.run.${r.source}`, { km: fmt(r.km, 1) });
    case "strength":
      return t(r.planned ? "nutrition.target.why.strength.planned" : "nutrition.target.why.strength.logged", { minutes: fmt(r.minutes, 0), kcal: fmt(r.kcal, 0) });
    case "dayKind":
      return t(`nutrition.target.why.dayKind.${r.source}`, { kind: t(`nutrition.dayKind.${r.kind}`).toLowerCase() });
    case "deficit":
      return t(r.from === "goal" ? "nutrition.target.why.deficitGoal" : "nutrition.target.why.deficitManual", { kcal: fmt(r.kcal, 0) });
    case "surplus":
      return t(r.from === "goal" ? "nutrition.target.why.surplusGoal" : "nutrition.target.why.surplusManual", { kcal: fmt(r.kcal, 0) });
    case "kcalFloor":
      return t("nutrition.target.why.kcalFloor", { kcal: fmt(r.kcal, 0) });
    case "weightBasis":
      return r.actualKg !== null && r.actualKg > r.referenceKg + 0.05
        ? t("nutrition.target.why.weightBasisActual", { reference: fmt(r.referenceKg, 1), actual: fmt(r.actualKg, 1) })
        : t("nutrition.target.why.weightBasis", { reference: fmt(r.referenceKg, 1) });
    default:
      return t(`nutrition.target.why.${r.code}`);
  }
}

/** "Why this number?" link and bottom sheet for the day target: lists what core used, adds no calculation. The back gesture closes it. */
export function WhyTargetSheet({ input }: { input: TargetReasonsInput }) {
  const [open, setOpen] = useState(false);
  const reasons = dayTargetReasons(input);
  return (
    <>
      <TextLink label={t("nutrition.target.why.link")} variant="label" onPress={() => setOpen(true)} />
      <BottomSheet visible={open} onClose={() => setOpen(false)} closeLabel={t("nutrition.target.why.close")}>
        <AppText variant="title" accessibilityRole="header">{t("nutrition.target.why.title")}</AppText>
        <AppText tone="muted">{t("nutrition.target.why.intro")}</AppText>
        <View style={{ gap: space.sm }}>
          {reasons.map((r) => (
            <AppText key={r.code}>{`• ${targetReasonLine(r)}`}</AppText>
          ))}
        </View>
        <Button label={t("nutrition.target.why.close")} variant="secondary" onPress={() => setOpen(false)} />
      </BottomSheet>
    </>
  );
}
