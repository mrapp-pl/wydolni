import { useEffect, useState } from "react";
import { View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { addDays } from "@wydolni/core/calendar";
import type { AdaptDay } from "@wydolni/core/plan-adapt";
import { proposeStrengthMove, STRENGTH_MOVE_WINDOW_DAYS, type StrengthMoveProposal } from "@wydolni/core/strength-adapt";
import { space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { toAdaptDay } from "@/components/plan/adapt";
import { repos, useLocalData } from "@/components/plan/data";
import { dayLabel } from "@/components/plan/format";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Row } from "@/components/ui/Row";
import { useModules } from "@/lib/modules";
import { strengthRepo } from "./data";

// Missed sessions the user chose not to move — kept on this phone only (same key as in the browser).
const DISMISSED_KEY = "wydolni:strengthMissedDismissed"; // `wydolni:` prefix: wiped by "Usuń wszystkie dane"
const MAX_DISMISSED = 50;
const dismissKey = (p: StrengthMoveProposal) => `${p.sessionId}:${p.fromDate}`;

async function readDismissed(): Promise<string[]> {
  try {
    const parsed: unknown = JSON.parse((await AsyncStorage.getItem(DISMISSED_KEY)) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((k): k is string => typeof k === "string") : [];
  } catch {
    return [];
  }
}

async function runWindow(today: string): Promise<AdaptDay[]> {
  try {
    return (await repos.plan.listRange(today, addDays(today, STRENGTH_MOVE_WINDOW_DAYS))).map(toAdaptDay);
  } catch {
    return [];
  }
}

async function load(today: string) {
  const program = (await strengthRepo.listPrograms())[0];
  if (!program) return null;
  const [loaded, runPlan] = await Promise.all([strengthRepo.load(program.id), runWindow(today)]);
  const sessions = loaded?.sessions ?? [];
  const proposal = proposeStrengthMove(sessions, runPlan, today);
  if (!proposal) return null;
  const s = sessions.find((x) => x.session.id === proposal.sessionId)?.session;
  return { proposal, name: s ? t("strength.athlete.sessionLabel", { week: s.week, label: s.label }) : "" };
}

const dayWord = (date: string, today: string) =>
  date === today ? t("strength.missed.today") : date === addDays(today, 1) ? t("strength.missed.tomorrow") : dayLabel(date);

type Outcome = { kind: "moved"; move: StrengthMoveProposal; name: string } | { kind: "error" };

/**
 * Phone Today (#2112): a dated strength session that passed with nothing recorded gets one proposed day (rule in
 * @wydolni/core). One tap moves it (`planned_on`), "Cofnij" puts it back, "Nie teraz" hides it on this phone.
 */
export function MissedStrengthCard() {
  const { modules, ready } = useModules();
  const on = ready && modules.includes("strength");
  const { data, today, reload } = useLocalData(load, on ? "on" : "off");
  const [dismissed, setDismissed] = useState<readonly string[] | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let alive = true;
    void readDismissed().then((d) => { if (alive) setDismissed(d); });
    return () => { alive = false; };
  }, []);

  async function setDay(id: string, day: string): Promise<boolean> {
    setBusy(true);
    try {
      await strengthRepo.updateSession(id, { planned_on: day });
      return true;
    } catch {
      return false;
    } finally {
      setBusy(false);
    }
  }

  if (!on || today === null || dismissed === null) return null;

  if (outcome?.kind === "moved") {
    return (
      <Card>
        <View style={{ gap: space.sm }}>
          <AppText tone="ok" accessibilityLiveRegion="polite">{t("strength.missed.moved", { session: outcome.name, to: dayWord(outcome.move.toDate, today) })}</AppText>
          <Row>
            <Button
              label={t("strength.missed.undo")}
              variant="secondary"
              disabled={busy}
              onPress={() => {
                void setDay(outcome.move.sessionId, outcome.move.fromDate).then((ok) => {
                  setOutcome(ok ? null : { kind: "error" });
                  reload();
                });
              }}
            />
          </Row>
        </View>
      </Card>
    );
  }

  if (!data || dismissed.includes(dismissKey(data.proposal))) return null;
  const { proposal, name } = data;
  const to = dayWord(proposal.toDate, today);
  return (
    <Card>
      <View style={{ gap: space.sm }}>
        <AppText variant="title">{t("strength.missed.title")}</AppText>
        <AppText>{t("strength.missed.lead", { session: name, from: dayLabel(proposal.fromDate), to })}</AppText>
        <AppText tone="muted">{t("strength.missed.why")}</AppText>
        {outcome?.kind === "error" ? <AppText tone="bad" accessibilityRole="alert">{t("strength.missed.error")}</AppText> : null}
        <Row>
          <Button
            label={t("strength.missed.move", { to })}
            disabled={busy}
            onPress={() => {
              void setDay(proposal.sessionId, proposal.toDate).then((ok) => {
                setOutcome(ok ? { kind: "moved", move: proposal, name } : { kind: "error" });
                if (ok) reload();
              });
            }}
          />
          <Button
            label={t("strength.missed.dismiss")}
            variant="secondary"
            disabled={busy}
            onPress={() => {
              const next = [...dismissed.filter((k) => k !== dismissKey(proposal)), dismissKey(proposal)].slice(-MAX_DISMISSED);
              setDismissed(next);
              void AsyncStorage.setItem(DISMISSED_KEY, JSON.stringify(next)).catch(() => undefined);
            }}
          />
        </Row>
      </View>
    </Card>
  );
}
