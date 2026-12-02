"use client";

import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { beatIntervalMs, clampMetronomeBpm, metronomeBpmFromDraft, metronomeBpmFromParam, METRONOME_BPM } from "@wydolni/core/metronome";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { useWakeLock } from "@/lib/wake-lock";
import { fieldClass } from "./fields";

/** Scheduling horizon: beats are queued on the audio clock this far ahead, so timer jitter does not move them. */
const LOOKAHEAD_S = 0.12;
const TICK_MS = 25;

function click(ctx: AudioContext, at: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.frequency.value = 1000;
  gain.gain.setValueAtTime(0.3, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + 0.05);
  osc.connect(gain).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + 0.06);
}

/** Running metronome: cadence from `?bpm=`, beats scheduled on the Web Audio clock; no network calls. */
export function Metronome() {
  const params = useSearchParams();
  const [bpm, setBpm] = useState(() => metronomeBpmFromParam(params.get("bpm")));
  /** Text being typed; null when the field mirrors `bpm`. Clamped only on blur so "160" can be entered digit by digit. */
  const [draft, setDraft] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [noAudio, setNoAudio] = useState(false);
  const [announce, setAnnounce] = useState("");
  const ctxRef = useRef<AudioContext | null>(null);
  const bpmRef = useRef(bpm);
  const nextAt = useRef(0);
  const wakeNote = useWakeLock(running);

  useEffect(() => {
    bpmRef.current = bpm;
    try {
      window.history.replaceState(null, "", `?bpm=${bpm}`);
    } catch {
      /* the address is a convenience only */
    }
  }, [bpm]);

  useEffect(() => {
    if (!running) return;
    const ctx = ctxRef.current;
    if (!ctx) return;
    nextAt.current = ctx.currentTime + 0.05;
    const id = window.setInterval(() => {
      const interval = (beatIntervalMs(bpmRef.current) ?? 60000 / METRONOME_BPM.default) / 1000;
      while (nextAt.current < ctx.currentTime + LOOKAHEAD_S) {
        click(ctx, nextAt.current);
        nextAt.current += interval;
      }
    }, TICK_MS);
    return () => window.clearInterval(id);
  }, [running]);

  useEffect(
    () => () => {
      void ctxRef.current?.close().catch(() => undefined);
    },
    [],
  );

  const start = () => {
    if (typeof AudioContext === "undefined") {
      setNoAudio(true);
      return;
    }
    if (!ctxRef.current) ctxRef.current = new AudioContext();
    void ctxRef.current.resume();
    setAnnounce(t("calc.metronome.started", { bpm }));
    setRunning(true);
  };
  const stop = () => {
    setRunning(false);
    setAnnounce(t("calc.metronome.stopped"));
    void ctxRef.current?.suspend();
  };

  const ms = Math.round(beatIntervalMs(bpm) ?? 0);
  const step = (d: number) => {
    setDraft(null);
    setBpm((b) => clampMetronomeBpm(b + d));
  };

  return (
    <section aria-labelledby="metronome-h" className="flex flex-col gap-4">
      <h2 id="metronome-h" className="text-lg font-semibold text-ink">
        {t("calc.metronome.heading")}
      </h2>
      <div className="flex flex-col gap-1">
        <label htmlFor="metronome-bpm" className="text-md font-medium text-ink">
          {t("calc.metronome.bpm")}
        </label>
        <div className="flex items-center gap-2">
          <Button type="button" variant="secondary" onClick={() => step(-1)} aria-label={t("calc.metronome.lower")} disabled={bpm <= METRONOME_BPM.min}>
            −
          </Button>
          <input
            id="metronome-bpm"
            type="number"
            inputMode="numeric"
            min={METRONOME_BPM.min}
            max={METRONOME_BPM.max}
            step={1}
            value={draft ?? bpm}
            aria-describedby="metronome-bpm-hint"
            onChange={(e) => {
              setDraft(e.target.value);
              const next = metronomeBpmFromDraft(e.target.value);
              if (next !== null) setBpm(next);
            }}
            onBlur={(e) => {
              if (draft === null) return;
              if (e.target.value.trim() !== "") setBpm(clampMetronomeBpm(Number(e.target.value)));
              setDraft(null);
            }}
            className={`${fieldClass} w-24 text-center font-numeric`}
          />
          <Button type="button" variant="secondary" onClick={() => step(1)} aria-label={t("calc.metronome.higher")} disabled={bpm >= METRONOME_BPM.max}>
            +
          </Button>
        </div>
        <p id="metronome-bpm-hint" className="text-sm text-muted">
          {t("calc.metronome.bpmHint", { min: METRONOME_BPM.min, max: METRONOME_BPM.max })}
        </p>
      </div>
      <p className="font-numeric text-md text-muted">{t("calc.metronome.interval", { ms })}</p>
      <div className="flex flex-wrap items-center gap-3">
        {running ? (
          <Button type="button" onClick={stop}>{t("calc.metronome.stop")}</Button>
        ) : (
          <Button type="button" onClick={start}>{t("calc.metronome.start")}</Button>
        )}
      </div>
      {noAudio ? <p role="alert" className="text-sm text-ink">{t("calc.metronome.noAudio")}</p> : null}
      {wakeNote ? <p className="text-sm text-muted">{t("calc.metronome.wakeNote")}</p> : null}
      <p role="status" aria-live="polite" className="sr-only">{announce}</p>
    </section>
  );
}
