"use client";

import { useState } from "react";
import { fetchWithTimeout } from "@wydolni/core/fetch-timeout";
import { OFF, offProductPage, type OffFood } from "@wydolni/core/off";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { ExternalLink } from "@/components/ui/ExternalLink";
import { fmt } from "./format";
import { Notice } from "@/components/ui/Notice";


/** Atrybucja wymagana przez licencję ODbL — przy każdym produkcie z Open Food Facts. */
export function OffAttribution({ code }: { code?: string | null }) {
  return (
    <span className="text-sm text-muted">
      <ExternalLink href={code ? offProductPage(code) : OFF.base} className="underline hover:text-ink">
        {t("nutrition.off.attribution")}
      </ExternalLink>
      {", "}
      <ExternalLink href={OFF.licenseUrl} className="underline hover:text-ink">
        {t("nutrition.off.license")}
      </ExternalLink>
    </span>
  );
}

export type OffState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "done"; results: OffFood[]; barcode: boolean };

/**
 * Zapytanie do Open Food Facts przez /api/off (serwer dodaje User-Agent i pilnuje limitu).
 * Bez wyszukiwania w trakcie pisania — tylko na wyraźne żądanie (przycisk albo Enter). Kod kreskowy (8–14 cyfr)
 * serwer rozpoznaje sam i pyta o konkretny produkt.
 */
export function useOffSearch() {
  const [state, setState] = useState<OffState>({ kind: "idle" });

  async function search(query: string) {
    const q = query.trim();
    if (q.length < 2 || state.kind === "loading") return;
    setState({ kind: "loading" });
    try {
      const res = await fetchWithTimeout(fetch, `/api/off?q=${encodeURIComponent(q)}`);
      if (res.status === 429) {
        setState({ kind: "error", message: t("nutrition.off.rateLimited") });
        return;
      }
      if (!res.ok) throw new Error(String(res.status));
      const body = (await res.json()) as { products?: OffFood[] };
      setState({ kind: "done", results: body.products ?? [], barcode: /^\d{8,14}$/.test(q) });
    } catch {
      setState({ kind: "error", message: t("nutrition.off.error") });
    }
  }

  return { state, search, reset: () => setState({ kind: "idle" }) };
}

const offLabel = (f: OffFood) => (f.brand ? `${f.name} (${f.brand})` : f.name);

/** Wyniki z Open Food Facts z atrybucją przy każdym produkcie. */
export function OffResults({ state, onPick }: { state: OffState; onPick: (food: OffFood) => void }) {
  if (state.kind === "error") {
    return (
      <Notice tone="warn">
        {state.message}
      </Notice>
    );
  }
  if (state.kind !== "done") return null;
  if (state.results.length === 0) {
    return <p className="text-md text-muted">{state.barcode ? t("nutrition.barcode.notFound") : t("nutrition.off.empty")}</p>;
  }
  return (
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col" aria-live="polite">
        {state.results.map((f) => (
          <li key={f.code} className="flex items-center gap-3 border-b border-line py-2 last:border-b-0">
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="text-md text-ink">{offLabel(f)}</span>
              <span className="font-numeric text-sm text-muted">
                {t("nutrition.off.per100", { kcal: fmt(f.kcal, 0) })} ·{" "}
                {t("nutrition.macroLine", { protein: fmt(f.proteinG ?? 0), carbs: fmt(f.carbsG ?? 0), fat: fmt(f.fatG ?? 0) })}
              </span>
              <OffAttribution code={f.code} />
            </div>
            <Button variant="ghost" onClick={() => onPick(f)} aria-label={t("nutrition.off.pickItem", { name: offLabel(f) })}>
              {t("nutrition.off.pick")}
            </Button>
          </li>
        ))}
      </ul>
      <p className="text-sm text-muted">{t("nutrition.off.note")}</p>
    </div>
  );
}
