import { useEffect, useState } from "react";
import { dataFreshness } from "@wydolni/core/data-freshness";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { AppText } from "./AppText";

/** Cicha linia „Zaktualizowano …” pod nagłówkiem ekranu; świeże dane nie potrzebują podpisu, więc wtedy jej nie ma; po nieudanym odświeżeniu mówi, że widać stare dane. */
export function UpdatedLine({ updatedAt, refreshFailed = false }: { updatedAt: number; refreshFailed?: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  const f = dataFreshness(updatedAt, now);
  if (f.kind === "now" && !refreshFailed) return null;
  const text = refreshFailed
    ? t("common.refreshFailed")
    : f.kind === "minutes"
        ? tp("common.updatedMinutes", f.count)
        : f.kind === "hours"
          ? tp("common.updatedHours", f.count)
          : t("common.updatedEarlier");
  return (
    <AppText variant="caption" tone="muted" accessibilityLiveRegion="polite">
      {text}
    </AppText>
  );
}
