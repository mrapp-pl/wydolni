"use client";

import { useState } from "react";
import type { CatalogRace } from "@wydolni/core/race-catalog";
import { raceToIcs } from "@wydolni/core/race-ics";
import { createScopedT, type ScopedMessages } from "@wydolni/ui-tokens/i18n/scoped-client";
import { Button } from "@/components/ui/Button";
import { downloadBlob, safeFileName } from "@/lib/download";

/** „Dodaj do kalendarza (.ics)” na stronie startu z katalogu (#712): plik powstaje w przeglądarce, nic nie jest wysyłane. */
/** `messages` = pickMessages(["starty.detail"]) ze strony (serwer). */
export function RaceIcsButton({ race, messages }: { race: CatalogRace; messages: ScopedMessages }) {
  const t = createScopedT(messages);
  const [failed, setFailed] = useState(false);
  const onClick = () => {
    const ics = raceToIcs(race, new Date());
    setFailed(ics === null);
    if (ics === null) return;
    downloadBlob(new Blob([ics], { type: "text/calendar;charset=utf-8" }), `${safeFileName(t("starty.detail.fileName", { id: race.id }), "start")}.ics`);
  };
  return (
    <div className="flex flex-col gap-1">
      <Button variant="secondary" onClick={onClick}>
        {t("starty.detail.addToCalendar")}
      </Button>
      <p className="text-sm text-muted">{t("starty.detail.addToCalendarHint")}</p>
      {failed ? <p role="alert" className="text-sm text-bad">{t("starty.detail.calendarFailed")}</p> : null}
    </div>
  );
}
