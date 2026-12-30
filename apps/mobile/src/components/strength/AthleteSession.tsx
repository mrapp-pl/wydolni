import { createContext, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type RefObject } from "react";
import { router } from "expo-router";
import { useWindowDimensions, Vibration, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatDuration, formatKg, formatLoad, countUnseenReplies, formatPrescription, isReplyUnseen, lastTime, markRepliesSeen, type ExerciseHistoryEntry, type PlannedSet, type SeenReplies, type StrengthExerciseLog, type StrengthPrescription, type StrengthProgram, type StrengthSetLog } from "@wydolni/core";
import { parseDecimalInRange } from "@wydolni/core/calculators";
import { formatClockMinutes } from "@wydolni/core/daylight";
import { parsePastedRows, setsToNumber } from "@wydolni/core/strength-paste";
import { isAsPlanned, pickSession, restAfterSlot, sessionProgress, setSlots, slotLog, statusFromSets, type SetSlot } from "@wydolni/core/strength-session";
import type { LibraryEntry } from "@wydolni/core/strength-library";
import { sessionAsText } from "@wydolni/core/strength-session-text";
import { isCoachProgram, programForAthlete, type LoadedProgram } from "@wydolni/data/strength";
import { borderWidth, radius, space } from "@wydolni/ui-tokens";
import { t } from "@wydolni/ui-tokens/i18n";
import { Chips } from "@/components/nutrition/parts";
import { useLocalData } from "@/components/plan/data";
import { FromCoachLine } from "./FromCoachLine";
import { useAccount } from "@/lib/account";
import { AppText } from "@/components/ui/AppText";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Checkbox";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { LoadErrorState } from "@/components/ui/LoadErrorState";
import { LoadingState } from "@/components/ui/LoadingState";
import { ShareTextButton } from "@/components/plan/ShareTextButton";
import { Notice } from "@/components/ui/Notice";
import { ProgressMeter } from "@/components/ui/ProgressMeter";
import { Screen, type ScreenHandle } from "@/components/ui/Screen";
import { TextLink } from "@/components/ui/TextLink";
import { useToast } from "@/components/ui/Toast";
import { openExternal } from "@/lib/openExternal";
import { readSeenReplies, writeSeenReplies } from "@/lib/strengthReplySeen";
import { useAppTheme } from "@/theme";
import { ExerciseHistory } from "./ExerciseHistory";
import { strengthRepo } from "./data";
import { StrengthTonnageStrip } from "./StrengthTonnageStrip";
import { LibraryPickerSheet, type PickedPlan } from "./LibraryPicker";

const MAX = { reps: 999, distance: 10000, load: 1000, rir: 10 } as const;
const REST_STEP_S = 30;

/** Pause, buzz, pause, buzz (ms) — the end of the rest without looking at the screen. */
const REST_DONE_VIBRATION = [0, 250, 150, 250];
type ViewNode = ComponentRef<typeof View>;
/** Space the rest sheet and the tab bar take at the bottom of the window; the next set must end above it. */
const REST_SHEET_RESERVE = 300;

/** Which set is next (first one not ticked) and a ref to its row, so the screen can scroll it above the rest sheet. */
const NextSetContext = createContext<{ key: string | null; node: RefObject<ViewNode | null> } | null>(null);
const slotKeyOf = (rxId: string, slot: SetSlot) => `${rxId}:${slot.setNo}:${slot.side ?? "both"}`;

interface Loaded {
  programs: StrengthProgram[];
  program: LoadedProgram | null;
  history: ExerciseHistoryEntry[];
  library: LibraryEntry[];
}
type Item = LoadedProgram["sessions"][number]["items"][number];
type Rest = { endsAt: number; total: number };

async function loadAll(programId: string | null): Promise<Loaded> {
  const programs = await strengthRepo.listPrograms();
  const id = programs.find((p) => p.id === programId)?.id ?? programs[0]?.id ?? null;
  const program = id ? await strengthRepo.load(id) : null;
  return { programs, program: program && programForAthlete(program), history: await strengthRepo.history(), library: await strengthRepo.library() };
}

async function currentLog(prescriptionId: string): Promise<StrengthExerciseLog | null> {
  return (await strengthRepo.history()).find((h) => h.log.prescriptionId === prescriptionId)?.log ?? null;
}

/** After a set changes: done when every slot is ticked, partial otherwise (skipped/substituted stay as chosen). */
async function syncStatus(rx: StrengthPrescription): Promise<void> {
  const log = await currentLog(rx.id);
  if (log !== null && (log.status === "skipped" || log.status === "substituted")) return;
  await strengthRepo.setExerciseStatus(rx.id, statusFromSets(rx, log?.sets ?? []) ?? "partial");
}

const isHttpUrl = (url: string) => /^https?:\/\/\S+$/i.test(url.trim());

export function AthleteSessionScreen({ day = null, opened = null }: { day?: string | null; opened?: string | null }) {
  const [programId, setProgramId] = useState<string | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);
  const [rest, setRest] = useState<Rest | null>(null);
  const [picking, setPicking] = useState(false);
  // null until read from the device; the marker is not shown or cleared before that.
  const [seen, setSeen] = useState<SeenReplies | null>(null);
  // What was seen when the screen opened: replies new then keep their marker until the screen is left.
  const [seenAtOpen, setSeenAtOpen] = useState<SeenReplies | null>(null);
  useEffect(() => { void readSeenReplies().then((s) => { setSeenAtOpen(s); setSeen(s); }); }, []);
  const toast = useToast();
  const { data, today, failed, reload, updatedAt } = useLocalData(() => loadAll(programId), programId ?? "");
  const signedIn = useAccount().status === "signedIn";
  const { height: windowHeight } = useWindowDimensions();
  const scrollRef = useRef<ScreenHandle>(null);
  // "Gotowe plany" sends the new plan here, so it is the one shown and not an older one.
  const [openedSeen, setOpenedSeen] = useState<string | null>(null);
  if (opened !== openedSeen) {
    setOpenedSeen(opened);
    if (opened !== null) { setProgramId(opened); setSessionId(null); }
  }
  const scrollY = useRef(0);
  const nextNode = useRef<ViewNode | null>(null);
  const restEnd = rest?.endsAt ?? null;
  // Right after a tick the next set's button can sit under the rest sheet: scroll it above (one tap per set).
  useEffect(() => {
    if (restEnd === null) return;
    const id = setTimeout(() => {
      nextNode.current?.measureInWindow((_x, y, _w, h) => {
        if (y + h > windowHeight - REST_SHEET_RESERVE) scrollRef.current?.scrollTo({ y: Math.max(0, scrollY.current + y - space.xl * 2), animated: true });
      });
    }, 300);
    return () => clearTimeout(id);
  }, [restEnd, windowHeight]);

  if (failed) return <Screen><LoadErrorState onRetry={reload} /></Screen>;
  if (data === null || today === null) return <Screen><LoadingState label={t("strength.athlete.loading")} /></Screen>;
  if (data.program === null) {
    return <Screen><PastePlan onCreated={(id, pick) => { setProgramId(id); setPicking(pick); reload(); }} /></Screen>;
  }

  const { program, sessions } = data.program;
  const chosen = sessions.find((s) => s.session.id === sessionId) ?? (day ? sessions.find((s) => s.session.plannedOn === day) : undefined) ?? pickSession(sessions, today);
  async function addPicked(sessionId: string, label: string, plan: PickedPlan) {
    for (const o of plan.picked) {
      await strengthRepo.addPrescription(sessionId, { exercise: o.name, catalog_key: o.catalogKey, video_url: o.videoUrl, sets: plan.sets, reps_text: plan.repsText });
    }
    setPicking(false);
    toast.show({ message: t("strength.picker.addedPhone", { label, count: plan.picked.length }) });
    reload();
  }
  const startRest = (seconds: number | null) => setRest(seconds === null || seconds <= 0 ? null : { endsAt: Date.now() + seconds * 1000, total: seconds });

  return (
    <View style={{ flex: 1 }}>
      <Screen
        scrollRef={scrollRef}
        onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => { scrollY.current = e.nativeEvent.contentOffset.y; }}
        scrollEventThrottle={100}
      >
        <AppText tone="muted">{t("strength.athlete.lead")}</AppText>
        {data.programs.length > 1 ? (
          <Chips
            label={t("strength.athlete.programs")}
            options={data.programs.map((p) => ({ value: p.id, label: p.title }))}
            value={program.id}
            onChange={(id) => { setProgramId(id); setSessionId(null); }}
          />
        ) : (
          <AppText variant="title">{program.title}</AppText>
        )}
        {isCoachProgram(program) && program.authorId ? <FromCoachLine coachId={program.authorId} /> : null}
        {sessions.length > 1 ? (
          <Chips
            label={t("strength.athlete.sessions")}
            options={sessions.map(({ session, items }) => {
              const fresh = seen === null || session.id === chosen?.session.id ? 0 : countUnseenReplies(items.map((i) => i.log), seen);
              return {
                value: session.id,
                label: `${t("strength.athlete.sessionLabel", { week: session.week, label: session.label })}${session.plannedOn === today ? ` · ${t("strength.athlete.today")}` : ""}${fresh > 0 ? ` · ${t("strength.athlete.newReplies", { count: fresh })}` : ""}`,
              };
            })}
            value={chosen?.session.id ?? null}
            onChange={setSessionId}
          />
        ) : null}
        {chosen ? (
          <SessionView key={chosen.session.id} coached={isCoachProgram(program)} items={chosen.items} history={data.history} reload={reload} startRest={startRest} nextNode={nextNode} seen={seen} seenAtOpen={seenAtOpen} onSeen={setSeen} />
        ) : (
          <EmptyState icon="plan" text={t("strength.athlete.emptySession")} />
        )}
        {chosen && chosen.items.length > 0 ? (
          <ShareTextButton
            label={t("strength.athlete.share")}
            text={sessionAsText(
              t("strength.athlete.textHeading", { program: program.title, week: chosen.session.week, label: chosen.session.label }),
              chosen.items.map((i) => i.prescription),
            )}
          />
        ) : null}
        {chosen ? <Button variant="secondary" label={t("strength.picker.open")} onPress={() => setPicking(true)} /> : null}
        {chosen ? <AccessoryChecklist block={data.program.accessory.find((a) => a.session.week === chosen.session.week) ?? null} week={chosen.session.week} reload={reload} /> : null}
        <StrengthTonnageStrip version={updatedAt} />
        <TextLink label={t("strength.ready.open")} onPress={() => router.push("/silownia-plany")} underline />
        {signedIn ? null : <AppText variant="caption" tone="muted">{t("strength.athlete.localNote")}</AppText>}
        <TextLink label={t("strength.mobile.weekEntry")} onPress={() => router.push("/silownia-tydzien")} underline />
        <AppText variant="caption" tone="muted">{t("strength.mobile.webEditor")}</AppText>
        {rest ? <View style={{ height: space.xxl * 3 }} /> : null}
      </Screen>
      {rest ? (
        <RestBar rest={rest} onAdd={() => setRest({ endsAt: rest.endsAt + REST_STEP_S * 1000, total: rest.total + REST_STEP_S })} onSkip={() => setRest(null)} />
      ) : null}
      {chosen ? (
        <LibraryPickerSheet
          visible={picking}
          label={chosen.session.label}
          library={data.library}
          onAdd={(plan) => void addPicked(chosen.session.id, chosen.session.label, plan)}
          onClose={() => setPicking(false)}
        />
      ) : null}
    </View>
  );
}

/** Accessory/mobility list of the week: one tap per row ticks every set as planned, a second tap undoes it. */
function AccessoryChecklist({ block, week, reload }: { block: LoadedProgram["accessory"][number] | null; week: number; reload: () => void }) {
  if (block === null || block.items.length === 0) return null;
  const done = block.items.filter((i) => i.log?.status === "done").length;
  async function toggle({ prescription: rx, log }: Item) {
    const slots = setSlots(rx);
    if (log?.status === "done") {
      for (const slot of slots) await strengthRepo.unlogSet(rx.id, slot.setNo, slot.side);
      await strengthRepo.setExerciseStatus(rx.id, "partial");
    } else {
      for (const slot of slots) await strengthRepo.logSet(rx.id, { set_no: slot.setNo, side: slot.side, done: true });
      await strengthRepo.setExerciseStatus(rx.id, "done");
    }
    reload();
  }
  return (
    <Card>
      <AppText variant="title">{t("strength.athlete.accessoryTitle", { week })}</AppText>
      <AppText variant="caption" tone="muted">{t("strength.athlete.accessoryProgress", { done, total: block.items.length })}</AppText>
      {block.items.map((item) => {
        const { prescription: rx } = item;
        const summary = formatPrescription({ repsText: rx.repsText, sets: rx.sets });
        return (
          <Checkbox
            key={rx.id}
            checked={item.log?.status === "done"}
            onChange={() => void toggle(item)}
            label={[rx.exercise, summary, rx.coachComment].filter((x) => x !== "").join(" · ")}
            accessibilityLabel={t("strength.athlete.accessoryTick", { name: rx.exercise })}
          />
        );
      })}
    </Card>
  );
}

function PastePlan({ onCreated }: { onCreated: (id: string, pick: boolean) => void }) {
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [error, setError] = useState<string | undefined>(undefined);
  async function create() {
    const rows = parsePastedRows(text);
    if (rows.length === 0) {
      setError(t("strength.mobile.nothingPasted"));
      return;
    }
    const program = await strengthRepo.createProgram({ title: title.trim() === "" ? t("strength.mobile.defaultTitle") : title.trim(), weeks: 1 });
    const session = await strengthRepo.addSession(program.id, 1, "A");
    for (const r of rows) {
      await strengthRepo.addPrescription(session.id, {
        exercise: r.exercise, reps_text: r.repsText, sets: setsToNumber(r.sets), rir: r.rir, tempo: r.tempo,
        rest_text: r.restText, load_text: r.loadText, coach_comment: r.coachComment, video_url: r.videoUrl,
      });
    }
    onCreated(program.id, false);
  }
  async function fromLibrary() {
    const program = await strengthRepo.createProgram({ title: title.trim() === "" ? t("strength.mobile.defaultTitle") : title.trim(), weeks: 1 });
    await strengthRepo.addSession(program.id, 1, "A");
    onCreated(program.id, true);
  }
  return (
    <>
      <EmptyState icon="plan" variant="page" title={t("strength.athlete.emptyTitle")} text={t("strength.ready.emptyText")} />
      <Button label={t("strength.ready.pick")} onPress={() => router.push("/silownia-plany")} />
      <Card>
        <Field label={t("strength.mobile.programTitle")} placeholder={t("strength.mobile.programPlaceholder")} value={title} onChangeText={setTitle} />
        <Field
          label={t("strength.mobile.pasteLabel")}
          placeholder={t("strength.mobile.pastePlaceholder")}
          value={text}
          onChangeText={(v) => { setText(v); setError(undefined); }}
          multiline
          error={error}
          style={{ minHeight: space.xxl * 4, textAlignVertical: "top" }}
        />
        <Button variant="secondary" label={t("strength.mobile.create")} onPress={() => void create()} />
      </Card>
      <Button variant="secondary" label={t("strength.picker.fromLibraryPlan")} onPress={() => void fromLibrary()} />
    </>
  );
}

function SessionView({ coached, items, history, reload, startRest, nextNode, seen, seenAtOpen, onSeen }: { coached: boolean; items: Item[]; history: ExerciseHistoryEntry[]; reload: () => void; startRest: (s: number | null) => void; nextNode: RefObject<ViewNode | null>; seen: SeenReplies | null; seenAtOpen: SeenReplies | null; onSeen: (seen: SeenReplies) => void }) {
  // Replies that were new when the session opened keep their marker while it is open; then they count as seen.
  const freshIds = useMemo(
    () => (seenAtOpen === null ? null : new Set(items.filter((i) => isReplyUnseen(i.log, seenAtOpen)).map((i) => i.prescription.id))),
    [items, seenAtOpen],
  );
  useEffect(() => {
    if (seen === null) return;
    const next = markRepliesSeen(items.map((i) => i.log), seen);
    if (next === seen) return;
    void writeSeenReplies(next);
    onSeen(next);
  }, [items, seen, onSeen]);
  if (items.length === 0) return <EmptyState icon="plan" text={t("strength.athlete.emptySession")} />;
  const progress = sessionProgress(items);
  const label = t("strength.athlete.progress", { done: progress.finished, total: progress.total });
  let nextKey: string | null = null;
  for (const { prescription: rx, log } of items) {
    if (log !== null && (log.status === "skipped" || log.status === "substituted")) continue;
    const open = setSlots(rx).find((slot) => slotLog(log, slot)?.done !== true);
    if (open) { nextKey = slotKeyOf(rx.id, open); break; }
  }
  return (
    <NextSetContext.Provider value={{ key: nextKey, node: nextNode }}>
      {progress.total === 0 ? (
        <AppText variant="label">{t("strength.athlete.onlyOptional")}</AppText>
      ) : (
      <ProgressMeter domain="move" value={progress.finished} target={progress.total} label={label}>
        <AppText variant="label">{label}</AppText>
      </ProgressMeter>
      )}
      {progress.complete ? <Notice><AppText>{t("strength.athlete.complete")}</AppText></Notice> : null}
      {items.map((item) => (
        <ExerciseCard key={item.prescription.id} coached={coached} item={item} history={history} reload={reload} startRest={startRest} replyIsNew={freshIds?.has(item.prescription.id) ?? false} />
      ))}
    </NextSetContext.Provider>
  );
}

function valuesText(v: { reps: number | null; distanceM: number | null; loadKg: number | null; rir: number | null }): string {
  const parts: string[] = [];
  if (v.reps !== null) parts.push(t("strength.athlete.plannedReps", { reps: v.reps }));
  if (v.distanceM !== null) parts.push(t("strength.athlete.plannedDistance", { m: v.distanceM }));
  if (v.loadKg !== null) parts.push(t("strength.athlete.plannedLoad", { kg: formatKg(v.loadKg) }));
  if (v.rir !== null) parts.push(t("strength.athlete.plannedRir", { rir: v.rir }));
  return parts.join(" · ");
}

function slotName(slot: SetSlot): string {
  if (slot.side === null) return t("strength.athlete.setLabel", { n: slot.setNo });
  return t("strength.athlete.setLabelSide", { n: slot.setNo, side: t(slot.side === "left" ? "strength.athlete.left" : "strength.athlete.right") });
}

function Aside({ title, text }: { title: string; text: string }) {
  const { c } = useAppTheme();
  return (
    <View style={{ backgroundColor: c.zebra, borderRadius: radius.control, padding: space.md, gap: space.xs }}>
      <AppText variant="caption" tone="muted">{title}</AppText>
      <AppText>{text}</AppText>
    </View>
  );
}

function ExerciseCard({ coached, item, history, reload, startRest, replyIsNew }: { coached: boolean; item: Item; history: ExerciseHistoryEntry[]; reload: () => void; startRest: (s: number | null) => void; replyIsNew: boolean }) {
  const { prescription: rx, log } = item;
  const [skipping, setSkipping] = useState(false);
  const [usedKg, setUsedKg] = useState<number | null>(null);
  const slots = setSlots(rx).map((slot) => (usedKg === null ? slot : { ...slot, planned: { ...slot.planned, loadKg: usedKg } }));
  const prev = lastTime(rx, history.filter((h) => h.log.prescriptionId !== rx.id));
  const summary = [formatPrescription({ repsText: rx.repsText, sets: rx.sets, rir: rx.rir, tempo: rx.tempo, restText: rx.restText }), formatLoad(rx.loadText)]
    .filter((x) => x !== "")
    .join(" · ");
  const setAside = log !== null && (log.status === "skipped" || log.status === "substituted");

  async function restore() {
    await strengthRepo.setExerciseStatus(rx.id, statusFromSets(rx, log?.sets ?? []) ?? "partial");
    reload();
  }

  return (
    <Card>
      <View style={{ gap: space.xs }}>
        <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: space.sm }}>
          <AppText variant="title" accessibilityRole="header">{rx.exercise}</AppText>
          {rx.optional ? <Badge>{t("strength.athlete.optional")}</Badge> : null}
        </View>
        {summary !== "" ? <AppText variant="number">{summary}</AppText> : null}
        {prev && prev.loadKg !== null ? (
          <AppText variant="caption" tone="muted">
            {t("strength.athlete.lastTime", {
              value: prev.reps !== null ? t("strength.athlete.lastTimeLoadReps", { kg: formatKg(prev.loadKg), reps: prev.reps }) : formatKg(prev.loadKg),
            })}
          </AppText>
        ) : null}
      </View>
      {rx.coachComment.trim() !== "" ? <Aside title={t(coached ? "strength.athlete.coachComment" : "strength.athlete.planNote")} text={rx.coachComment} /> : null}
      {isHttpUrl(rx.videoUrl) ? <TextLink label={t("strength.athlete.video")} onPress={() => void openExternal(rx.videoUrl.trim())} underline /> : null}
      <ExerciseHistory rx={rx} history={history} usedKg={usedKg} onUse={setUsedKg} />

      {setAside && log ? (
        <View style={{ gap: space.sm }}>
          <AppText>
            {log.status === "substituted" && log.substitute !== "" ? t("strength.athlete.substituted", { name: log.substitute }) : t("strength.athlete.skipped")}
          </AppText>
          <Button variant="secondary" label={t("strength.athlete.restore")} onPress={() => void restore()} />
        </View>
      ) : (
        <>
          {slots.map((slot) => (
            <SlotRow key={`${slot.setNo}-${slot.side ?? "both"}`} rx={rx} slot={slot} logged={slotLog(log, slot)} reload={reload} startRest={startRest} />
          ))}
          {slots.length === 0 ? (
            <SlotRow
              rx={rx}
              slot={{ setNo: (log?.sets ?? []).filter((s) => s.done).length + 1, side: null, planned: { side: null, reps: null, distanceM: null, loadKg: null, rir: null } }}
              logged={null}
              reload={reload}
              startRest={() => undefined}
            />
          ) : null}
          {skipping ? (
            <SkipForm rx={rx} onDone={() => { setSkipping(false); reload(); }} onCancel={() => setSkipping(false)} />
          ) : (
            <TextLink label={t("strength.athlete.skip")} onPress={() => setSkipping(true)} tone="muted" underline />
          )}
        </>
      )}
      <NoteField key={`${rx.id}:${log?.athleteNote ?? ""}`} rx={rx} log={log} />
      {log && log.coachReply.trim() !== "" ? <Aside title={replyIsNew ? `${t("strength.athlete.coachReply")} · ${t("strength.athlete.newReply")}` : t("strength.athlete.coachReply")} text={log.coachReply} /> : null}
    </Card>
  );
}

function SlotRow({ rx, slot, logged, reload, startRest }: { rx: StrengthPrescription; slot: SetSlot; logged: StrengthSetLog | null; reload: () => void; startRest: (s: number | null) => void }) {
  const { c } = useAppTheme();
  const [editing, setEditing] = useState(false);
  const name = slotName(slot);
  const planned = valuesText(slot.planned);
  const done = logged?.done === true;
  const next = useContext(NextSetContext);
  const isNext = next !== null && next.key === slotKeyOf(rx.id, slot);

  async function save(v: { reps: number | null; distance: number | null; load: number | null; rir: number | null }) {
    await strengthRepo.logSet(rx.id, { set_no: slot.setNo, side: slot.side, reps_done: v.reps, distance_m: v.distance, load_kg: v.load, rir: v.rir, done: true });
    await syncStatus(rx);
    setEditing(false);
    reload();
    startRest(restAfterSlot(rx, slot));
  }
  async function undo() {
    await strengthRepo.unlogSet(rx.id, slot.setNo, slot.side);
    await syncStatus(rx);
    reload();
  }

  return (
    <View
      ref={isNext ? next.node : undefined}
      collapsable={false}
      style={{
        gap: space.sm,
        padding: space.md,
        borderRadius: radius.control,
        borderWidth: borderWidth.hairline,
        borderColor: done ? c.ok : c.line,
        backgroundColor: done ? c.okSoft : "transparent",
      }}
    >
      <View style={{ gap: space.xs }}>
        <AppText variant="label">{name}</AppText>
        {done && logged ? (
          <AppText>
            {isAsPlanned(slot.planned, logged)
              ? t("strength.athlete.doneAsPlanned")
              : t("strength.athlete.doneValues", { values: valuesText({ reps: logged.repsDone, distanceM: logged.distanceM, loadKg: logged.loadKg, rir: logged.rir }) })}
          </AppText>
        ) : planned !== "" ? (
          <AppText tone="muted">{planned}</AppText>
        ) : null}
      </View>
      {editing ? (
        <SetEditor planned={slot.planned} initial={done ? logged : null} onSave={(v) => void save(v)} onCancel={() => setEditing(false)} />
      ) : done ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          <Button variant="ghost" label={t("strength.athlete.change")} accessibilityLabel={t("strength.athlete.changeFor", { set: name })} onPress={() => setEditing(true)} />
          <Button variant="secondary" label={t("strength.athlete.undo")} accessibilityLabel={t("strength.athlete.undoFor", { set: name })} onPress={() => void undo()} />
        </View>
      ) : (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
          <Button
            style={{ flexGrow: 1 }}
            label={t("strength.athlete.asPlanned")}
            accessibilityLabel={t("strength.athlete.asPlannedFor", { set: name })}
            onPress={() => void save({ reps: slot.planned.reps, distance: slot.planned.distanceM, load: slot.planned.loadKg, rir: slot.planned.rir })}
          />
          <Button variant="ghost" label={t("strength.athlete.change")} accessibilityLabel={t("strength.athlete.changeFor", { set: name })} onPress={() => setEditing(true)} />
        </View>
      )}
    </View>
  );
}

const numText = (n: number | null | undefined) => (n === null || n === undefined ? "" : String(n).replace(".", ","));

function SetEditor({
  planned,
  initial,
  onSave,
  onCancel,
}: {
  planned: PlannedSet;
  initial: StrengthSetLog | null;
  onSave: (v: { reps: number | null; distance: number | null; load: number | null; rir: number | null }) => void;
  onCancel: () => void;
}) {
  const distanceMode = planned.distanceM !== null;
  const [reps, setReps] = useState(numText(initial ? (distanceMode ? initial.distanceM : initial.repsDone) : distanceMode ? planned.distanceM : planned.reps));
  const [load, setLoad] = useState(numText(initial ? initial.loadKg : planned.loadKg));
  const [rir, setRir] = useState(numText(initial ? initial.rir : planned.rir));
  const [tried, setTried] = useState(false);
  const read = (text: string, max: number) => {
    if (text.trim() === "") return { ok: true, value: null };
    const value = parseDecimalInRange(text, 0, max);
    return { ok: value !== null, value };
  };
  const repsMax = distanceMode ? MAX.distance : MAX.reps;
  const r = read(reps, repsMax);
  const l = read(load, MAX.load);
  const q = read(rir, MAX.rir);
  function submit() {
    setTried(true);
    if (!r.ok || !l.ok || !q.ok) return;
    onSave({ reps: distanceMode ? null : r.value, distance: distanceMode ? r.value : null, load: l.value, rir: q.value });
  }
  return (
    <View style={{ gap: space.sm }}>
      <Field
        numeric
        keyboardType="number-pad"
        label={t(distanceMode ? "strength.athlete.fieldDistance" : "strength.athlete.fieldReps")}
        value={reps}
        onChangeText={setReps}
        error={tried && !r.ok ? t("strength.athlete.invalid", { max: repsMax }) : undefined}
      />
      <Field numeric keyboardType="decimal-pad" label={t("strength.athlete.fieldLoad")} value={load} onChangeText={setLoad} error={tried && !l.ok ? t("strength.athlete.invalid", { max: MAX.load }) : undefined} />
      <Field numeric keyboardType="number-pad" label={t("strength.athlete.fieldRir")} value={rir} onChangeText={setRir} error={tried && !q.ok ? t("strength.athlete.invalid", { max: MAX.rir }) : undefined} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Button label={t("strength.athlete.save")} onPress={submit} />
        <Button variant="ghost" label={t("strength.athlete.cancel")} onPress={onCancel} />
      </View>
    </View>
  );
}

type Reason = "reasonTime" | "reasonEquipment" | "reasonPain" | "reasonOther";
const REASONS: Reason[] = ["reasonTime", "reasonEquipment", "reasonPain", "reasonOther"];

function SkipForm({ rx, onDone, onCancel }: { rx: StrengthPrescription; onDone: () => void; onCancel: () => void }) {
  const [reason, setReason] = useState<Reason | null>(null);
  const [substitute, setSubstitute] = useState("");
  async function submit() {
    const name = substitute.trim();
    await strengthRepo.setExerciseStatus(rx.id, name !== "" ? "substituted" : "skipped", name);
    if (reason !== null) {
      const current = (await currentLog(rx.id))?.athleteNote ?? "";
      const line = t("strength.athlete.skippedReason", { reason: t(`strength.athlete.${reason}`) });
      if (!current.includes(line)) await strengthRepo.setAthleteNote(rx.id, current.trim() === "" ? line : `${line}\n${current}`);
    }
    onDone();
  }
  return (
    <View style={{ gap: space.sm }}>
      <AppText variant="label">{t("strength.athlete.skipTitle")}</AppText>
      <Chips label={t("strength.athlete.skipReasons")} options={REASONS.map((key) => ({ value: key, label: t(`strength.athlete.${key}`) }))} value={reason} onChange={setReason} />
      <Field label={t("strength.athlete.substitute")} placeholder={t("strength.athlete.substitutePlaceholder")} value={substitute} onChangeText={setSubstitute} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        <Button label={t("strength.athlete.skipConfirm")} onPress={() => void submit()} />
        <Button variant="ghost" label={t("strength.athlete.cancel")} onPress={onCancel} />
      </View>
    </View>
  );
}

function NoteField({ rx, log }: { rx: StrengthPrescription; log: StrengthExerciseLog | null }) {
  const stored = log?.athleteNote ?? "";
  const [open, setOpen] = useState(stored !== "");
  const [value, setValue] = useState(stored);
  const [saved, setSaved] = useState(false);
  if (!open) return <TextLink label={t("strength.athlete.addNote")} onPress={() => setOpen(true)} tone="muted" underline />;
  async function save() {
    if (value === stored) return;
    await strengthRepo.setAthleteNote(rx.id, value);
    setSaved(true);
  }
  return (
    <Field
      label={t("strength.athlete.note")}
      placeholder={t("strength.athlete.notePlaceholder")}
      value={value}
      onChangeText={(v) => { setValue(v); setSaved(false); }}
      onBlur={() => void save()}
      multiline
      hint={saved ? t("strength.athlete.noteSaved") : undefined}
      style={{ minHeight: space.xxl * 2, textAlignVertical: "top" }}
    />
  );
}

function clockAt(ms: number): string {
  const d = new Date(ms);
  return formatClockMinutes(d.getHours() * 60 + d.getMinutes());
}

/** Rest timer pinned above the tab bar. Counts from the end time, so it stays right after the screen locks. */
function RestBar({ rest, onAdd, onSkip }: { rest: Rest; onAdd: () => void; onSkip: () => void }) {
  const { c } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = Math.max(0, Math.ceil((rest.endsAt - now) / 1000));
  const finished = left === 0;
  // One buzz when the countdown reaches zero while the screen is on (phone in a hand or on a bench); not when the bar opens already finished.
  const wasRunning = useRef(!finished);
  useEffect(() => {
    if (finished && wasRunning.current) Vibration.vibrate(REST_DONE_VIBRATION);
    wasRunning.current = !finished;
  }, [finished]);
  return (
    <View
      accessibilityLiveRegion={finished ? "polite" : "none"}
      style={{
        position: "absolute",
        left: space.md,
        right: space.md,
        bottom: space.md + insets.bottom,
        gap: space.sm,
        padding: space.md,
        backgroundColor: c.surface,
        borderColor: c.line,
        borderWidth: borderWidth.hairline,
        borderRadius: radius.card,
      }}
    >
      <AppText variant="numberLarge" adjustsFontSizeToFit numberOfLines={1}>
        {finished ? t("strength.athlete.restDone") : t("strength.athlete.restLeft", { time: formatDuration(left) })}
      </AppText>
      {!finished ? <AppText variant="caption" tone="muted">{t("strength.athlete.restUntil", { time: clockAt(rest.endsAt) })}</AppText> : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.sm }}>
        {!finished ? <Button variant="secondary" label={t("strength.athlete.restAdd")} onPress={onAdd} /> : null}
        <Button variant="ghost" label={t(finished ? "strength.athlete.cancel" : "strength.athlete.restSkip")} onPress={onSkip} />
      </View>
    </View>
  );
}
