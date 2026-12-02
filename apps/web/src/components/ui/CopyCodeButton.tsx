"use client";

import { Button } from "@/components/ui/Button";
import { useTransientState } from "@/components/ui/useTransientState";

/** Kopiuje podany kod do schowka; wynik ogłasza jednym komunikatem (role="status"). */
export function CopyCodeButton({ code, label, copied, failed }: { code: string; label: string; copied: string; failed: string }) {
  const [state, setState] = useTransientState<"idle" | "copied" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setState("copied");
    } catch {
      setState("failed");
    }
  };
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="secondary" className="min-h-11" onClick={copy}>
        {label}
      </Button>
      <span role="status" className="text-sm text-muted">
        {state === "copied" ? copied : state === "failed" ? failed : ""}
      </span>
    </div>
  );
}
