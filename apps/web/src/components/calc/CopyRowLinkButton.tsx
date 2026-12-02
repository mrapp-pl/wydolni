"use client";

import { Button } from "@/components/ui/Button";
import { useTransientState } from "@/components/ui/useTransientState";

/**
 * Kopiuje link do konkretnego wiersza tabeli (adres strony + `#kotwica`). Komunikat idzie do zawsze
 * zamontowanego `role="status"`. Bez śledzenia, bez zapisu. `url` składa serwer, etykiety przychodzą z propsów.
 */
export function CopyRowLinkButton({ url, label, copied, failed }: { url: string; label: string; copied: string; failed: string }) {
  const [state, setState] = useTransientState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      if (!navigator.clipboard) throw new Error("no clipboard");
      await navigator.clipboard.writeText(url);
      setState("copied");
    } catch {
      setState("failed");
    }
  };
  return (
    <span className="inline-flex items-center gap-2 print:hidden">
      <Button type="button" variant="secondary" size="sm" className="min-h-11 min-w-11" onClick={copy} aria-label={label}>
        <span aria-hidden="true">🔗</span>
      </Button>
      <span role="status" className="text-xs text-muted">
        {state === "copied" ? copied : state === "failed" ? failed : ""}
      </span>
    </span>
  );
}
