"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { raceDistanceLabel, type CatalogRace } from "@wydolni/core/race-catalog";
import { racesToIcs } from "@wydolni/core/race-ics";
import { shortlistFromFile, shortlistToFile, shortlistedRaces } from "@wydolni/core/race-shortlist";
import { createScopedT, type ScopedMessages } from "@wydolni/ui-tokens/i18n/scoped-client";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { downloadBlob, safeFileName } from "@/lib/download";
import { useMyRaces } from "@/lib/race-shortlist-store";
import { RaceStarButton } from "./RaceStarButton";
import { EmptyState } from "@/components/ui/EmptyState";

/**
 * Pasek „Moje starty” na /starty (#598): starty zapisane na tym urządzeniu i jeden plik .ics tylko z nich.
 * `races` = nadchodzące starty z katalogu, `today` = dzień w Europe/Warsaw (z serwera), `dates` = daty już sformatowane.
 */
export function MyRaces({ races, today, dates, baseUrl, messages }: { races: readonly CatalogRace[]; today: string; dates: Readonly<Record<string, string>>; baseUrl: string; messages: ScopedMessages }) {
  const t = createScopedT(messages);
  const { ids, replace } = useMyRaces();
  const fileInput = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<{ error: boolean; text: string } | null>(null);
  const mine = shortlistedRaces(races, ids);
  const onBackup = () => {
    downloadBlob(new Blob([shortlistToFile(ids)], { type: "application/json;charset=utf-8" }), `${t("starty.shortlist.backupFileName")}.json`);
  };
  const onRestore = async (file: File | undefined) => {
    if (!file) return;
    // oversized files are rejected before reading the whole content
    const text = file.size > 100_000 ? "x".repeat(100_000) : await file.text();
    const res = shortlistFromFile(text, ids);
    if (fileInput.current) fileInput.current.value = "";
    if (!res.ok) {
      const key = res.reason === "too-large" ? "errorTooLarge" : res.reason === "empty" ? "errorEmpty" : "errorInvalid";
      setResult({ error: true, text: t(`starty.shortlist.${key}`) });
      return;
    }
    replace(res.ids);
    setResult({ error: false, text: res.added === 0 ? t("starty.shortlist.restoreNone") : t("starty.shortlist.restoreDone", { added: String(res.added), total: String(res.ids.length) }) });
  };
  const restoreControls = (
    <>
      <input ref={fileInput} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-label={t("starty.shortlist.restore")} onChange={(e) => void onRestore(e.target.files?.[0])} />
      <Button variant="secondary" onClick={() => fileInput.current?.click()}>
        {t("starty.shortlist.restore")}
      </Button>
    </>
  );
  const status = result ? (
    <p role={result.error ? "alert" : "status"} className={result.error ? "text-sm text-bad" : "text-sm text-muted"}>
      {result.text}
    </p>
  ) : (
    <p role="status" className="sr-only" />
  );
  if (ids.length === 0) {
    return (
      <section aria-label={t("starty.shortlist.title")} className="flex max-w-prose flex-col gap-2 print:hidden">
        <p className="text-sm text-muted">{t("starty.shortlist.restoreHint")}</p>
        <div>{restoreControls}</div>
        {status}
      </section>
    );
  }
  const onIcs = () => {
    const ics = racesToIcs(mine, new Date(), { today, baseUrl, name: t("starty.shortlist.icsName") });
    downloadBlob(new Blob([ics], { type: "text/calendar;charset=utf-8" }), `${safeFileName(t("starty.shortlist.fileName"), "moje-starty")}.ics`);
  };
  return (
    <section aria-labelledby="my-races" className="flex max-w-prose flex-col gap-3 print:hidden">
      <h2 id="my-races" className="text-md font-semibold text-ink">
        {t("starty.shortlist.title")} ({mine.length})
      </h2>
      <p className="text-sm text-muted">{t("starty.shortlist.hint")}</p>
      {mine.length === 0 ? (
        <EmptyState icon="races" text={t("starty.shortlist.noUpcoming")} />
      ) : (
        <>
          <ul className="flex flex-col gap-2">
            {mine.map((r) => (
              <li key={r.id}>
                <Card as="div">
                  <p className="font-semibold text-ink [overflow-wrap:anywhere]">
                    <Link href={`/starty/${r.id}`} className="underline underline-offset-2">
                      {r.name}
                    </Link>
                  </p>
                  <p className="text-sm text-muted [overflow-wrap:anywhere]">
                    <time dateTime={r.date}>{dates[r.id] ?? r.date}</time> · {r.city} · {r.distancesKm.map(raceDistanceLabel).join(", ")}
                  </p>
                  <RaceStarButton id={r.id} name={r.name} messages={messages} />
                </Card>
              </li>
            ))}
          </ul>
          <div>
            <Button variant="secondary" onClick={onIcs}>
              {t("starty.shortlist.ics")}
            </Button>
          </div>
        </>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={onBackup}>
          {t("starty.shortlist.backup")}
        </Button>
        {restoreControls}
      </div>
      {status}
    </section>
  );
}
