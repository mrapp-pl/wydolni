"use client";

import { useEffect, useState } from "react";
import { countAwaitingReply } from "@wydolni/core/strength-execution";
import { isModuleOn } from "@wydolni/core/app-modules";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { readCoachSeenNotes } from "@/lib/strength-coach-seen";
import { useModules, useModulesReady } from "@/lib/modules";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { Notice } from "@/components/ui/Notice";
import { StrengthEditor } from "./StrengthEditor";
import { StrengthExecution, type ExecutionSource } from "./StrengthExecution";
import { canEditAthletePlan, coachEditorScope, coachExecutionSource, loadAthleteLogs, loadCoachAthletes, type CoachAthletesState } from "./coachAccess";
import type { EditorScope } from "./editorSource";

export const ATHLETES_HREF = "/app/trener/podopieczni";

/** Hook for the coach panel: does the coach have at least one active strength link? Null until known. */
export function useHasStrengthAthletes(): boolean | null {
  const modules = useModules();
  const enabled = isModuleOn(modules, "coach");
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
  const ready = useModulesReady();
  const enabled = isModuleOn(modules, "coach");
  const [state, setState] = useState<CoachAthletesState | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void loadCoachAthletes().then((s) => { if (alive) setState(s); }, () => { if (alive) setState({ kind: "error" }); });
    return () => { alive = false; };
  }, [enabled, tick]);

  if (ready && !enabled) return <Notice>{t("strength.athletes.moduleOff")}</Notice>;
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
              <div className="flex flex-wrap gap-2">
                <Badge tone={a.canEditPlan ? "ok" : "muted"}>{a.canEditPlan ? t("strength.athletes.canEdit") : t("strength.athletes.readOnly")}</Badge>
                <NewNotesBadge athleteId={a.athleteId} />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {a.canEditPlan ? <ButtonLink variant="secondary" href={`${ATHLETES_HREF}/${a.athleteId}/plan`}>{t("strength.athletes.editPlan")}</ButtonLink> : null}
              <ButtonLink href={`${ATHLETES_HREF}/${a.athleteId}/silownia`}>{t("strength.athletes.open")}</ButtonLink>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}

/** Count of the athlete's notes and skip reasons with no reply that the coach has not opened on this device. */
export function NewNotesBadge({ athleteId }: { athleteId: string }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let alive = true;
    void loadAthleteLogs(athleteId).then((logs) => {
      if (alive && logs) setCount(countAwaitingReply(logs, readCoachSeenNotes()));
    }, () => undefined);
    return () => { alive = false; };
  }, [athleteId]);
  return count > 0 ? <Badge tone="accent">{tp("strength.athletes.newNotes", count)}</Badge> : null;
}

/** Execution view of one linked athlete: plan versus done, notes, and the coach's reply field. */
export function CoachAthleteExecution({ athleteId }: { athleteId: string }) {
  const modules = useModules();
  const ready = useModulesReady();
  const enabled = isModuleOn(modules, "coach");
  const [source, setSource] = useState<ExecutionSource | null | undefined>(undefined);
  const [canEdit, setCanEdit] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void coachExecutionSource(athleteId).then((s) => { if (alive) setSource(s); }, () => { if (alive) setSource(null); });
    void canEditAthletePlan(athleteId).then((v) => { if (alive) setCanEdit(v); }, () => undefined);
    return () => { alive = false; };
  }, [enabled, athleteId]);

  if (ready && !enabled) return <Notice>{t("strength.athletes.moduleOff")}</Notice>;
  if (!enabled || source === undefined) return <p className="text-md text-muted">{t("strength.athletes.loading")}</p>;
  if (source === null) return <Notice>{t("strength.athletes.noAccess")}</Notice>;
  return <StrengthExecution source={source} editorHref={canEdit ? `${ATHLETES_HREF}/${athleteId}/plan` : null} trackSeen />;
}

/** Plan editor of one linked athlete. Only with `strength_write`; a read-only link gets a hint and no editor. */
export function CoachAthleteEditor({ athleteId }: { athleteId: string }) {
  const modules = useModules();
  const ready = useModulesReady();
  const enabled = isModuleOn(modules, "coach");
  const [state, setState] = useState<{ kind: "read-only" } | { kind: "no-access" } | { kind: "ok"; scope: EditorScope } | null>(null);
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    void (async () => {
      const canEdit = await canEditAthletePlan(athleteId);
      if (!canEdit) {
        // No link at all and a read-only link both land here; the list tells them apart.
        const list = await loadCoachAthletes();
        const linked = list.kind === "ok" && list.athletes.some((a) => a.athleteId === athleteId);
        return linked ? ({ kind: "read-only" } as const) : ({ kind: "no-access" } as const);
      }
      const scope = await coachEditorScope(athleteId);
      return scope ? ({ kind: "ok", scope } as const) : ({ kind: "no-access" } as const);
    })().then(
      (s) => { if (alive) setState(s); },
      () => { if (alive) setState({ kind: "no-access" }); },
    );
    return () => { alive = false; };
  }, [enabled, athleteId]);

  if (ready && !enabled) return <Notice>{t("strength.athletes.moduleOff")}</Notice>;
  if (!enabled || state === null) return <p className="text-md text-muted">{t("strength.athletes.loading")}</p>;
  if (state.kind === "no-access") return <Notice>{t("strength.athletes.noAccess")}</Notice>;
  if (state.kind === "read-only") {
    return (
      <div className="flex flex-col gap-3">
        <Notice>{t("strength.athletes.readOnlyHint")}</Notice>
        <div><ButtonLink href={`${ATHLETES_HREF}/${athleteId}/silownia`}>{t("strength.athletes.open")}</ButtonLink></div>
      </div>
    );
  }
  return <StrengthEditor scope={state.scope} />;
}
