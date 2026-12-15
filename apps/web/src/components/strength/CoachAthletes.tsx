"use client";

import { useEffect, useState } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { useModules } from "@/lib/modules";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Notice";
import { StrengthExecution, type ExecutionSource } from "./StrengthExecution";
import { coachExecutionSource, loadCoachAthletes, type CoachAthletesState } from "./coachAccess";

export const ATHLETES_HREF = "/app/trener/podopieczni";

/** Hook for the coach panel: does the coach have at least one active strength link? Null until known. */
export function useHasStrengthAthletes(): boolean | null {
  const modules = useModules();
  const enabled = modules?.includes("coach") ?? false;
  const [state, setState] = useState<boolean | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void loadCoachAthletes().then((s) => { if (alive) setState(s.kind === "ok" && s.athletes.length > 0); }, () => { if (alive) setState(false); });
    return () => { alive = false; };
  }, [enabled]);
  return enabled ? state : false;
}

/** List of linked athletes (coach module on). */
export function CoachAthletes() {
  const modules = useModules();
  const enabled = modules?.includes("coach") ?? false;
  const [state, setState] = useState<CoachAthletesState | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void loadCoachAthletes().then((s) => { if (alive) setState(s); }, () => { if (alive) setState({ kind: "error" }); });
    return () => { alive = false; };
  }, [enabled, tick]);

  if (modules !== null && !enabled) return <Notice>{t("strength.athletes.moduleOff")}</Notice>;
  if (!enabled || state === null) return <p className="text-md text-muted">{t("strength.athletes.loading")}</p>;
  if (state.kind === "error") {
    return (
      <Card>
        <p className="text-md text-ink">{t("strength.athletes.loadError")}</p>
        <Button className="mt-3" onClick={() => { setState(null); setTick((n) => n + 1); }}>{t("strength.athletes.retry")}</Button>
      </Card>
    );
  }
  if (state.kind === "none" || state.athletes.length === 0) {
    return <EmptyState icon="coach" variant="page" title={t("strength.athletes.emptyTitle")} text={t("strength.athletes.emptyText")} />;
  }
  return (
    <ul aria-label={t("strength.athletes.list")} className="flex flex-col gap-3">
      {state.athletes.map((a) => (
        <li key={a.linkId}>
          <Card className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-col gap-1">
              <p className="text-lg font-semibold text-ink">{a.displayName || t("strength.athletes.unnamed")}</p>
              <Badge tone={a.canEditPlan ? "ok" : "muted"}>{a.canEditPlan ? t("strength.athletes.canEdit") : t("strength.athletes.readOnly")}</Badge>
            </div>
            <ButtonLink href={`${ATHLETES_HREF}/${a.athleteId}`}>{t("strength.athletes.open")}</ButtonLink>
          </Card>
        </li>
      ))}
    </ul>
  );
}

/** Execution view of one linked athlete: plan versus done, notes, and the coach's reply field. */
export function CoachAthleteExecution({ athleteId }: { athleteId: string }) {
  const modules = useModules();
  const enabled = modules?.includes("coach") ?? false;
  const [source, setSource] = useState<ExecutionSource | null | undefined>(undefined);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void coachExecutionSource(athleteId).then((s) => { if (alive) setSource(s); }, () => { if (alive) setSource(null); });
    return () => { alive = false; };
  }, [enabled, athleteId]);

  if (modules !== null && !enabled) return <Notice>{t("strength.athletes.moduleOff")}</Notice>;
  if (!enabled || source === undefined) return <p className="text-md text-muted">{t("strength.athletes.loading")}</p>;
  if (source === null) return <Notice>{t("strength.athletes.noAccess")}</Notice>;
  return <StrengthExecution source={source} editorHref={null} />;
}
