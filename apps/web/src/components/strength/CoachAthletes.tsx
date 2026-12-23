"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { isModuleOn } from "@wydolni/core/app-modules";
import { countAwaitingReply } from "@wydolni/core/strength-execution";
import type { StrengthAthleteLink } from "@wydolni/data/strength-coach";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { readCoachSeenNotes } from "@/lib/strength-coach-seen";
import { useModules } from "@/lib/modules";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { athleteHref } from "@/components/coach/sections";
import { Loading } from "@/components/plan/ui";
import { StrengthEditor } from "./StrengthEditor";
import { StrengthExecution, type ExecutionSource } from "./StrengthExecution";
import { coachEditorScope, coachExecutionSource, loadAthleteLogs, loadCoachAthletes } from "./coachAccess";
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

type LinkState = { kind: "loading" } | { kind: "error" } | { kind: "no-access" } | { kind: "ok"; link: StrengthAthleteLink };

/** The active strength link to one athlete. The link decides, not the coach's own module choice (that one only shapes the menu). */
function useStrengthLink(athleteId: string): { state: LinkState; retry: () => void } {
  const [state, setState] = useState<LinkState>({ kind: "loading" });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    void loadCoachAthletes().then(
      (list) => {
        if (!alive) return;
        if (list.kind === "error") return setState({ kind: "error" });
        const link = list.kind === "ok" ? list.athletes.find((a) => a.athleteId === athleteId) : undefined;
        setState(link ? { kind: "ok", link } : { kind: "no-access" });
      },
      () => { if (alive) setState({ kind: "error" }); },
    );
    return () => { alive = false; };
  }, [athleteId, tick]);
  return { state, retry: () => { setState({ kind: "loading" }); setTick((n) => n + 1); } };
}

/** Whose plan this is, with the way back to that athlete (not to the whole list). */
function AthleteHeading({ link }: { link: StrengthAthleteLink }) {
  const name = link.displayName || t("coachHub.list.unnamed");
  return (
    <h2 className="text-xl font-semibold text-ink">
      <Link href={athleteHref(link.athleteId, "strength")} aria-label={t("coachHub.strength.backLabel", { name })} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">
        {name}
      </Link>
    </h2>
  );
}

/** Heading and the strength screen of one linked athlete; every state without access ends in words, not in a blank page. */
function WithStrengthLink({ athleteId, children }: { athleteId: string; children: (link: StrengthAthleteLink) => ReactNode }) {
  const { state, retry } = useStrengthLink(athleteId);
  if (state.kind === "loading" || state.kind === "error") return <Loading text={t("strength.athletes.loading")} error={state.kind === "error"} onRetry={retry} />;
  if (state.kind === "no-access") return <Notice>{t("strength.athletes.noAccess")}</Notice>;
  return (
    <>
      <AthleteHeading link={state.link} />
      {children(state.link)}
    </>
  );
}

/** What the screen needs for this athlete (undefined while it loads, null = no session). */
function useScoped<T>(load: (athleteId: string) => Promise<T | null>, athleteId: string): T | null | undefined {
  const [value, setValue] = useState<T | null | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    void load(athleteId).then((v) => { if (alive) setValue(v); }, () => { if (alive) setValue(null); });
    return () => { alive = false; };
  }, [load, athleteId]);
  return value;
}

function Execution({ link }: { link: StrengthAthleteLink }) {
  const source = useScoped<ExecutionSource>(coachExecutionSource, link.athleteId);
  if (source === undefined) return <p className="text-md text-muted">{t("strength.athletes.loading")}</p>;
  if (source === null) return <Notice>{t("strength.athletes.noAccess")}</Notice>;
  return <StrengthExecution source={source} editorHref={link.canEditPlan ? `${ATHLETES_HREF}/${link.athleteId}/plan` : null} trackSeen />;
}

function Editor({ link }: { link: StrengthAthleteLink }) {
  const scope = useScoped<EditorScope>(coachEditorScope, link.athleteId);
  if (scope === undefined) return <p className="text-md text-muted">{t("strength.athletes.loading")}</p>;
  if (scope === null) return <Notice>{t("strength.athletes.noAccess")}</Notice>;
  return <StrengthEditor scope={scope} />;
}

/** Execution view of one linked athlete: plan versus done, notes, and the coach's reply field. */
export function CoachAthleteExecution({ athleteId }: { athleteId: string }) {
  return <WithStrengthLink athleteId={athleteId}>{(link) => <Execution link={link} />}</WithStrengthLink>;
}

/** Plan editor of one linked athlete. Only with `strength_write`; a read-only link gets a hint and no editor. */
export function CoachAthleteEditor({ athleteId }: { athleteId: string }) {
  return (
    <WithStrengthLink athleteId={athleteId}>
      {(link) =>
        link.canEditPlan ? (
          <Editor link={link} />
        ) : (
          <div className="flex flex-col gap-3">
            <Notice>{t("strength.athletes.readOnlyHint")}</Notice>
            <div><ButtonLink href={`${ATHLETES_HREF}/${athleteId}/silownia`}>{t("strength.athletes.open")}</ButtonLink></div>
          </div>
        )
      }
    </WithStrengthLink>
  );
}
