"use client";

import { useEffect, useRef, useState } from "react";
import { todayLocal } from "@wydolni/core/calendar";
import { formatGroupAnnouncement, type GroupPlan, type GroupWorkout } from "@wydolni/core/group-session";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { SHARE_MESSAGE_MS } from "./share";

/** Ogłoszenie dla grupy: termin, miejsce, rozgrzewka, plan B → gotowy tekst do wklejenia w komunikator. Nic nie opuszcza urządzenia. */
export function GroupAnnouncement({ workout, plans }: { workout: GroupWorkout; plans: readonly GroupPlan[] }) {
  const [date, setDate] = useState(() => todayLocal());
  const [time, setTime] = useState("");
  const [place, setPlace] = useState("");
  const [warmup, setWarmup] = useState("");
  const [rainPlan, setRainPlan] = useState("");
  const [message, setMessage] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const text = formatGroupAnnouncement({
    date,
    ...(time ? { time } : {}),
    place,
    warmup,
    rainPlan,
    workout,
    plans,
  });

  const flash = (key: "calc.groupSession.announce.copied" | "calc.groupSession.announce.copyFailed") => {
    setMessage(t(key));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage(""), SHARE_MESSAGE_MS);
  };

  const send = async () => {
    if (!text) return;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text });
        return;
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      flash("calc.groupSession.announce.copied");
    } catch {
      flash("calc.groupSession.announce.copyFailed");
    }
  };

  return (
    <section className="flex flex-col gap-3 print:hidden" aria-labelledby="group-announce-title">
      <h2 id="group-announce-title" className="text-lg font-semibold text-ink">
        {t("calc.groupSession.announce.title")}
      </h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("calc.groupSession.announce.date")} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        <Field label={t("calc.groupSession.announce.time")} type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        <Field label={t("calc.groupSession.announce.place")} value={place} maxLength={120} onChange={(e) => setPlace(e.target.value)} />
        <Field label={t("calc.groupSession.announce.warmup")} value={warmup} maxLength={120} onChange={(e) => setWarmup(e.target.value)} />
        <Field
          className="sm:col-span-2"
          label={t("calc.groupSession.announce.rainPlan")}
          value={rainPlan}
          maxLength={160}
          onChange={(e) => setRainPlan(e.target.value)}
        />
      </div>
      {text ? (
        <>
          <label htmlFor="group-announce-text" className="text-sm font-medium text-ink">
            {t("calc.groupSession.announce.preview")}
          </label>
          <textarea
            id="group-announce-text"
            readOnly
            rows={Math.min(12, text.split("\n").length + 1)}
            value={text}
            className="w-full rounded-control border border-line bg-surface p-3 text-md text-ink"
          />
        </>
      ) : (
        <p className="text-md text-muted" role="status">
          {t("calc.groupSession.announce.invalid")}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="button" variant="secondary" onClick={send} disabled={!text}>
          {t("calc.groupSession.announce.share")}
        </Button>
        {message ? (
          <span role="status" className="text-sm text-muted">
            {message}
          </span>
        ) : null}
      </div>
    </section>
  );
}
