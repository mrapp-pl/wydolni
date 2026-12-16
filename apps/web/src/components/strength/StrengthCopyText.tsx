"use client";

import { useId, useState } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { controlClass } from "@/components/ui/control";
import { useTransientState } from "@/components/ui/useTransientState";

/**
 * "Kopiuj jako tekst" for a strength session (#2195): plain text from core `sessionAsText` goes to the clipboard.
 * Nothing is stored or sent. If the clipboard is blocked, the text is shown in a field to copy by hand.
 * Meant for a `flex-wrap` row: the fallback field takes the full width under the buttons.
 */
export function StrengthCopyText({ text }: { text: string }) {
  const [copied, setCopied] = useTransientState(false);
  const [failed, setFailed] = useState(false);
  const fieldId = useId();
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setFailed(false);
      setCopied(true);
    } catch {
      setFailed(true);
    }
  }
  return (
    <>
      <Button type="button" variant="secondary" size="sm" onClick={() => void copy()}>
        {t("strength.athlete.copyText")}
      </Button>
      <span role="status" className="self-center text-sm text-muted">
        {copied ? t("strength.athlete.copied") : failed ? t("strength.athlete.copyFailed") : ""}
      </span>
      {failed ? (
        <div className="basis-full">
          <label htmlFor={fieldId} className="sr-only">{t("strength.athlete.copyFallbackLabel")}</label>
          <textarea
            id={fieldId}
            readOnly
            rows={Math.min(10, text.split("\n").length + 1)}
            value={text}
            onFocus={(e) => e.currentTarget.select()}
            className={controlClass({ className: "w-full py-2 font-mono text-sm" })}
          />
        </div>
      ) : null}
    </>
  );
}
