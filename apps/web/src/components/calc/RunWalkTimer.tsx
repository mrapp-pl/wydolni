"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { cuesAfter } from "@wydolni/core/cue-schedule";
import { RUN_WALK_STAGES, runWalkTimeline, segmentAt, stageFromParam, type RunWalkPhase } from "@wydolni/core/run-walk";
import { formatDuration } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { ensureAudio } from "@/lib/beep";
import { scheduleBeeps } from "@/lib/schedule-beeps";
import { useWakeLock } from "@/lib/wake-lock";
import { SelectField } from "./fields";

/** Stoper treningu marszobiegu: czas liczony ze znacznika czasu (nie z liczby tyknięć), więc nie „ucieka” w tle. */
export function RunWalkTimer() {
  const params = useSearchParams();
  const [stageNo, setStageNo] = useState(() => stageFromParam(params.get("e")).stage);
  const stage = stageFromParam(String(stageNo));
  const timeline = runWalkTimeline(stage);

  const [elapsed, setElapsed] = useState(0);
  const [running, setRunning] = useState(false);
  const [sound, setSound] = useState(true);
  const [announce, setAnnounce] = useState("");
  const startedAt = useRef(0);
  const base = useRef(0);
  const lastPhaseKey = useRef("");
  const ctxRef = useRef<AudioContext | null>(null);
  const wakeNote = useWakeLock(running);

  const pos = segmentAt(timeline, elapsed);
  const phaseKey = `${pos.phase ?? "done"}-${pos.rep}`;

  // Tykanie tylko odświeża widok; czas pochodzi z Date.now().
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
  // Pauza, reset, zmiana etapu lub wyłączenie dźwięku kasują to, co jeszcze nie zabrzmiało.
  useEffect(() => {
    if (!running || !sound) return;
    const now = base.current + (Date.now() - startedAt.current) / 1000;
    return scheduleBeeps(ctxRef.current, cuesAfter(timeline, now), (c) => ({
      freq: c.phase === "run" ? 880 : 440,
      ms: c.done ? 600 : 250,
    }));
  }, [running, sound, timeline]);

  // Zmiana fazy: komunikat dla czytnika ekranu, dźwięk, wibracja. Tylko podczas biegu stopera.
  useEffect(() => {
    if (!running && !pos.done) {
      lastPhaseKey.current = phaseKey;
      return;
    }
    if (lastPhaseKey.current === phaseKey) return;
    lastPhaseKey.current = phaseKey;
    setAnnounce(pos.done ? t("calc.runWalkTimer.done") : t(`calc.runWalkTimer.announce.${pos.phase as RunWalkPhase}`));
    try {
      navigator.vibrate?.(pos.done ? [200, 100, 200, 100, 200] : 200);
    } catch {
      /* brak wibracji */
    }
  }, [phaseKey, running, pos.done, pos.phase]);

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

  const changeStage = (v: string) => {
    const n = stageFromParam(v).stage;
    setStageNo(n);
    reset();
    window.history.replaceState(null, "", `?e=${n}`);
  };

  const remaining = Math.ceil(pos.remainingS);
  const label = pos.done ? t("calc.runWalkTimer.done") : t(`calc.runWalkTimer.phase.${pos.phase as RunWalkPhase}`);
  const repText = pos.phase === "run" || pos.phase === "walk" ? t("calc.runWalkTimer.rep", { n: pos.rep, total: timeline.reps }) : "";
  const started = elapsed > 0 || running;

  return (
    <section aria-labelledby="run-walk-timer-h" className="flex flex-col gap-4 print:hidden">
      <h2 id="run-walk-timer-h" className="text-lg font-semibold text-ink">
        {t("calc.runWalkTimer.heading")}
      </h2>
      <SelectField
        label={t("calc.runWalkTimer.stage")}
        value={String(stageNo)}
        options={RUN_WALK_STAGES.map((s) => ({
          value: String(s.stage),
          label: t("calc.runWalkTimer.stageOption", { n: s.stage, reps: s.reps, run: s.runMin, walk: s.walkMin }),
        }))}
        onChange={changeStage}
      />
      <div className="flex flex-col items-center gap-1 rounded-lg border border-line py-6 text-center">
        <p className="text-lg font-semibold text-ink">{label}</p>
        <p role="timer" aria-live="off" className="font-numeric text-[3.5rem] leading-none font-bold sm:text-[4.5rem] text-ink">{pos.done ? "0:00" : formatDuration(remaining)}</p>
        <p className="text-md text-muted">{repText || " "}</p>
        <progress
          className="mt-2 h-2 w-3/4"
          max={1}
          value={pos.totalProgress}
          aria-label={t("calc.runWalkTimer.progress")}
          aria-valuetext={[repText, pos.done ? "" : t("calc.runWalkTimer.remainingText", { time: formatDuration(remaining) })].filter(Boolean).join(", ")}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        {running ? (
          <Button type="button" onClick={pause}>{t("calc.runWalkTimer.pause")}</Button>
        ) : (
          <Button type="button" onClick={start}>{started && !pos.done ? t("calc.runWalkTimer.resume") : t("calc.runWalkTimer.start")}</Button>
        )}
        <Button type="button" variant="secondary" onClick={reset} disabled={!started}>{t("calc.runWalkTimer.reset")}</Button>
        <label className="flex min-h-10 pointer-coarse:min-h-11 items-center gap-2 text-md text-ink">
          <input type="checkbox" checked={sound} onChange={(e) => {
              setSound(e.target.checked);
              if (e.target.checked) ensureAudio(ctxRef);
            }} className="size-5" />
          {t("calc.runWalkTimer.sound")}
        </label>
      </div>
      {wakeNote ? <p className="text-sm text-muted">{t("calc.runWalkTimer.wakeNote")}</p> : null}
      <p role="status" aria-live="polite" className="sr-only">{announce}</p>
    </section>
  );
}
