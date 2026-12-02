"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { parseClock } from "@wydolni/core/calculators";
import { intervalTimes } from "@wydolni/core/pace-table";
import { formatPace } from "@wydolni/core/time";
import { t } from "@wydolni/ui-tokens/i18n";
import { PrintFooter } from "@/components/site/PrintFooter";
import { Button } from "@/components/ui/Button";
import { IntervalTimesTable } from "./IntervalTimesTable";
import { PaceField } from "./fields";

const DEFAULT_PACE = "4:30";

/** „Czasy odcinków”: tempo (min/km) → czas 100–3000 m. Tempo z adresu (?p=4:30), wydruk. */
export function IntervalTimesTool() {
  const params = useSearchParams();
  const [pace, setPace] = useState(() => {
    const p = params.get("p");
    return p !== null && p.length <= 8 && intervalTimes(parseClock(p) ?? 0).length > 0 ? p : DEFAULT_PACE;
  });
  const paceS = parseClock(pace);
  const rows = paceS === null ? [] : intervalTimes(paceS);

  return (
    <div className="print-area flex flex-col gap-6">
      <div className="max-w-xs print:hidden">
        <PaceField
          value={pace}
          onChange={(text) => {
            setPace(text);
            const s = parseClock(text);
            if (s !== null && intervalTimes(s).length > 0) window.history.replaceState(null, "", `?p=${encodeURIComponent(text.trim())}`);
          }}
          unit="km"
        />
      </div>
      {rows.length > 0 && paceS !== null ? (
        <div className="flex flex-col gap-3">
          <p className="hidden text-lg font-bold print:block">
            {t("calc.intervalTimes.printTitle")}: {formatPace(paceS)} min/km
          </p>
          <IntervalTimesTable rows={rows} />
          <PrintFooter path="/narzedzia/czasy-odcinkow" />
        </div>
      ) : (
        <p className="text-md text-muted print:hidden" role="status">{t("calc.intervalTimes.invalid")}</p>
      )}
      <div className="print:hidden">
        <Button type="button" onClick={() => window.print()} disabled={rows.length === 0}>
          {t("calc.intervalTimes.print")}
        </Button>
      </div>
    </div>
  );
}
