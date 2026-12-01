"use client";

import { useEffect, useId, useMemo, useState } from "react";
import { COACH_LIMITS, createCoachRepo } from "@wydolni/data/coach";
import { t } from "@wydolni/ui-tokens/i18n";
import { Notice } from "@/components/nutrition/ui";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAiStatus } from "@/lib/ai-status";
import { getStore } from "@/lib/data";
import { AiWorkspace } from "./AiWorkspace";

/** Ekrany asystenta i trenera widzi tylko właściciel — reszta dostaje jedno zdanie zamiast funkcji. */
export function OwnerOnly({ children }: { children: React.ReactNode }) {
  const { status, confirmed } = useAiStatus();
  if (!confirmed && !status.visible) return <p className="text-md text-muted">{t("assistant.loading")}</p>;
  if (!status.visible) return <Notice>{t("assistant.hidden")}</Notice>;
  return <>{children}</>;
}

/** Własne instrukcje użytkownika doklejane do każdej rozmowy (tu przenosi się instrukcje dotychczasowego asystenta). */
function InstructionsCard() {
  const repo = useMemo(() => createCoachRepo(getStore()), []);
  const id = useId();
  const [value, setValue] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let alive = true;
    void repo.instructions().then((text) => {
      if (alive) setValue(text ?? "");
    });
    return () => {
      alive = false;
    };
  }, [repo]);

  if (value === null) return null;
  return (
    <Card className="!p-0">
      <details className="group">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-4 text-md font-semibold text-ink sm:px-5">
          {t("assistant.instructions.title")}
          <span className="text-sm font-medium text-muted group-open:hidden">
            {value.trim() ? t("assistant.instructions.count", { count: value.trim().length, max: COACH_LIMITS.instructions }) : t("common.optional")}
          </span>
        </summary>
        <form
          className="flex flex-col gap-2 border-t border-line p-4 sm:p-5"
          onSubmit={(event) => {
            event.preventDefault();
            void repo.saveInstructions(value).then(() => setSaved(true));
          }}
        >
          <label htmlFor={id} className="text-sm text-muted">
            {t("assistant.instructions.lead")}
          </label>
          <textarea
            id={id}
            rows={8}
            value={value}
            maxLength={COACH_LIMITS.instructions}
            onChange={(event) => {
              setValue(event.target.value);
              setSaved(false);
            }}
            placeholder={t("assistant.instructions.placeholder")}
            className="min-h-32 w-full resize-y rounded-control border border-line bg-surface px-3 py-2 text-md text-ink placeholder:text-muted focus-visible:border-accent focus-visible:outline-offset-0"
          />
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="secondary">
              {t("assistant.instructions.save")}
            </Button>
            <span className="text-sm text-muted" role="status">
              {saved ? t("assistant.instructions.saved") : t("assistant.instructions.count", { count: value.length, max: COACH_LIMITS.instructions })}
            </span>
          </div>
        </form>
      </details>
    </Card>
  );
}

export function AssistantScreen() {
  return (
    <OwnerOnly>
      <AiWorkspace athlete={null} />
      <InstructionsCard />
    </OwnerOnly>
  );
}
