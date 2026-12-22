// Phone "copy from another day": pick any earlier day that has meals, see how many entries and kcal the copy brings,
// then copy. Same core helpers as the web panel (`copySourceDays`, `copyPreview`, `copyOverlap`); nothing new is stored.

import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { copyOverlap, copyPreview, copySourceDays, defaultCopySource } from "@wydolni/core/food-log";
import type { MealType, NutritionRepo } from "@wydolni/data/nutrition";
import { space } from "@wydolni/ui-tokens";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Chips, dayLabel, fmt } from "./parts";

interface Props {
  day: string;
  repo: NutritionRepo;
  /** "all" or one meal type, chosen in the parent's "what to copy" chips */
  what: "all" | MealType;
  /** called with the ids of the new entries (empty when nothing was copied) */
  onCopied: (ids: string[]) => void;
}

export function CopyFromDay({ day, repo, what, onCopied }: Props) {
  const [open, setOpen] = useState(false);
  const [log, setLog] = useState<Awaited<ReturnType<NutritionRepo["copyLog"]>> | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [copyFailed, setCopyFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!open) return;
    let active = true;
    void repo
      .copyLog(day)
      .then((entries) => active && setLog(entries))
      .catch(() => active && setLoadFailed(true));
    return () => {
      active = false;
    };
  }, [open, repo, day, attempt]);

  const sources = useMemo(() => copySourceDays(log ?? [], day), [log, day]);
  const from = picked && sources.some((s) => s.day === picked) ? picked : defaultCopySource(sources, day);
  const mealTypes = what === "all" ? null : [what];
  const preview = from ? copyPreview(log ?? [], from, mealTypes) : null;
  const overlap = from && preview && preview.count > 0 ? copyOverlap(log ?? [], from, day, what === "all" ? (sources.find((s) => s.day === from)?.mealTypes ?? []) : [what]) : 0;

  function close() {
    setOpen(false);
    setConfirming(false);
    setPicked(null);
    setLog(null);
    setLoadFailed(false);
    setCopyFailed(false);
  }

  async function copy() {
    if (!from || !preview || preview.count === 0) return;
    if (overlap > 0 && !confirming) return setConfirming(true);
    setCopyFailed(false);
    try {
      const ids = await repo.copyMealsTracked(from, day, { fromType: what === "all" ? null : what });
      close();
      onCopied(ids);
    } catch {
      setCopyFailed(true);
    }
  }

  if (!open) return <Button label={t("nutrition.meals.copyFromOther")} variant="secondary" onPress={() => setOpen(true)} />;
  if (loadFailed) {
    return (
      <View style={{ gap: space.sm }}>
        <AppText tone="bad" accessibilityRole="alert">
          {t("nutrition.meals.copyLoadFailed")}
        </AppText>
        <Button label={t("common.retry")} variant="secondary" onPress={() => {
            setLoadFailed(false);
            setAttempt((n) => n + 1);
          }} />
        <Button label={t("nutrition.cancel")} variant="ghost" onPress={close} />
      </View>
    );
  }
  if (log === null) {
    return (
      <AppText tone="muted" accessibilityLiveRegion="polite">
        {t("nutrition.meals.copyLoading")}
      </AppText>
    );
  }
  if (sources.length === 0) {
    return (
      <View style={{ gap: space.sm }}>
        <AppText tone="muted" accessibilityLiveRegion="polite">
          {t("nutrition.meals.copyNoSources")}
        </AppText>
        <Button label={t("nutrition.cancel")} variant="ghost" onPress={close} />
      </View>
    );
  }
  return (
    <View style={{ gap: space.sm }}>
      <Chips
        label={t("nutrition.meals.copyPickDay")}
        options={sources.map((s) => ({ value: s.day, label: t("nutrition.meals.copyDayOption", { day: dayLabel(s.day), entries: tp("nutrition.meals.copyEntries", s.count) }) }))}
        value={from}
        onChange={(d) => {
          setPicked(d);
          setConfirming(false);
        }}
      />
      <AppText accessibilityLiveRegion="polite">
        {preview && preview.count > 0
          ? t("nutrition.meals.copyPreview", { entries: tp("nutrition.meals.copyEntries", preview.count), kcal: fmt(preview.kcal, 0) })
          : t("nutrition.meals.copyNothingPicked")}
      </AppText>
      <AppText variant="caption" tone="muted">
        {t("nutrition.meals.copyKeepsTime")}
      </AppText>
      {confirming ? (
        <AppText variant="caption" tone="muted" accessibilityLiveRegion="polite">
          {tp("nutrition.meals.copyAlready", overlap)}
        </AppText>
      ) : null}
      {copyFailed ? (
        <AppText tone="bad" accessibilityRole="alert">
          {t("nutrition.meals.copyFailed")}
        </AppText>
      ) : null}
      <Button label={confirming ? t("nutrition.meals.copyAnyway") : t("nutrition.meals.copySubmit")} disabled={!preview || preview.count === 0} onPress={() => void copy()} />
      <Button label={t("nutrition.cancel")} variant="ghost" onPress={close} />
    </View>
  );
}
