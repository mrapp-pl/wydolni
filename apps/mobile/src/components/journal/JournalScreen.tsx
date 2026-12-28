import { useLocalSearchParams, useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { Alert, Pressable, View } from "react-native";
import { PENDING_DELETE_MS } from "@wydolni/core/pending-delete";
import { groupByWeek, sliceWeeks, weekStartOf, type ActivitySport } from "@wydolni/core/activity-model";
import { filterActivities, HILLY_URL_PARAM, hillyFromSearch, JOURNAL_PERIODS, journalQuery, periodRange, sportsInRows, type JournalPeriod } from "@wydolni/core/activity-filter";
import { todayLocal } from "@wydolni/core/calendar";
import { climbTotal, HILLY_MIN_CLIMB_PER_KM, isHilly, type ClimbRow } from "@wydolni/core/climb";
import type { ActivityRow } from "@wydolni/data/activities";
import { borderWidth, radius, space } from "@wydolni/ui-tokens";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { LoadingState } from "@/components/ui/LoadingState";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FilterChip } from "@/components/ui/FilterChip";
import { ErrorText } from "@/components/ui/ErrorText";
import { Field } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { Screen } from "@/components/ui/Screen";
import { Segmented } from "@/components/ui/Segmented";
import { ScreenRefresh } from "@/components/ui/ScreenRefresh";
import { UpdatedLine } from "@/components/ui/UpdatedLine";
import { TextLink } from "@/components/ui/TextLink";
import { useToast } from "@/components/ui/Toast";
import { useStorageNote } from "@/lib/account";
import { usePendingDelete } from "@/lib/usePendingDelete";
import { useAppTheme } from "@/theme";
import { activityTitle, durationText, formatDecimal, kmText, rate, shortDate, weekLabel, weekTotal } from "./format";
import { pickAndImport, type ConfirmMerge, type ImportResult } from "./importFile";
import { DuplicatesCard } from "./DuplicatesCard";
import { ManualForm } from "./ManualForm";
import { useActivities } from "./useJournal";

const WEEKS_PER_PAGE = 8;

/** Weekly climb for the week header (#2211); null when no training of the week has height data. */
function weekClimb(items: readonly ClimbRow[]): { text: string; spoken: string } | null {
  const climb = climbTotal(items);
  if (!climb) return null;
  const m = formatDecimal(climb.gainM, 0);
  return climb.partial
    ? { text: t("journal.week.climbPartial", { m }), spoken: t("journal.week.climbPartialSpoken", { m }) }
    : { text: t("journal.week.climb", { m }), spoken: t("journal.week.climbSpoken", { m }) };
}

function WeekTotals({ week }: { week: { distanceM: number; durationS: number; count: number; items: readonly ActivityRow[] } }) {
  const climb = weekClimb(week.items);
  const base = `${weekTotal(week)} · ${tp("journal.workouts", week.count)}`;
  return (
    <AppText variant="caption" tone="muted" accessibilityLabel={climb ? `${base} · ${climb.spoken}` : undefined}>
      {climb ? `${base}\u00a0· ${climb.text}` : base}
    </AppText>
  );
}

function ActivityItem({ a, onPress }: { a: ActivityRow; onPress: () => void }) {
  const { c } = useAppTheme();
  const km = kmText(a.distance_m);
  const time = durationText(a.duration_s);
  const pace = rate(a)?.text ?? null;
  return (
    <Pressable
      accessibilityRole="link"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: space.md,
        minHeight: 56,
        paddingVertical: space.sm,
        backgroundColor: pressed ? c.zebra : "transparent",
      })}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <AppText variant="caption" tone="muted">
          {shortDate(a.local_date)}
        </AppText>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <AppText variant="label" numberOfLines={2} style={{ flexShrink: 1 }}>
            {activityTitle(a)}
          </AppText>
          {a.catalog_unit_code ? (
            <View style={{ backgroundColor: c.lane, borderRadius: radius.pill, paddingHorizontal: space.sm }}>
              <AppText variant="caption">
                {a.catalog_unit_code}
              </AppText>
            </View>
          ) : null}
        </View>
      </View>
      <View style={{ alignItems: "flex-end" }}>
        <AppText variant="number">{km ? `${km} ${t("journal.unitSuffix.km")}` : time}</AppText>
        <AppText variant="caption" tone="muted">
          {[km ? time : null, pace].filter(Boolean).join(" · ")}
        </AppText>
      </View>
      <Icon name="chevronRight" size={18} color={c.muted} />
    </Pressable>
  );
}

function ResultLine({ result, onOpen }: { result: ImportResult; onOpen: (id: string) => void }) {
  const { c } = useAppTheme();
  const background = result.kind === "added" ? c.okSoft : result.kind === "duplicate" ? c.warnSoft : c.badSoft;
  const text =
    result.kind === "error"
      ? result.message
      : result.kind === "added"
        ? t("journal.import.done", { title: result.title })
        : t("journal.import.duplicate", { date: result.date });
  return (
    <View style={{ backgroundColor: background, borderRadius: radius.control, padding: space.md, gap: space.xs }}>
      <AppText>{text}</AppText>
      {result.kind === "added" && result.shoe ? (
        <AppText variant="caption" tone="muted">
          {t("journal.shoe.importLabel", { title: result.shoe })}
        </AppText>
      ) : null}
      {result.kind !== "error" ? (
        <TextLink label={t("journal.import.open")} variant="label" onPress={() => onOpen(result.id)} />
      ) : null}
    </View>
  );
}

export function JournalScreen() {
  const router = useRouter();
  const { c } = useAppTheme();
  const { repo, rows, failed, reload, retry, refresh, refreshing, refreshFailed, updatedAt } = useActivities();
  const [manual, setManual] = useState(false);
  const [busy, setBusy] = useState(false);
  const [results, setResults] = useState<ImportResult[]>([]);
  const storageNote = useStorageNote();
  const [visibleWeeks, setVisibleWeeks] = useState(WEEKS_PER_PAGE);
  const toast = useToast();
  // Removing a duplicate = hide at once + 5 s „Cofnij”; the real delete runs when the window ends or the screen closes.
  const pendingRemoval = usePendingDelete((id) => repo.remove(id), reload);
  const visibleRows = useMemo(() => rows?.filter((r) => !pendingRemoval.state.pending.includes(r.id)) ?? null, [rows, pendingRemoval.state.pending]);
  // Text search over title and note (same core matcher as the web journal); kept in memory only.
  const [query, setQuery] = useState("");
  const [sport, setSport] = useState<ActivitySport | null>(null);
  const [period, setPeriod] = useState<JournalPeriod>("all");
  // A link with `teren=pagorkowate` (the race page, #2230) turns the filter on, also when the tab is already open.
  const linkParams = useLocalSearchParams<Record<string, string | string[]>>();
  const linkedHilly = hillyFromSearch(linkParams[HILLY_URL_PARAM]);
  const [hilly, setHilly] = useState(linkedHilly);
  const [seenLinkedHilly, setSeenLinkedHilly] = useState(linkedHilly);
  if (linkedHilly !== seenLinkedHilly) {
    setSeenLinkedHilly(linkedHilly);
    if (linkedHilly) setHilly(true);
  }
  const filterActive = sport !== null || period !== "all" || hilly || journalQuery(query) !== null;
  const matching = useMemo(
    () => (visibleRows ? filterActivities(visibleRows, { sports: sport ? [sport] : [], query, hilly, ...periodRange(period, todayLocal()) }) : null),
    [visibleRows, query, sport, period, hilly],
  );
  const sports = useMemo(() => sportsInRows(visibleRows ?? []), [visibleRows]);
  const anyHilly = useMemo(() => (visibleRows ?? []).some(isHilly), [visibleRows]);
  const clearFilter = () => {
    setHilly(false);
    setSport(null);
    setPeriod("all");
    setQuery("");
    setVisibleWeeks(WEEKS_PER_PAGE);
  };
  const { shown: weeks, hasMore } = sliceWeeks(matching ? groupByWeek(matching) : [], visibleWeeks);
  const removeDuplicate = (drop: ActivityRow) => {
    pendingRemoval.schedule(drop.id);
    toast.show({ message: t("journal.duplicates.removed"), undoLabel: t("common.undo"), durationMs: PENDING_DELETE_MS, onUndo: () => pendingRemoval.undo(drop.id) });
  };
  const thisWeek = rows ? weekStartOf(todayLocal()) : null;
  const open = (id: string) => router.push({ pathname: "/dziennik/[id]", params: { id } });

  const confirmMerge: ConfirmMerge = ({ distance, time }) =>
    new Promise((resolve) => {
      Alert.alert(t("journal.import.mergeOffer.title"), t("journal.import.mergeOffer.message", { distance, time }), [
        { text: t("journal.import.mergeOffer.no"), style: "cancel", onPress: () => resolve(false) },
        { text: t("journal.import.mergeOffer.yes"), onPress: () => resolve(true) },
      ], { cancelable: false });
    });

  async function importFiles() {
    setBusy(true);
    const out = await pickAndImport(repo, confirmMerge);
    setBusy(false);
    if (!out) return;
    setResults(out);
    if (out.some((r) => r.kind === "added")) reload();
  }

  return (
    <Screen keyboardShouldPersistTaps="handled" refreshControl={<ScreenRefresh refreshing={refreshing} onRefresh={refresh} />}>
      {updatedAt !== null && refreshFailed ? <UpdatedLine updatedAt={updatedAt} refreshFailed /> : null}
      <AppText tone="muted">{[t("journal.lead"), storageNote].filter(Boolean).join(" ")}</AppText>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.md }}>
        <Button label={busy ? t("journal.import.reading") : t("journal.import.pick")} onPress={() => void importFiles()} disabled={busy} />
        {!manual ? <Button label={t("journal.manual.open")} variant="secondary" onPress={() => setManual(true)} /> : null}
      </View>
      <AppText variant="caption" tone="muted">
        {t("journal.import.hint")}
      </AppText>
      {results.length ? (
        <View style={{ gap: space.sm }} accessibilityLiveRegion="polite">
          {results.map((r, i) => (
            <ResultLine key={i} result={r} onOpen={open} />
          ))}
        </View>
      ) : null}

      {manual ? (
        <ManualForm
          repo={repo}
          onCancel={() => setManual(false)}
          onSaved={(id) => {
            setManual(false);
            reload();
            open(id);
          }}
        />
      ) : null}

      {failed ? (
        <Card>
          <ErrorText variant="body">{t("common.loadError")}</ErrorText>
          <AppText tone="muted">{t("common.loadErrorHint")}</AppText>
          <Button label={t("common.retry")} onPress={retry} />
        </Card>
      ) : rows === null ? (
        <LoadingState label={t("journal.loading")} shape="cards" />
      ) : rows.length === 0 ? (
        <Card>
          <EmptyState variant="page" title={t("journal.emptyTitle")} icon="journal" text={t("journal.empty")} />
        </Card>
      ) : (
        <>
        <DuplicatesCard rows={visibleRows ?? rows} onKeepOnly={removeDuplicate} />
        <View accessibilityRole="search" style={{ gap: space.sm }}>
          <Field
            label={t("journal.filter.search")}
            placeholder={t("journal.filter.searchPlaceholder")}
            value={query}
            onChangeText={(v) => {
              setQuery(v);
              setVisibleWeeks(WEEKS_PER_PAGE);
            }}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="search"
            clearButtonMode="while-editing"
          />
          {sports.length > 1 ? (
            <View accessibilityRole="toolbar" accessibilityLabel={t("journal.filter.sports")} style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
              <FilterChip
                label={t("journal.filter.all")}
                selected={sport === null}
                onPress={() => {
                  setSport(null);
                  setVisibleWeeks(WEEKS_PER_PAGE);
                }}
              />
              {sports.map((s) => (
                <FilterChip
                  key={s}
                  label={t(`journal.sport.${s}`)}
                  selected={sport === s}
                  onPress={() => {
                    setSport(sport === s ? null : s);
                    setVisibleWeeks(WEEKS_PER_PAGE);
                  }}
                />
              ))}
            </View>
          ) : null}
          <Segmented
            label={t("journal.filter.period")}
            value={period}
            options={JOURNAL_PERIODS.map((p) => ({ value: p, label: t(`journal.filter.periods.${p}`) }))}
            onChange={(v) => {
              setPeriod(v);
              setVisibleWeeks(WEEKS_PER_PAGE);
            }}
          />
          {anyHilly ? (
            <View style={{ flexDirection: "row" }}>
              <FilterChip
                label={t("journal.filter.hilly", { min: HILLY_MIN_CLIMB_PER_KM })}
                selected={hilly}
                onPress={() => {
                  setHilly(!hilly);
                  setVisibleWeeks(WEEKS_PER_PAGE);
                }}
              />
            </View>
          ) : null}
          {filterActive ? (
            <View accessibilityLiveRegion="polite" style={{ gap: space.sm }}>
              <AppText variant="caption" tone="muted">
                {tp("journal.filter.shown", matching?.length ?? 0)}
              </AppText>
              {matching?.length ? <Button label={t("journal.filter.clear")} variant="secondary" onPress={clearFilter} /> : null}
            </View>
          ) : null}
        </View>
        {filterActive && matching?.length === 0 ? (
          <Card>
            <EmptyState variant="page" title={t("journal.filter.emptyTitle")} icon="journal" text={hilly ? t("journal.filter.emptyHilly", { min: HILLY_MIN_CLIMB_PER_KM }) : t("journal.filter.empty")} action={<Button label={t("journal.filter.clear")} variant="secondary" onPress={clearFilter} />} />
          </Card>
        ) : null}
        {weeks.map((week) => (
          <Card key={week.weekStart} style={{ gap: 0 }}>
            <View
              style={{
                flexDirection: "row",
                flexWrap: "wrap",
                justifyContent: "space-between",
                alignItems: "baseline",
                gap: space.sm,
                paddingBottom: space.sm,
                borderBottomWidth: borderWidth.hairline,
                borderBottomColor: c.line,
              }}
            >
              <AppText variant="label" accessibilityRole="header">
                {week.weekStart === thisWeek ? t("journal.week.current") : weekLabel(week.weekStart, week.weekEnd)}
              </AppText>
              <WeekTotals week={week} />
            </View>
            {week.items.map((a, i) => (
              <View key={a.id} style={i ? { borderTopWidth: borderWidth.hairline, borderTopColor: c.line } : undefined}>
                <ActivityItem a={a} onPress={() => open(a.id)} />
              </View>
            ))}
          </Card>
        ))}
        {hasMore ? (
          <Button
            label={t("journal.week.showEarlier")}
            variant="secondary"
            onPress={() => setVisibleWeeks((n) => n + WEEKS_PER_PAGE)}
          />
        ) : null}
        </>
      )}
    </Screen>
  );
}
