import type { CheckReport as Report, GateStatus } from "@wydolni/agents/check";
import { t, tp } from "@wydolni/ui-tokens/i18n";

const tone: Record<GateStatus, string> = {
  ok: "bg-ok-soft text-ok",
  warn: "bg-warn-soft text-warn",
  error: "bg-bad-soft text-bad",
};

export function StatusPill({ status, children }: { status: GateStatus; children: React.ReactNode }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-pill px-2 py-0.5 text-sm font-semibold ${tone[status]}`}>
      {children}
    </span>
  );
}

/** Podsumowanie kontroli w jednym zdaniu: „Kontrola bez błędów” albo „2 błędy · 1 ostrzeżenie”. */
export function checkSummary(report: Report): { status: GateStatus; text: string } {
  if (report.errors > 0) {
    const parts = [tp("blog.admin.errors", report.errors)];
    if (report.warnings > 0) parts.push(tp("blog.admin.warnings", report.warnings));
    return { status: "error", text: parts.join(" · ") };
  }
  if (report.warnings > 0) {
    return { status: "warn", text: `${t("blog.admin.checkOk")} · ${tp("blog.admin.warnings", report.warnings)}` };
  }
  return { status: "ok", text: t("blog.admin.checkOk") };
}

/** Wynik bramek kontrolera: każda bramka z etykietą, statusem i listą uwag. */
export function CheckReport({ report }: { report: Report }) {
  const summary = checkSummary(report);
  return (
    <div className="flex flex-col gap-3">
      <div className="self-start">
        <StatusPill status={summary.status}>{summary.text}</StatusPill>
      </div>
      <ul className="flex flex-col divide-y divide-line">
        {report.gates.map((gate) => (
          <li key={gate.id} className="flex flex-col gap-1 py-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-ink">{t(`blog.admin.gates.${gate.id}`)}</span>
              <StatusPill status={gate.status}>{t(`blog.admin.gateStatus.${gate.status}`)}</StatusPill>
            </div>
            {gate.issues.length > 0 ? (
              <ul className="flex flex-col gap-1 text-sm text-muted [overflow-wrap:anywhere]">
                {gate.issues.map((issue, i) => (
                  <li key={i} className={issue.level === "error" ? "text-bad" : undefined}>
                    {issue.message}
                  </li>
                ))}
              </ul>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
