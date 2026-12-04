"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { cuesAfter } from "@wydolni/core/cue-schedule";
import {
  INTERVAL_TEMPLATES,
  intervalTemplateById,
  intervalTimeline,
  intervalWorkoutFromParams,
  intervalWorkoutToParams,
  phaseAt,
  type IntervalPhase,
  type IntervalWorkout,
} from "@wydolni/core/interval-timeline";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { ensureAudio } from "@/lib/beep";
import { scheduleBeeps } from "@/lib/schedule-beeps";
import { useWakeLock } from "@/lib/wake-lock";
import { SelectField } from "./fields";

const CUSTOM = "custom";
/** Wysokość sygnału: szybki odcinek wyżej, odpoczynek niżej. */
const FREQ: Record<IntervalPhase, number> = { warmup: 440, work: 880, jog: 523, rest: 440, cooldown: 440 };

/** Stoper interwałów: czas ze znacznika czasu (nie z tyknięć), trening z szablonu albo z adresu (?u=&d=&b=). */
export function IntervalTimer() {
  const params = useSearchParams();
  const fromUrl = useMemo(
    () => intervalWorkoutFromParams({ u: params.get("u"), d: params.get("d"), b: params.get("b") }),
    [params],
  );
  const [choice, setChoice] = useState<string>(() => (fromUrl ? CUSTOM : intervalTemplateById(params.get("s")).id));
  const workout: IntervalWorkout =
    choice === CUSTOM && fromUrl ? fromUrl : intervalTemplateById(choice === CUSTOM ? null : choice).workout;
  const timeline = useMemo(() => intervalTimeline(workout), [workout]);

  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [sound, setSound] = useState(true);
  const [announce, setAnnounce] = useState("");
  const startedAt = useRef(0);
  const base = useRef(0);
  const lastKey = useRef("");
  const ctxRef = useRef<AudioContext | null>(null);
  const wakeNote = useWakeLock(running);

  const pos = phaseAt(timeline, elapsed);
  const key = `${pos.phase ?? "done"}-${pos.rep}`;

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      const e = base.current + (Date.now() - startedAt.current) / 1000;
      setElapsed(e);
      if (e >= timeline.totalS) setRunning(false);
    }, 250);
    return () => window.clearInterval(id);
  }, [running, timeline.totalS]);

  // Sygnały dźwiękowe układamy z góry na zegarze Web Audio (nie dławi go ukryta karta ani zablokowany telefon).
  useEffect(() => {
    if (!running || !sound) return;
    const now = base.current + (Date.now() - startedAt.current) / 1000;
    return scheduleBeeps(ctxRef.current, cuesAfter(timeline, now), (c) => ({
      freq: c.phase ? FREQ[c.phase] : 660,
      ms: c.done ? 600 : 250,
    }));
  }, [running, sound, timeline]);

  useEffect(() => {
    if (!running && !pos.done) {
      lastKey.current = key;
      return;
    }
    if (lastKey.current === key) return;
    lastKey.current = key;
    setAnnounce(pos.done ? t("calc.intervalTimer.done") : t(`calc.intervalTimer.announce.${pos.phase as IntervalPhase}`));
    try {
      navigator.vibrate?.(pos.done ? [200, 100, 200, 100, 200] : 200);
    } catch {
      /* brak wibracji */
    }
  }, [key, running, pos.done, pos.phase]);

  const start = () => {
    if (elapsed >= timeline.totalS) {
      base.current = 0;
      setElapsed(0);
    }
    if (sound) ensureAudio(ctxRef);
    startedAt.current = Date.now();
    setRunning(true);
  };
  const pause = () => {
    base.current += (Date.now() - startedAt.current) / 1000;
    setRunning(false);
  };
  const reset = () => {
    setRunning(false);
    base.current = 0;
    setElapsed(0);
    setAnnounce("");
  };

  const changeChoice = (v: string) => {
    setChoice(v);
    reset();
    if (v === CUSTOM) {
      const q = new URLSearchParams(intervalWorkoutToParams(workout));
      window.history.replaceState(null, "", `?${q.toString()}`);
    } else {
      window.history.replaceState(null, "", `?s=${v}`);
    }
  };

  const remaining = Math.ceil(pos.remainingS);
  const label = pos.done ? t("calc.intervalTimer.done") : t(`calc.intervalTimer.phase.${pos.phase as IntervalPhase}`);
  const inRep = pos.phase === "work" || pos.phase === "jog" || pos.phase === "rest";
  const repText = inRep ? t("calc.intervalTimer.rep", { n: pos.rep, total: timeline.reps }) : "";
  const nextText = pos.next ? t("calc.intervalTimer.next", { phase: t(`calc.intervalTimer.phase.${pos.next}`).toLowerCase() }) : "";
  const started = elapsed > 0 || running;
  const options = [
    ...(fromUrl ? [{ value: CUSTOM, label: t("calc.intervalTimer.templates.custom") }] : []),
    ...INTERVAL_TEMPLATES.map((x) => ({ value: x.id, label: t(`calc.intervalTimer.templates.${x.id}`) })),
  ];

  return (
    <section aria-labelledby="interval-timer-h" className="flex flex-col gap-4">
      <h2 id="interval-timer-h" className="text-lg font-semibold text-ink">
        {t("calc.intervalTimer.heading")}
      </h2>
      <SelectField label={t("calc.intervalTimer.template")} value={choice} options={options} onChange={changeChoice} />
      <p className="text-md text-muted">
        {t("calc.intervalTimer.summary", {
          total: formatDuration(timeline.totalS),
          reps: timeline.reps,
          warmup: formatDuration(workout.warmupS),
          cooldown: formatDuration(workout.cooldownS),
        })}
      </p>
      <div className="flex flex-col items-center gap-1 rounded-lg border border-line py-6 text-center">
        <p className="text-lg font-semibold text-ink">{label}</p>
        <p role="timer" aria-live="off" className="font-numeric text-[3.5rem] leading-none font-bold sm:text-[4.5rem] text-ink">{pos.done ? "0:00" : formatDuration(remaining)}</p>
        <p className="text-md text-muted">{repText || " "}</p>
        <p className="text-sm text-muted">{nextText || " "}</p>
        <progress
          className="mt-2 h-2 w-3/4"
          max={1}
          value={pos.totalProgress}
          aria-label={t("calc.intervalTimer.progress")}
          aria-valuetext={[repText, pos.done ? "" : t("calc.intervalTimer.remainingText", { time: formatDuration(remaining) })].filter(Boolean).join(", ")}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {running ? (
          <Button type="button" onClick={pause}>{t("calc.intervalTimer.pause")}</Button>
        ) : (
          <Button type="button" onClick={start}>{started && !pos.done ? t("calc.intervalTimer.resume") : t("calc.intervalTimer.start")}</Button>
        )}
        <Button type="button" variant="secondary" onClick={reset} disabled={!started}>{t("calc.intervalTimer.reset")}</Button>
        <label className="flex min-h-10 pointer-coarse:min-h-11 items-center gap-2 text-md text-ink">
          <input type="checkbox" checked={sound} onChange={(e) => {
              setSound(e.target.checked);
              if (e.target.checked) ensureAudio(ctxRef);
            }} className="size-5" />
          {t("calc.intervalTimer.sound")}
        </label>
      </div>
      {wakeNote ? <p className="text-sm text-muted">{t("calc.intervalTimer.wakeNote")}</p> : null}
      <p role="status" aria-live="polite" className="sr-only">{announce}</p>
    </section>
  );
}
