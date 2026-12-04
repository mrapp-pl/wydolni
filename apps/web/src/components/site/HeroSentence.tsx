"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { INLINE_LINK } from "@/components/ui/card-link";
import { HERO_SENTENCE_DEFAULT, heroSentence } from "@wydolni/core/hero-sentence";
import { formatDuration, formatPace, parseDuration } from "@wydolni/core/time";
import { ResultHero } from "@/components/ui/ResultHero";
import { RouteLine } from "@/components/ui/RouteLine";

/** Texts come from the server (page.tsx): importing `t` here would ship the whole message catalog to the client. */
export interface HeroSentenceTexts {
  title: string;
  distance: string;
  time: string;
  /** with `{distance}` and `{time}` */
  summary: string;
  pace: string;
  /** with `{time}` */
  marathon: string;
  invalid: string;
  more: string;
}

function parseKm(input: string): number | null {
  const n = Number(input.trim().replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

const INPUT =
  "min-h-10 w-full rounded-control border border-line-strong bg-surface px-3 text-md text-ink font-numeric focus-visible:border-accent focus-visible:outline-offset-0 pointer-coarse:min-h-11";

/**
 * Home hero calculator: "Biegnę [10] km w [50:00] — to 5:00 /km". The server renders the default (10 km, 50:00),
 * so the result is there without JavaScript; typing recomputes it through the same core call.
 */
export function HeroSentence({ texts }: { texts: HeroSentenceTexts }) {
  const id = useId();
  const [distance, setDistance] = useState(String(HERO_SENTENCE_DEFAULT.distanceKm));
  const [time, setTime] = useState(formatDuration(HERO_SENTENCE_DEFAULT.timeSeconds));

  const km = parseKm(distance);
  const seconds = parseDuration(time);
  const result = km !== null && seconds !== null ? heroSentence(km, seconds) : null;

  return (
    <section aria-labelledby={`${id}-title`} className="flex max-w-prose flex-col gap-3 rounded-card border border-line bg-surface p-4 sm:p-5">
      <h2 id={`${id}-title`} className="sr-only">
        {texts.title}
      </h2>
      <div className="grid grid-cols-2 gap-3">
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-km`} className="text-sm font-medium text-ink">
            {texts.distance}
          </label>
          <input id={`${id}-km`} className={INPUT} autoComplete="off" spellCheck={false} inputMode="decimal" value={distance} onChange={(e) => setDistance(e.target.value)} />
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-time`} className="text-sm font-medium text-ink">
            {texts.time}
          </label>
          <input id={`${id}-time`} className={INPUT} autoComplete="off" spellCheck={false} inputMode="numeric" value={time} onChange={(e) => setTime(e.target.value)} />
        </div>
      </div>
      {result && km !== null && seconds !== null ? (
        <>
          <p className="text-md text-muted">{texts.summary.replace("{distance}", String(km).replace(".", ",")).replace("{time}", formatDuration(seconds))}</p>
          <ResultHero live value={formatPace(result.paceSecPerKm)} unit={texts.pace}>
            {result.marathonSeconds !== null ? <p className="text-md text-muted">{texts.marathon.replace("{time}", formatDuration(result.marathonSeconds))}</p> : null}
          </ResultHero>
        </>
      ) : (
        <p role="status" className="text-md text-muted">
          {texts.invalid}
        </p>
      )}
      <RouteLine seed={1} />
      <Link href="/kalkulatory/tempo-czas-dystans" className={INLINE_LINK}>
        {texts.more}
      </Link>
    </section>
  );
}
