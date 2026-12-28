import { useState } from "react";
import { View } from "react-native";
import { importableExternalIds, type ImportClassification } from "@wydolni/core/import-classify";
import { classifyPolarSessions, parsePolarSessions, unknownSportCount, type PolarSession } from "@wydolni/core/polar-flow";
import { createActivitiesRepo } from "@wydolni/data/activities";
import { space } from "@wydolni/ui-tokens";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { store } from "@/lib/data";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ErrorText } from "@/components/ui/ErrorText";
import { pickGarminTexts } from "./garminFiles";

const P = "settings.connections.polarImport";
const repo = createActivitiesRepo(store);
/** Per file like the web; a phone never opens the export ZIP (it can be hundreds of MB). */
const LIMITS = { maxFileBytes: 20 * 1024 * 1024, maxTotalBytes: 50 * 1024 * 1024, refuseZip: true };

type State =
  | { kind: "idle" }
  | { kind: "reading" }
  | { kind: "preview"; sessions: PolarSession[]; classification: ImportClassification; skipped: number; notes: string[] }
  | { kind: "saving" }
  | { kind: "saved"; count: number }
  | { kind: "error"; message: string };

const parseJson = (text: string): unknown => {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
};

/** Polar Flow `training-session-*.json` files picked on the phone → preview → save the new ones as journal summaries (#2150). */
export function PolarImportCard({ onSaved }: { onSaved?: () => void } = {}) {
  const [state, setState] = useState<State>({ kind: "idle" });

  async function pick() {
    setState({ kind: "reading" });
    try {
      const files = await pickGarminTexts(LIMITS);
      if (!files) return setState({ kind: "idle" });
      const zips = files.filter((f) => f.skipped === "zip").map((f) => f.name);
      const big = files.filter((f) => f.skipped === "too_big").map((f) => f.name);
      const notes = [
        ...(zips.length > 0 ? [t(`${P}.phoneZip` as MessageKey, { names: zips.join(", ") })] : []),
        ...(big.length > 0 ? [t(`${P}.phoneTooBig` as MessageKey, { names: big.join(", ") })] : []),
      ];
      const read = files.filter((f) => !f.skipped).map((f) => ({ name: f.name, json: f.failed ? null : parseJson(f.text) }));
      const { sessions, skipped } = parsePolarSessions(read);
      if (sessions.length === 0) return setState({ kind: "error", message: [...notes, t(`${P}.noSessions` as MessageKey)].join(" ") });
      const journal = await repo.list();
      setState({ kind: "preview", sessions, classification: classifyPolarSessions(sessions, journal), skipped: skipped.length, notes });
    } catch {
      setState({ kind: "error", message: t(`${P}.unreadable` as MessageKey) });
    }
  }

  async function confirm(sessions: PolarSession[], classification: ImportClassification) {
    setState({ kind: "saving" });
    let count = 0;
    try {
      const wanted = new Set(importableExternalIds(classification));
      for (const s of sessions) {
        if (!wanted.has(s.externalId)) continue;
        await repo.addSummary(s);
        count++;
      }
      setState({ kind: "saved", count });
      onSaved?.();
    } catch {
      // rows already saved have their external_id, so picking the same files again only adds the rest
      setState({ kind: "error", message: count > 0 ? t(`${P}.saveErrorPartial` as MessageKey, { count }) : t(`${P}.saveError` as MessageKey) });
    }
  }

  const unknownSport = state.kind === "preview" ? unknownSportCount(state.sessions, state.classification) : 0;
  const busy = state.kind === "reading" || state.kind === "saving";
  return (
    <Card>
      <AppText variant="title">{t(`${P}.title` as MessageKey)}</AppText>
      <AppText tone="muted">{t(`${P}.leadPhone` as MessageKey)}</AppText>
      <Button variant="secondary" label={t(`${P}.choosePhone` as MessageKey)} onPress={() => void pick()} disabled={busy} />
      <View accessibilityLiveRegion="polite" style={{ gap: space.md }}>
        {busy ? <AppText tone="muted">{t("settings.connections.garminImport.saving" as MessageKey)}</AppText> : null}
        {state.kind === "error" ? <ErrorText>{state.message}</ErrorText> : null}
        {state.kind === "saved" ? <AppText tone="ok" accessibilityLiveRegion="polite">{t(`${P}.saved` as MessageKey, { count: state.count })}</AppText> : null}
        {state.kind === "preview" ? (
          <View style={{ gap: space.sm }}>
            {state.notes.length > 0 ? <ErrorText>{state.notes.join(" ")}</ErrorText> : null}
            <AppText>{state.classification.summary}</AppText>
            {unknownSport > 0 ? <AppText>{t(`${P}.unknownSport` as MessageKey, { count: unknownSport })}</AppText> : null}
            {state.skipped > 0 ? <AppText tone="muted">{t(`${P}.skipped` as MessageKey, { count: state.skipped })}</AppText> : null}
            {state.classification.counts.new > 0 ? (
              <Button label={t(`${P}.confirm` as MessageKey, { count: state.classification.counts.new })} onPress={() => void confirm(state.sessions, state.classification)} />
            ) : null}
            <Button variant="ghost" label={t(`${P}.cancel` as MessageKey)} onPress={() => setState({ kind: "idle" })} />
          </View>
        ) : null}
      </View>
    </Card>
  );
}
