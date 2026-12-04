"use client";

import { useState } from "react";
import Link from "next/link";
import { INLINE_LINK } from "@/components/ui/card-link";
import { HERO_SENTENCE_DEFAULT, heroSentence } from "@wydolni/core/calc-examples";
import { formatDuration, formatPace, parseDuration } from "@wydolni/core";
import { t } from "@wydolni/ui-tokens/i18n";
import { Field } from "@/components/ui/Field";
import { ResultHero } from "@/components/ui/ResultHero";
import { RouteLine } from "@/components/ui/RouteLine";

function parseKm(input: string): number | null {
  const n = Number(input.trim().replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

/**
 * Home hero calculator: "Biegnę [10] km w [50:00] — to 5:00 /km". The server renders the default (10 km, 50:00),
 * so the result is there without JavaScript; typing recomputes it through the same core call.
 */
export function HeroSentence() {
  const [distance, setDistance] = useState(String(HERO_SENTENCE_DEFAULT.distanceKm));
  const [time, setTime] = useState(formatDuration(HERO_SENTENCE_DEFAULT.timeSeconds));

  const km = parseKm(distance);
  const seconds = parseDuration(time);
  const result = km !== null && seconds !== null ? heroSentence(km, seconds) : null;

  return (
    <section aria-labelledby="hero-sentence" className="flex max-w-prose flex-col gap-3 rounded-card border border-line bg-surface p-4 sm:p-5">
      <h2 id="hero-sentence" className="sr-only">
        {t("site.hero.sentence.title")}
      </h2>
      <div className="grid grid-cols-2 gap-3">
        <Field
          label={t("site.hero.sentence.distance")}
          numeric
          inputMode="decimal"
          value={distance}
          onChange={(e) => setDistance(e.target.value)}
        />
        <Field label={t("site.hero.sentence.time")} numeric inputMode="numeric" value={time} onChange={(e) => setTime(e.target.value)} />
      </div>
      {result && km !== null && seconds !== null ? (
        <>
          <p className="text-md text-muted">{t("site.hero.sentence.summary", { distance: String(km).replace(".", ","), time: formatDuration(seconds) })}</p>
          <ResultHero live value={formatPace(result.paceSecPerKm)} unit={t("site.hero.sentence.pace")}>
            {result.marathonSeconds !== null ? (
              <p className="text-md text-muted">{t("site.hero.sentence.marathon", { time: formatDuration(result.marathonSeconds) })}</p>
            ) : null}
          </ResultHero>
        </>
      ) : (
        <p role="status" className="text-md text-muted">
          {t("site.hero.sentence.invalid")}
        </p>
      )}
      <RouteLine seed={1} />
      <Link href="/kalkulatory/tempo-czas-dystans" className={INLINE_LINK}>
        {t("site.hero.sentence.more")}
      </Link>
    </section>
  );
}
