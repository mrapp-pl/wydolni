"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { addDays, isDay } from "@wydolni/core/local-day";
import { withoutPending } from "@wydolni/core/pending-delete";
import { t } from "@wydolni/ui-tokens/i18n";
import { StorageNote } from "@/components/auth/StorageNote";
import { ConsentGate } from "@/components/legal/ConsentGate";
import { useConsents } from "@/components/legal/useConsents";
import { Loading } from "@/components/plan/ui";
import { FoldCard } from "@/components/ui/FoldCard";
import { Icon } from "@/components/ui/Icon";
import { OpenOnHash } from "@/components/ui/OpenOnHash";
import { WeekStrip } from "@/components/dashboard/WeekStrip";
import { QuickLogRow, type QuickLogAction } from "@/components/ui/QuickLogRow";
import { PanelPage } from "@/components/panel/PanelPage";
import { MEAL_FOCUS_HREF, wantsMealFocus } from "./focus-link";
import { BackfillCard } from "./BackfillCard";
import { DateNav } from "./DateNav";
import { DayTargetCard, FuelHintLine } from "./DayTargetCard";
import { RecoveryNoteLine } from "./RecoveryNoteLine";
import { ExportCard } from "./ExportCard";
import { CsvImportCard } from "./CsvImportCard";
import { FoodsCard } from "./FoodsCard";
import { MealsCard } from "./MealsCard";
import { computeDay, useDayData, useRepos } from "./model";
import { QualityCard } from "./QualityCard";
import { SettingsCard } from "./SettingsCard";
import { useSwipeStep } from "@/lib/use-swipe-step";
import { useToday } from "./ui";
import { WaterCard } from "./WaterCard";
import { WeekSummaryCard } from "./WeekSummaryCard";
import { WellnessCard, wellnessSummary } from "./WellnessCard";
import { CARD_SURFACE } from "@/components/ui/Card";
import { usePendingDelete } from "@/lib/usePendingDelete";

/** Long enough to find the button with a keyboard or a screen reader. */
const UNDO_WINDOW_MS = 8000;

/**
 * Ekran „Żywienie” na jednym ekranie (kokpit): po lewej bilans dnia i posiłki, po prawej woda, jakość dnia oraz
 * waga i regeneracja; rzadko używane rzeczy (produkty i przepisy, dane do wyliczeń, eksport) są zwinięte na dole.
 * Dwie osobne zgody art. 9: dziennik żywienia (posiłki, woda, ulubione, szablony, dane do wyliczeń, eksport) za
 * `nutrition_data`, karta „Waga i regeneracja” za `health_data` — bez zgody karta pokazuje bramkę i nic nie zapisuje.
 */
const quickActions: readonly QuickLogAction[] = [
  { key: "meal", label: t("nutrition.quickLog.meal"), icon: <Icon name="nutrition" size={18} />, href: MEAL_FOCUS_HREF },
  { key: "water", label: t("nutrition.quickLog.water"), icon: <Icon name="plus" size={18} />, href: "#water" },
  { key: "weight", label: t("nutrition.quickLog.weight"), icon: <Icon name="scale" size={18} />, href: "#waga" },
  { key: "feeling", label: t("nutrition.quickLog.feeling"), icon: <Icon name="moon" size={18} />, href: "#sen" },
  { key: "calendar", label: t("nutrition.quickLog.calendar"), icon: <Icon name="plan" size={18} />, href: "/app/zywienie/kalendarz" },
];

export function NutritionScreen() {
  const today = useToday();
  const params = useSearchParams();
  const fromLink = params.get("day");
  const focusMeal = wantsMealFocus(params.get("focus"));
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked ?? (fromLink && isDay(fromLink) ? fromLink : today);
  const repos = useRepos();
  const { states } = useConsents();
  const { data, reload, error } = useDayData(repos, day, states ? states.health_data.granted : null);
  const [openAdd, setOpenAdd] = useState(0);
  const [wellnessOpen, setWellnessOpen] = useState(false);
  const pickDay = (next: string) => {
    setPicked(next === today ? null : next);
    setOpenAdd(0); // a request to add a meal belongs to the day it was made on
  };
  // Phone: swipe sideways to the next / previous day (the arrows stay); forms and sideways-scrolling rows are left alone.
  const swipe = useSwipeStep((dir) => {
    if (day) pickDay(addDays(day, dir));
  });

  // `?focus=meal` (Today, the quick-log chip, the `n` shortcut): open the add-meal form with the cursor in the search field.
  // The parameter is dropped once used, so the same link works again on this screen and a refresh does not reopen the form.
  const ready = Boolean(day && data) && Boolean(states?.nutrition_data.granted); // the form sits behind the consent gate
  useEffect(() => {
    if (!focusMeal || !ready) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the request comes from the address, known only here
    setOpenAdd((n) => n + 1);
    const url = new URL(window.location.href);
    url.searchParams.delete("focus");
    window.history.replaceState(null, "", `${url.pathname}${url.search}`);
  }, [focusMeal, ready]);

  // Deleting a meal hides it at once; the real delete runs when the undo window ends, the day changes or the page is left.
  const pending = usePendingDelete((id) => repos.nutrition.removeMeal(id), reload, UNDO_WINDOW_MS);
  const flushPending = pending.flush;
  useEffect(() => () => flushPending(), [day, flushPending]);

  if (!day || !data) {
    return (
      <PanelPage title={t("panel.nutrition.title")} backToMore>
        <Loading text={t("common.loading")} error={error} onRetry={reload} skeleton="cards" />
      </PanelPage>
    );
  }

  const shown = { ...data, meals: withoutPending(data.meals, pending.state) };
  const model = computeDay(shown);
  const lastRemovedId = pending.state.pending[pending.state.pending.length - 1];
  const lastRemoved = lastRemovedId ? data.meals.find((m) => m.id === lastRemovedId) : undefined;

  return (
    <PanelPage title={t("panel.nutrition.title")} action={<DateNav day={day} today={today} onChange={pickDay} />} backToMore>
      {/* The chips jump to cards that sit behind the consents, so they only show once both are granted. */}
      {states?.nutrition_data.granted && states.health_data.granted ? (
        <QuickLogRow ariaLabel={t("nutrition.quickLog.label")} actions={quickActions} />
      ) : null}

      <WeekStrip />

      <div className="grid items-start gap-4 wide:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]" {...swipe}>
        <div className="flex min-w-0 flex-col gap-4">
          <ConsentGate purpose="nutrition_data">
            <DayTargetCard key={`target-${day}`} data={data} model={model} repos={repos} onSaved={reload} />
            {model.fuelHint ? <FuelHintLine hint={model.fuelHint} /> : null}
            {model.recoveryNote ? <RecoveryNoteLine key={`recovery-${day}`} note={model.recoveryNote} day={day} /> : null}
            <MealsCard
              key={`meals-${day}`}
              data={shown}
              model={model}
              repos={repos}
              onSaved={reload}
              onRemove={pending.schedule}
              removed={lastRemoved ? { id: lastRemoved.id, name: lastRemoved.name } : null}
              onUndoRemove={pending.undo}
              openAdd={openAdd}
            />
            {/* First run: the day comes first; the profile form is one row under it, opened from the balance card. */}
            {!data.settings ? (
              <FoldCard id="dane-do-wyliczen" title={t("nutrition.settings.title")} summary={t("nutrition.settings.missing")}>
                <SettingsCard bare settings={null} profile={data.profile} day={day} repos={repos} onSaved={reload} />
              </FoldCard>
            ) : null}
          </ConsentGate>
        </div>
        <div className="flex min-w-0 flex-col gap-4">
          {/* Ta sama zgoda co po lewej: bez niej informacja z polem zgody jest już w lewej kolumnie. */}
          <ConsentGate purpose="nutrition_data" fallback={null}>
            <WaterCard data={data} model={model} repos={repos} onSaved={reload} />
            <QualityCard model={model} />
            {today ? <BackfillCard today={today} repos={repos} onPick={pickDay} /> : null}
            <WeekSummaryCard data={data} repos={repos} health={states ? states.health_data.granted : false} />
          </ConsentGate>
          {/* The anchor is outside the gate, so a link to it also works before the health consent. The fold keeps its state across days. */}
          <div id="wellness" className="scroll-mt-20">
            <ConsentGate purpose="health_data">
              <FoldCard title={t("nutrition.wellness.title")} open={wellnessOpen} onToggle={setWellnessOpen} summary={wellnessSummary(data.wellness.find((w) => w.day === day), model.recovery?.flags.length ?? 0)}>
                <WellnessCard key={`wellness-${day}`} data={data} model={model} repos={repos} onSaved={reload} />
              </FoldCard>
            </ConsentGate>
          </div>
        </div>
      </div>

      <ConsentGate purpose="nutrition_data" fallback={null}>
        <details className="group flex flex-col">
          <summary className={`${CARD_SURFACE} flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 text-sm font-semibold text-ink sm:px-5 [&::-webkit-details-marker]:hidden`}>
            {t("nutrition.more")}
            <Icon name="chevronRight" size={18} className="text-muted transition-transform group-open:rotate-90" />
          </summary>
          <div className="grid items-start gap-4 pt-4 wide:grid-cols-2">
            <FoodsCard data={data} repos={repos} onSaved={reload} />
            <div className="flex min-w-0 flex-col gap-4">
              {data.settings ? (
                <SettingsCard settings={data.settings} profile={data.profile} day={day} repos={repos} onSaved={reload} goalDriven={model.energySource === "goal"} />
              ) : null}
              <CsvImportCard repos={repos} onSaved={reload} />
              <ExportCard day={day} repos={repos} />
            </div>
          </div>
        </details>
      </ConsentGate>

      {states ? <OpenOnHash /> : null}

      <footer className="flex flex-col gap-1 text-xs text-muted">
        <p>{t("nutrition.disclaimer")}</p>
        <StorageNote />
      </footer>
    </PanelPage>
  );
}
