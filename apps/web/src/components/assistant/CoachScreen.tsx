"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { athleteAiAllowed } from "@wydolni/assistant/context";
import { ageInYear } from "@wydolni/core/athlete";
import { todayLocal } from "@wydolni/core/calendar";
import { createCoachRepo, type AthleteInput, type CoachAthlete } from "@wydolni/data/coach";
import { t, tp } from "@wydolni/ui-tokens/i18n";
import { dayLabel, fmt } from "@/components/nutrition/format";

import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Icon } from "@/components/ui/Icon";
import { SectionTitle } from "@/components/ui/SectionTitle";
import { getStore } from "@/lib/data";
import { AiWorkspace } from "./AiWorkspace";
import { OwnerOnly } from "./AssistantScreen";
import { ATHLETES_HREF, useHasStrengthAthletes } from "@/components/strength/CoachAthletes";
import { AthleteForm } from "./AthleteForm";
import { H1_CLASS } from "@/components/ui/layout";
import { Notice } from "@/components/ui/Notice";

// Panel trenera: lista kart podopiecznych i karta z rozmowami. Karty zakłada i wypełnia trener; do AI trafia
// tylko to, co jest na karcie i w rozmowie — i tylko po odnotowaniu zgody podopiecznego.

/** Krótkie fakty z karty: wiek, masa, wzrost, tętna. */
function facts(athlete: CoachAthlete, year: number): string[] {
  return [
    athlete.birth_year !== null ? tp("assistant.coach.facts.age", ageInYear(athlete.birth_year, year)) : null,
    athlete.weight_kg !== null ? t("assistant.coach.facts.weight", { value: fmt(athlete.weight_kg) }) : null,
    athlete.height_cm !== null ? t("assistant.coach.facts.height", { value: athlete.height_cm }) : null,
    athlete.hrmax !== null ? t("assistant.coach.facts.hrmax", { value: athlete.hrmax }) : null,
    athlete.lthr !== null ? t("assistant.coach.facts.lthr", { value: athlete.lthr }) : null,
  ].filter((fact): fact is string => fact !== null);
}

const thisYear = () => Number(todayLocal().slice(0, 4));

function AthleteRow({ athlete, sessions }: { athlete: CoachAthlete; sessions: number }) {
  const line = [...facts(athlete, thisYear()).slice(0, 2), athlete.goal].filter(Boolean).join(" · ");
  return (
    <li className="border-t border-line first:border-t-0">
      <Link
        href={`/app/trener/${athlete.id}`}
        aria-label={t("assistant.coach.open", { name: athlete.name })}
        className="flex min-h-14 items-center gap-3 px-4 py-2 hover:bg-zebra sm:px-5"
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-md font-semibold text-ink">{athlete.name}</span>
          {line ? <span className="truncate text-sm text-muted">{line}</span> : null}
        </span>
        {!athleteAiAllowed(athlete) ? (
          <Badge tone="warn" size="xs" className="hidden sm:inline-flex">
            {t("assistant.coach.noConsentBadge")}
          </Badge>
        ) : null}
        <span className="shrink-0 font-numeric text-sm text-muted">{tp("assistant.coach.sessionsCount", sessions)}</span>
        <Icon name="chevronRight" size={18} className="shrink-0 text-muted" />
      </Link>
    </li>
  );
}

export function CoachScreen() {
  return (
    <OwnerOnly>
      <CoachList />
    </OwnerOnly>
  );
}

function CoachList() {
  const repo = useMemo(() => createCoachRepo(getStore()), []);
  const router = useRouter();
  const [data, setData] = useState<{ athletes: CoachAthlete[]; counts: Map<string, number> } | null>(null);
  const hasAthletes = useHasStrengthAthletes() === true;
  const [adding, setAdding] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    Promise.all([repo.listAthletes(), repo.sessions.list()]).then(
      ([athletes, sessions]) => {
        if (!alive) return;
        const counts = new Map<string, number>();
        for (const session of sessions) if (session.athlete_id) counts.set(session.athlete_id, (counts.get(session.athlete_id) ?? 0) + 1);
        setData({ athletes, counts });
      },
      () => {
        if (alive) setFailed(true);
      },
    );
    return () => {
      alive = false;
    };
  }, [repo]);

  async function add(input: AthleteInput) {
    const created = await repo.addAthlete(input);
    router.push(`/app/trener/${created.id}`);
  }

  if (failed) {
    return (
      <Notice tone="bad">
        {t("assistant.loadFailed")}
      </Notice>
    );
  }
  if (data === null) return <p className="text-md text-muted">{t("assistant.loading")}</p>;
  const active = data.athletes.filter((athlete) => !athlete.archived);
  const archived = data.athletes.filter((athlete) => athlete.archived);

  return (
    <>
      <Card>
        <SectionTitle note={t("strength.coach.entryLead")}>{t("strength.coach.entryTitle")}</SectionTitle>
        <div className="mt-3 flex flex-wrap gap-2">
          <ButtonLink variant="secondary" href="/app/trener/silowy">{t("strength.coach.entryAction")}</ButtonLink>
          <ButtonLink variant="secondary" href="/app/trener/silowy/wykonanie">{t("strength.execution.entryAction")}</ButtonLink>
          {hasAthletes ? <ButtonLink variant="secondary" href={ATHLETES_HREF}>{t("strength.athletes.entryAction")}</ButtonLink> : null}
        </div>
      </Card>
      {adding ? (
        <Card>
          <AthleteForm onSave={add} onCancel={() => setAdding(false)} />
        </Card>
      ) : (
        <div>
          <Button onClick={() => setAdding(true)}>
            <Icon name="plus" size={18} />
            {t("assistant.coach.add")}
          </Button>
        </div>
      )}
      {data.athletes.length === 0 ? (
        adding ? null : (
          <Card>
            <EmptyState icon="coach" text={t("assistant.coach.empty")} />
          </Card>
        )
      ) : (
        <>
          {active.length ? (
            <Card className="!p-0">
              <ul>
                {active.map((athlete) => (
                  <AthleteRow key={athlete.id} athlete={athlete} sessions={data.counts.get(athlete.id) ?? 0} />
                ))}
              </ul>
            </Card>
          ) : null}
          {archived.length ? (
            <section className="flex flex-col gap-2">
              <h2 className="text-sm font-semibold text-muted">{t("assistant.coach.archived")}</h2>
              <Card className="!p-0">
                <ul>
                  {archived.map((athlete) => (
                    <AthleteRow key={athlete.id} athlete={athlete} sessions={data.counts.get(athlete.id) ?? 0} />
                  ))}
                </ul>
              </Card>
            </section>
          ) : null}
        </>
      )}
    </>
  );
}

export function AthleteScreen({ id }: { id: string }) {
  return (
    <OwnerOnly>
      <AthleteCard id={id} />
    </OwnerOnly>
  );
}

function AthleteCard({ id }: { id: string }) {
  const repo = useMemo(() => createCoachRepo(getStore()), []);
  const router = useRouter();
  const [athlete, setAthlete] = useState<CoachAthlete | null | undefined>(undefined);
  const [editing, setEditing] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);

  useEffect(() => {
    let alive = true;
    void repo.getAthlete(id).then(
      (row) => {
        if (alive) setAthlete(row);
      },
      () => {
        if (alive) setAthlete(null);
      },
    );
    return () => {
      alive = false;
    };
  }, [repo, id]);

  const back = (
    <Link href="/app/trener" className="-my-2 flex min-h-10 w-fit items-center gap-1 text-sm font-medium text-muted hover:text-ink pointer-coarse:min-h-11">
      <Icon name="arrowLeft" size={18} />
      {t("assistant.coach.back")}
    </Link>
  );

  if (athlete === undefined) return <p className="text-md text-muted">{t("assistant.loading")}</p>;
  if (athlete === null) {
    return (
      <>
        {back}
        <Notice>{t("assistant.coach.notFound")}</Notice>
      </>
    );
  }

  const update = async (patch: Parameters<typeof repo.updateAthlete>[1]) => setAthlete(await repo.updateAthlete(athlete.id, patch));

  async function remove(current: CoachAthlete) {
    await repo.removeAthlete(current.id);
    router.push("/app/trener");
  }

  const chips = facts(athlete, thisYear());
  const allowed = athleteAiAllowed(athlete);

  return (
    <>
      {back}
      <Card className="flex flex-col gap-3">
        {editing ? (
          <AthleteForm
            athlete={athlete}
            onSave={async (input) => {
              await update(input);
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
              <div className="flex min-w-0 flex-col gap-1">
                <h1 className={H1_CLASS}>{athlete.name}</h1>
                {chips.length ? (
                  <ul className="flex flex-wrap gap-x-3 gap-y-1 font-numeric text-sm text-muted">
                    {chips.map((chip) => (
                      <li key={chip}>{chip}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
              <div className="flex flex-wrap gap-1">
                <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
                  {t("assistant.coach.edit")}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => void update({ archived: !athlete.archived })}>
                  {athlete.archived ? t("assistant.coach.restore") : t("assistant.coach.archive")}
                </Button>
                <Button variant="danger" size="sm" onClick={() => setConfirmingRemove(true)}>
                  {t("assistant.coach.remove")}
                </Button>
              </div>
            </div>
            {athlete.goal ? (
              <p className="text-md text-ink">
                <span className="font-semibold">{t("assistant.coach.form.goal")}: </span>
                {athlete.goal}
              </p>
            ) : null}
            {athlete.notes ? <p className="max-w-prose text-sm whitespace-pre-wrap text-muted">{athlete.notes}</p> : null}
          </>
        )}

        <div className="flex flex-col gap-2 border-t border-line pt-3">
          {allowed ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-2 text-sm text-muted">
                <Icon name="check" size={18} className="text-ok" />
                {t("assistant.coach.consent.granted", { date: dayLabel(athlete.ai_consent_on ?? todayLocal(), { day: "numeric", month: "long", year: "numeric" }) })}
              </p>
              <Button variant="ghost" size="sm" onClick={() => void update({ ai_consent_on: null })}>
                {t("assistant.coach.consent.withdraw")}
              </Button>
            </div>
          ) : (
            <>
              <h2 className="text-sm font-semibold text-ink">{t("assistant.coach.consent.title")}</h2>
              <label className="flex min-h-10 pointer-coarse:min-h-11 items-start gap-2 text-sm text-ink">
                <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-[var(--color-accent)]" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} />
                <span>{t("assistant.coach.consent.text")}</span>
              </label>
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!agreed}
                  onClick={() => {
                    setAgreed(false);
                    void update({ ai_consent_on: todayLocal() });
                  }}
                >
                  {t("assistant.coach.consent.record")}
                </Button>
              </div>
            </>
          )}
        </div>
      </Card>

      <ConfirmDialog
        open={confirmingRemove}
        message={t("assistant.coach.removeConfirm", { name: athlete.name })}
        onCancel={() => setConfirmingRemove(false)}
        onConfirm={() => {
          setConfirmingRemove(false);
          void remove(athlete);
        }}
      />

      <AiWorkspace athlete={athlete} />
    </>
  );
}
