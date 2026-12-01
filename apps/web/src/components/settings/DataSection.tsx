"use client";

import { useEffect, useId, useState, type ComponentProps } from "react";
import { useRouter } from "next/navigation";
import {
  countAllData,
  deleteAllData,
  exportAllData,
  exportFileName,
  LOCAL_COLLECTIONS,
  serializeExport,
  type DataModule,
  type LocalCollectionName,
} from "@wydolni/data/account";
import { t, tp, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { Loading, Notice, SectionTitle } from "@/components/plan/ui";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { useAccount } from "@/lib/account";
import { getStore } from "@/lib/data";

type Counts = Record<LocalCollectionName, number>;

const MODULE_ORDER: DataModule[] = ["journal", "plan", "races", "profile", "nutrition", "shoes", "wellness", "goals", "assistant"];

/** Liczba wpisów na moduł (tylko moduły, w których coś jest). */
function byModule(counts: Counts): { module: DataModule; count: number }[] {
  return MODULE_ORDER.map((module) => ({
    module,
    count: LOCAL_COLLECTIONS.filter((c) => c.module === module).reduce((sum, c) => sum + counts[c.name], 0),
  })).filter((m) => m.count > 0);
}

/** Słowo potwierdzenia: bez względu na wielkość liter i spacje na brzegach. */
const confirmed = (value: string) => value.trim().toLocaleUpperCase("pl") === t("settings.data.delete.confirmWord");

/** Przycisk akcji nieodwracalnej: pełny (potwierdzenie) albo obrysowany (otwarcie potwierdzenia). Tekst może się zawijać. */
function DangerButton({ outline, className, type = "button", ...props }: ComponentProps<"button"> & { outline?: boolean }) {
  return (
    <button
      type={type}
      className={[
        "inline-flex min-h-10 pointer-coarse:min-h-11 items-center justify-center gap-2 rounded-control px-4 py-2 text-md font-semibold transition-colors",
        outline ? "border border-bad bg-surface text-bad hover:bg-bad-soft" : "bg-bad text-on-accent hover:bg-[color-mix(in_srgb,var(--bad),black_12%)]",
        "disabled:pointer-events-none disabled:border-transparent disabled:bg-lane disabled:text-muted",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    />
  );
}

type Message = { area: "export" | "delete"; tone: "ok" | "warn"; text: string } | null;

export function DataSection({ onDeleted }: { onDeleted: () => void }) {
  const router = useRouter();
  const [counts, setCounts] = useState<Counts | null>(null);
  const [tick, setTick] = useState(0);
  const [message, setMessage] = useState<Message>(null);
  const [confirming, setConfirming] = useState(false);
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const titleId = useId();
  // Sekcja zawsze dotyczy danych w urządzeniu (account.ts); po zalogowaniu to tylko resztki bez konta.
  const signedIn = useAccount().status === "signedIn";

  useEffect(() => {
    let alive = true;
    countAllData(getStore()).then(
      (c) => {
        if (alive) setCounts(c);
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [tick]);

  async function download() {
    try {
      const data = await exportAllData(getStore());
      const file = exportFileName(data);
      const url = URL.createObjectURL(new Blob([serializeExport(data)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = file;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage({ area: "export", tone: "ok", text: t("settings.data.export.done", { file }) });
    } catch {
      setMessage({ area: "export", tone: "warn", text: t("settings.data.export.error") });
    }
  }

  async function remove() {
    if (!confirmed(word)) return;
    setBusy(true);
    try {
      await deleteAllData(getStore());
      setConfirming(false);
      setWord("");
      setMessage({ area: "delete", tone: "ok", text: t("settings.data.delete.done") });
      onDeleted();
      setTick((n) => n + 1);
      router.refresh();
    } catch {
      setMessage({ area: "delete", tone: "warn", text: t("settings.data.delete.error") });
    } finally {
      setBusy(false);
    }
  }

  const notice = (area: "export" | "delete") =>
    message?.area === area ? (
      <div role="status">
        <Notice tone={message.tone}>{message.text}</Notice>
      </div>
    ) : null;

  const modules = counts ? byModule(counts) : [];

  return (
    <Card aria-labelledby={titleId} className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <div id={titleId}>
          <SectionTitle>{t(signedIn ? "settings.data.titleAccount" : "settings.data.title")}</SectionTitle>
        </div>
        <p className="max-w-prose text-md text-muted">{t(signedIn ? "settings.data.localAccount" : "settings.data.localWeb")}</p>
      </div>

      <div className="flex flex-col gap-2" aria-live="polite">
        <h3 className="text-md font-semibold text-ink">{t("settings.data.summary")}</h3>
        {!counts ? (
          <Loading text={t("common.loading")} />
        ) : modules.length === 0 ? (
          <p className="text-md text-muted" data-testid="data-empty">
            {t("settings.data.summaryEmpty")}
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-line" data-testid="data-summary">
            {modules.map((m) => (
              <li key={m.module} className="flex min-h-10 pointer-coarse:min-h-11 items-center justify-between gap-4">
                <span className="text-md text-ink">{t(`settings.data.modules.${m.module}` as MessageKey)}</span>
                <span className="font-numeric text-md text-muted">{tp("settings.data.records", m.count)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex flex-col gap-3 border-t border-line pt-6">
        <h3 className="text-md font-semibold text-ink">{t("settings.data.export.title")}</h3>
        <p className="max-w-prose text-md text-muted">{t("settings.data.export.lead")}</p>
        <Button variant="secondary" className="self-start" onClick={download}>
          {t("settings.data.export.action")}
        </Button>
        {notice("export")}
      </div>

      <div className="flex flex-col gap-3 border-t border-line pt-6">
        <h3 className="text-md font-semibold text-ink">{t("settings.data.delete.title")}</h3>
        <p className="max-w-prose text-md text-muted">{t("settings.data.delete.lead")}</p>
        {!confirming ? (
          <DangerButton
            outline
            className="self-start"
            onClick={() => {
              setConfirming(true);
              setMessage(null);
            }}
          >
            {t("settings.data.delete.action")}
          </DangerButton>
        ) : (
          <form
            className="flex flex-col gap-4 rounded-control border border-bad bg-bad-soft p-4"
            onSubmit={(e) => {
              e.preventDefault();
              void remove();
            }}
          >
            <Field
              label={t("settings.data.delete.confirmLabel")}
              value={word}
              onChange={(e) => setWord(e.target.value)}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              autoFocus
              error={word.trim() !== "" && !confirmed(word) && word.trim().length >= 4 ? t("settings.data.delete.confirmError") : undefined}
            />
            <div className="flex flex-wrap gap-2">
              <DangerButton type="submit" disabled={!confirmed(word) || busy}>
                {t("settings.data.delete.confirmAction")}
              </DangerButton>
              <Button variant="secondary" onClick={download}>
                {t("settings.data.delete.alertExportFirst")}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setConfirming(false);
                  setWord("");
                }}
              >
                {t("settings.data.delete.cancel")}
              </Button>
            </div>
          </form>
        )}
        {notice("delete")}
      </div>
    </Card>
  );
}
