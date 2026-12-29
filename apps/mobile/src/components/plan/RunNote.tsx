import { useState } from "react";
import { RUN_NOTE_MAX_LENGTH, runNoteChange } from "@wydolni/core/run-note";
import { attempt } from "@wydolni/data/attempt";
import type { PlanDayRow } from "@wydolni/data/plan";
import { layout, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { View } from "react-native";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { ErrorText } from "@/components/ui/ErrorText";
import { Field } from "@/components/ui/Field";
import { Row } from "@/components/ui/Row";
import { useHasCoach } from "@/lib/coaching";
import { repos } from "./data";

/**
 * "Jak poszło?" under a finished session (#2442), as on the web: a saved note is shown first and opens for editing,
 * and the write is guarded by the row's version.
 */
export function RunNote({ row, onChanged }: { row: PlanDayRow; onChanged: () => void }) {
  const coached = useHasCoach();
  const stored = row.athlete_note?.trim() || null;
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  if (stored !== null && !editing) {
    return (
      <View style={{ gap: space.xs }}>
        <AppText variant="caption" tone="muted">{t("plan.runNote.saved")}</AppText>
        <AppText>{stored}</AppText>
        <Button
          label={t("plan.runNote.edit")}
          variant="ghost"
          onPress={() => {
            setDraft(stored);
            setFailed(false);
            setEditing(true);
          }}
        />
      </View>
    );
  }

  const change = runNoteChange(draft, stored);
  const save = async () => {
    if (change === undefined || busy) return;
    setBusy(true);
    const result = await attempt(() => repos.plan.update(row.id, { athlete_note: change }, row));
    setBusy(false);
    setFailed(!result.ok);
    setEditing(!result.ok); // a failed save keeps the typed text on screen
    onChanged();
  };
  return (
    <View style={{ gap: space.xs }}>
      <Field
        label={t("plan.runNote.label")}
        hint={coached ? t("plan.runNote.coachHint") : undefined}
        value={draft}
        onChangeText={setDraft}
        multiline
        style={{ minHeight: layout.touch * 2, paddingVertical: space.sm, textAlignVertical: "top" }}
        maxLength={RUN_NOTE_MAX_LENGTH}
      />
      {failed ? <ErrorText>{t("common.saveError")}</ErrorText> : null}
      {failed && stored !== null ? <AppText variant="caption" tone="muted">{`${t("plan.runNote.storedNow")} ${stored}`}</AppText> : null}
      <Row>
        <Button label={t("plan.runNote.save")} variant="secondary" disabled={busy || change === undefined} onPress={() => void save()} />
        {editing ? <Button label={t("plan.runNote.cancel")} variant="ghost" onPress={() => setEditing(false)} /> : null}
      </Row>
    </View>
  );
}
