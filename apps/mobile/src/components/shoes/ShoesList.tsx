// Buty na telefonie (wersja uproszczona): lista z przebiegiem i stanem, ostrzeżenia, dodanie pary.

import { useCallback, useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { createShoesRepo, DEFAULT_SHOE_LIMIT_M, loadShoeOverview, SHOE_ROLES, shoeName, type ShoeOverview, type ShoeRole } from "@wydolni/data/shoes";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { LoadingState } from "@/components/ui/LoadingState";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorText } from "@/components/ui/ErrorText";
import { cancelWithGuard } from "@/components/ui/confirmDiscard";
import { Field } from "@/components/ui/Field";
import { Screen } from "@/components/ui/Screen";
import { ScreenRefresh } from "@/components/ui/ScreenRefresh";
import { store } from "@/lib/data";
import { Bar, Chips, Note, fmt, readNumber } from "@/components/nutrition/parts";

const km = (m: number) => fmt(m / 1000, m < 100_000 ? 1 : 0);

export function ShoesList() {
  const repo = useMemo(() => createShoesRepo(store), []);
  const [items, setItems] = useState<ShoeOverview | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const [refreshing, setRefreshing] = useState(false);
  /** Pull-to-refresh: przy błędzie zostawia poprzednią listę, bez zrzucania ekranu do stanu błędu. */
  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const overview = await loadShoeOverview(repo);
      if (overview !== null) {
        setItems(overview);
        setFailed(false);
      }
    } finally {
      setRefreshing(false);
    }
  }, [repo]);
  const [adding, setAdding] = useState(false);
  const [brand, setBrand] = useState("");
  const [model, setModel] = useState("");
  const [role, setRole] = useState<ShoeRole>("daily");
  const [initial, setInitial] = useState("0");
  const [tried, setTried] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void loadShoeOverview(repo).then((overview) => {
      if (cancelled) return;
      setItems(overview);
      setFailed(overview === null);
    });
    return () => {
      cancelled = true;
    };
  }, [repo, version]);

  if (failed) {
    return (
      <Screen>
        <ErrorText variant="body">{t("common.loadError")}</ErrorText>
        <AppText tone="muted">{t("common.loadErrorHint")}</AppText>
        <Button
          label={t("common.retry")}
          onPress={() => {
            setFailed(false);
            reload();
          }}
        />
      </Screen>
    );
  }

  if (!items) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  const initialKm = readNumber(initial, 0, 5000);

  async function add() {
    if (saving) return;
    setTried(true);
    if (!brand.trim() || !model.trim() || initialKm === null || Number.isNaN(initialKm)) return;
    setSaving(true);
    setSaveFailed(false);
    try {
      await repo.add({ brand, model, role, initial_distance_m: Math.round(initialKm * 1000), limit_distance_m: DEFAULT_SHOE_LIMIT_M });
    } catch {
      setSaveFailed(true);
      setSaving(false);
      return;
    }
    setSaving(false);
    setBrand("");
    setModel("");
    setInitial("0");
    setTried(false);
    setAdding(false);
    reload();
  }

  const active = items.list.filter((s) => s.status === "active");

  return (
    <Screen keyboardShouldPersistTaps="handled" refreshControl={<ScreenRefresh refreshing={refreshing} onRefresh={refresh} />}>
      <AppText tone="muted">{t("shoes.lead")}</AppText>
      {active
        .filter((s) => s.summary.wear === "soon" || s.summary.wear === "replace")
        .map((s) => (
          <Note
            key={`warn-${s.id}`}
            tone={s.summary.wear === "replace" ? "bad" : "warn"}
            text={s.summary.wear === "replace" ? t("shoes.warnReplace", { name: shoeName(s) }) : t("shoes.warnSoon", { name: shoeName(s), value: km(s.summary.remainingM) })}
          />
        ))}

      {items.list.length === 0 && !adding ? (
        <Card>
          <EmptyState variant="page" title={t("shoes.emptyTitle")} icon="shoes" text={t("shoes.empty")} action={<Button label={t("shoes.add.open")} onPress={() => setAdding(true)} />} />
        </Card>
      ) : null}

      {items.list.map((s) => (
        <Card key={s.id}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <AppText variant="title">{shoeName(s)}</AppText>
              <AppText variant="caption" tone="muted">
                {t(`shoes.roles.${s.role}`)}
              </AppText>
            </View>
            <AppText variant="caption" tone={s.summary.wear === "replace" ? "bad" : s.summary.wear === "soon" ? "warn" : s.summary.wear === "ok" ? "ok" : "muted"}>
              {t(`shoes.wear.${s.summary.wear}`)}
            </AppText>
          </View>
          <AppText variant="number">{t("shoes.progress", { distance: km(s.summary.distanceM), limit: fmt(s.limit_distance_m / 1000, 0) })}</AppText>
          <Bar value={s.summary.progress} tone={s.summary.wear === "replace" ? "bad" : s.summary.wear === "soon" ? "warn" : "ok"} />
          {s.summary.activityDistanceM > 0 ? (
            <AppText variant="caption" tone="muted">
              {t("shoes.fromJournal", { value: km(s.summary.activityDistanceM) })}
            </AppText>
          ) : null}
          {s.summary.climbPerKm !== null ? (
            <AppText variant="caption" tone="muted">
              {t("shoes.climbPerKm", { value: fmt(s.summary.climbPerKm, 0) })}
            </AppText>
          ) : null}
        </Card>
      ))}

      {adding ? (
        <Card>
          <AppText variant="title">{t("shoes.add.title")}</AppText>
          <Field label={t("shoes.add.brand")} marker="required" value={brand} onChangeText={setBrand} error={tried && !brand.trim() ? t("shoes.errors.required") : undefined} />
          <Field label={t("shoes.add.model")} marker="required" value={model} onChangeText={setModel} error={tried && !model.trim() ? t("shoes.errors.required") : undefined} />
          <Chips label={t("shoes.add.role")} options={SHOE_ROLES.map((r) => ({ value: r, label: t(`shoes.roles.${r}`) }))} value={role} onChange={setRole} />
          <Field
            label={t("shoes.add.initialKm")}
            keyboardType="decimal-pad"
            numeric
            value={initial}
            onChangeText={setInitial}
            hint={t("shoes.add.initialHint")}
            error={tried && (initialKm === null || Number.isNaN(initialKm)) ? t("shoes.errors.number") : undefined}
          />
          {saveFailed ? <ErrorText variant="body">{t("common.saveError")}</ErrorText> : null}
          <Button label={t("shoes.add.submit")} onPress={() => void add()} disabled={saving} />
          <Button label={t("shoes.cancel")} variant="secondary" onPress={() =>
              cancelWithGuard({ brand: "", model: "", initial: "0" }, { brand, model, initial }, t("shoes.add.discardConfirm"), () => {
                setAdding(false);
                setBrand("");
                setModel("");
                setInitial("0");
                setTried(false);
              })
            }
          />
        </Card>
      ) : items.list.length > 0 ? (
        <Button label={t("shoes.add.open")} onPress={() => setAdding(true)} />
      ) : null}

      <AppText variant="caption" tone="muted">
        {items.fromJournal ? t("shoes.journalMode") : t("shoes.manualMode")}
      </AppText>
    </Screen>
  );
}
