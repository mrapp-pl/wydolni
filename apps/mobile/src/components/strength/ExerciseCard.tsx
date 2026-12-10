import { useState } from "react";
import { Pressable, View } from "react-native";
import { comparePlanVsDone, lastTime, type ExerciseHistoryEntry, type StrengthExerciseLog, type StrengthPrescription } from "@wydolni/core/strength";
import { asPlannedLog, LOAD_STEP_KG, numberedSets, stepValue, type NumberedSet } from "@wydolni/core/strength-athlete";
import { formatKg, formatPrescription } from "@wydolni/core/strength-notation";
import type { SetLogInput } from "@wydolni/data/strength";
import { layout, radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { AppText } from "@/components/ui/AppText";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { TextLink } from "@/components/ui/TextLink";
import { openExternal } from "@/lib/openExternal";
import { useAppTheme } from "@/theme";

export type CardActions = {
  logSet: (prescriptionId: string, input: SetLogInput, set: NumberedSet) => void;
  unlogSet: (prescriptionId: string, setNo: number, side: "left" | "right" | null) => void;
  setStatus: (prescriptionId: string, status: "skipped" | "done", reason?: string) => void;
  setNote: (prescriptionId: string, note: string) => void;
};

const SKIP_REASONS = ["skipNoTime", "skipNoEquipment", "skipPain", "skipOther"] as const;

function Stepper({ label, value, step, onChange, format }: { label: string; value: number; step: number; onChange: (next: number) => void; format: (v: number) => string }) {
  const { c } = useAppTheme();
  const key = { minHeight: 52, minWidth: 52, alignItems: "center" as const, justifyContent: "center" as const, borderRadius: radius.pill, backgroundColor: c.lane };
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.md }}>
      <AppText style={{ flex: 1 }}>{label}</AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label} −`} onPress={() => onChange(stepValue(value, -step, 0))} style={[key, { minHeight: layout.touch }]}>
        <AppText variant="title">−</AppText>
      </Pressable>
      <AppText variant="numberLarge" style={{ minWidth: 72, textAlign: "center" }}>
        {format(value)}
      </AppText>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label} +`} onPress={() => onChange(stepValue(value, step, 0))} style={[key, { minHeight: layout.touch }]}>
        <AppText variant="title">+</AppText>
      </Pressable>
    </View>
  );
}

function sideText(side: "left" | "right" | null): string {
  return side === "left" ? t("strengthAthlete.sideLeft") : side === "right" ? t("strengthAthlete.sideRight") : "";
}

function SetRow({ rx, set, log, actions }: { rx: StrengthPrescription; set: NumberedSet; log: StrengthExerciseLog | null; actions: CardActions }) {
  const { c } = useAppTheme();
  const [editing, setEditing] = useState(false);
  const done = log?.sets.find((s) => s.done && s.setNo === set.setNo && s.side === set.side) ?? null;
  const [load, setLoad] = useState<number>(set.loadKg ?? 0);
  const [reps, setReps] = useState<number>(set.reps ?? set.distanceM ?? 0);
  const [rir, setRir] = useState<number>(set.rir ?? 2);
  const name = set.side ? t("strengthAthlete.setLabelSide", { no: set.setNo, side: sideText(set.side) }) : t("strengthAthlete.setLabel", { no: set.setNo });
  const isDistance = set.distanceM !== null;

  const summary = (v: { loadKg: number | null; repsDone: number | null; distanceM: number | null; rir: number | null }) =>
    [
      v.loadKg !== null ? t("strengthAthlete.loadSummary", { load: formatKg(v.loadKg).replace(/ ?kg$/, "") }) : "",
      v.repsDone !== null ? t("strengthAthlete.repsSummary", { reps: v.repsDone }) : "",
      v.distanceM !== null ? t("strengthAthlete.distanceSummary", { distance: v.distanceM }) : "",
      v.rir !== null ? t("strengthAthlete.rirSummary", { rir: v.rir }) : "",
    ]
      .filter((x) => x !== "")
      .join(" · ");

  if (done && !editing) {
    return (
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 56 }}>
        <AppText tone="ok" accessibilityLabel={t("strengthAthlete.statusAsPlanned")}>
          ✓
        </AppText>
        <View style={{ flex: 1 }}>
          <AppText variant="label">{name}</AppText>
          <AppText variant="caption" tone="muted">
            {summary(done)}
          </AppText>
        </View>
        <Button variant="ghost" label={t("strengthAthlete.change")} accessibilityLabel={t("strengthAthlete.changeA11y", { set: name })} onPress={() => setEditing(true)} />
        <Button variant="ghost" label={t("strengthAthlete.undo")} accessibilityLabel={t("strengthAthlete.undoA11y", { set: name })} onPress={() => actions.unlogSet(rx.id, set.setNo, set.side)} />
      </View>
    );
  }

  if (editing || done) {
    return (
      <View style={{ gap: space.md, padding: space.md, borderRadius: radius.card, backgroundColor: c.lane }}>
        <AppText variant="label">{name}</AppText>
        {isDistance ? (
          <Stepper label={t("strengthAthlete.distance")} value={reps} step={5} onChange={setReps} format={(v) => String(v)} />
        ) : (
          <Stepper label={t("strengthAthlete.reps")} value={reps} step={1} onChange={setReps} format={(v) => String(v)} />
        )}
        <Stepper label={t("strengthAthlete.load")} value={load} step={LOAD_STEP_KG} onChange={setLoad} format={(v) => String(v).replace(".", ",")} />
        <Stepper label={t("strengthAthlete.rir")} value={rir} step={1} onChange={setRir} format={(v) => String(v)} />
        <View style={{ flexDirection: "row", gap: space.sm, flexWrap: "wrap" }}>
          <Button
            label={t("strengthAthlete.save")}
            onPress={() => {
              setEditing(false);
              actions.logSet(rx.id, { set_no: set.setNo, side: set.side, reps_done: isDistance ? null : reps, distance_m: isDistance ? reps : null, load_kg: load, rir, done: true }, set);
            }}
          />
          <Button variant="ghost" label={t("strengthAthlete.cancel")} onPress={() => setEditing(false)} />
        </View>
      </View>
    );
  }

  const planned = summary({ loadKg: set.loadKg, repsDone: set.reps, distanceM: set.distanceM, rir: set.rir });
  return (
    <View style={{ gap: space.xs }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.md }}>
        <View style={{ flex: 1 }}>
          <AppText variant="label">{name}</AppText>
          {planned !== "" ? (
            <AppText variant="caption" tone="muted">
              {planned}
            </AppText>
          ) : null}
        </View>
        <Button variant="ghost" label={t("strengthAthlete.change")} accessibilityLabel={t("strengthAthlete.changeA11y", { set: name })} onPress={() => setEditing(true)} />
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("strengthAthlete.doneAsPlannedA11y", { set: name })}
        onPress={() => actions.logSet(rx.id, asPlannedLog(set), set)}
        style={({ pressed }) => ({ minHeight: 56, minWidth: layout.touch, alignItems: "center", justifyContent: "center", borderRadius: radius.pill, backgroundColor: pressed ? c.accentSoft : c.accent })}
      >
        <AppText variant="label" tone="onAccent">
          {`✓ ${t("strengthAthlete.doneAsPlanned")}`}
        </AppText>
      </Pressable>
    </View>
  );
}

export function ExerciseCard({ rx, log, history, actions }: { rx: StrengthPrescription; log: StrengthExerciseLog | null; history: ExerciseHistoryEntry[]; actions: CardActions }) {
  const [skipping, setSkipping] = useState(false);
  const [noteDraft, setNoteDraft] = useState<string | null>(null);
  const cmp = comparePlanVsDone(rx, log);
  const sets = numberedSets(rx);
  const last = lastTime(rx, history, log?.loggedAt);
  const skipped = log?.status === "skipped";
  const badge =
    cmp.status === "skipped" ? { tone: "warn" as const, text: t("strengthAthlete.statusSkipped") }
    : cmp.status === "substituted" ? { tone: "warn" as const, text: t("strengthAthlete.statusSubstituted") }
    : cmp.status === "changed" ? { tone: "warn" as const, text: t("strengthAthlete.statusChanged") }
    : cmp.status === "as_planned" ? { tone: "ok" as const, text: t("strengthAthlete.statusAsPlanned") }
    : null;

  return (
    <Card>
      <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space.sm }}>
        <AppText variant="title" style={{ flex: 1 }}>
          {rx.exercise}
        </AppText>
        {badge ? <Badge tone={badge.tone}>{badge.text}</Badge> : null}
      </View>
      <AppText variant="number">{formatPrescription(rx)}</AppText>
      {rx.loadText.trim() !== "" && rx.loadText.trim() !== "-" ? <AppText tone="muted">{rx.loadText.trim()}</AppText> : null}
      {rx.optional ? (
        <AppText variant="caption" tone="muted">
          {t("strengthAthlete.optional")}
        </AppText>
      ) : null}
      {rx.coachComment.trim() !== "" ? (
        <AppText>
          <AppText variant="label">{`${t("strengthAthlete.coachComment")}: `}</AppText>
          {rx.coachComment}
        </AppText>
      ) : null}
      {rx.videoUrl.trim() !== "" ? <TextLink label={t("strengthAthlete.video")} onPress={() => void openExternal(rx.videoUrl.trim())} /> : null}
      {last ? (
        <AppText variant="caption" tone="muted">
          {last.loadKg !== null && last.reps !== null
            ? t("strengthAthlete.lastTime", { load: formatKg(last.loadKg), reps: last.reps })
            : t("strengthAthlete.lastTimeLoad", { load: formatKg(last.loadKg ?? 0) })}
        </AppText>
      ) : null}
      {log?.coachReply.trim() ? (
        <AppText>
          <AppText variant="label">{`${t("strengthAthlete.coachReply")}: `}</AppText>
          {log.coachReply}
        </AppText>
      ) : null}

      {skipped ? (
        <View style={{ gap: space.sm }}>
          {log?.athleteNote ? <AppText tone="muted">{log.athleteNote}</AppText> : null}
          <Button variant="secondary" label={t("strengthAthlete.unskip")} onPress={() => actions.setStatus(rx.id, "done")} />
        </View>
      ) : (
        <View style={{ gap: space.md }}>
          {sets.map((s) => (
            <SetRow key={`${s.setNo}-${s.side ?? "x"}`} rx={rx} set={s} log={log} actions={actions} />
          ))}
        </View>
      )}

      {noteDraft !== null ? (
        <View style={{ gap: space.sm }}>
          <Field label={t("strengthAthlete.note")} placeholder={t("strengthAthlete.notePlaceholder")} value={noteDraft} onChangeText={setNoteDraft} multiline />
          <View style={{ flexDirection: "row", gap: space.sm }}>
            <Button
              label={t("strengthAthlete.noteSave")}
              onPress={() => {
                actions.setNote(rx.id, noteDraft.trim());
                setNoteDraft(null);
              }}
            />
            <Button variant="ghost" label={t("strengthAthlete.cancel")} onPress={() => setNoteDraft(null)} />
          </View>
        </View>
      ) : (
        <View style={{ flexDirection: "row", gap: space.sm, flexWrap: "wrap" }}>
          <Button variant="secondary" label={t("strengthAthlete.note")} onPress={() => setNoteDraft(log?.athleteNote ?? "")} />
          {!skipped ? <Button variant="ghost" label={t("strengthAthlete.skip")} onPress={() => setSkipping((v) => !v)} /> : null}
        </View>
      )}
      {log?.athleteNote && noteDraft === null && !skipped ? <AppText tone="muted">{log.athleteNote}</AppText> : null}

      {skipping && !skipped ? (
        <View style={{ gap: space.sm }}>
          <AppText variant="caption" tone="muted">
            {t("strengthAthlete.skipWhy")}
          </AppText>
          <View style={{ flexDirection: "row", gap: space.sm, flexWrap: "wrap" }}>
            {SKIP_REASONS.map((key) => (
              <Button
                key={key}
                variant="secondary"
                label={t(`strengthAthlete.${key}`)}
                onPress={() => {
                  setSkipping(false);
                  actions.setStatus(rx.id, "skipped", t(`strengthAthlete.${key}`));
                }}
              />
            ))}
          </View>
        </View>
      ) : null}
    </Card>
  );
}
