"use client";

// „Zaproś podopiecznego” na /app/trener/podopieczni: trener wpisuje adres, potwierdza warunki (TRN-WARUNKI-002)
// i dostaje link do skopiowania. Proponuje pełny zakres, a o wpisywanie stref prosi osobno (domyślnie nie) — podopieczny przy przyjęciu wybiera, co udostępni,
// i wyraża zgodę. Samodzielny komponent (strona tylko go renderuje), ukryty bez flagi NEXT_PUBLIC_COACH_INVITES_ENABLED.

import { useCallback, useEffect, useId, useState } from "react";
import { warsawLocalDate } from "@wydolni/core/activity-model";
import { formatDayLabel } from "@wydolni/core/calendar";
import { COACH_TERMS, DEFAULT_COACH_SCOPE_GROUPS } from "@wydolni/core/coach-invite";
import { coachInvitePath } from "@wydolni/core/strength-coach-invite";
import { createCoachInviteRepo, type CoachInviteRepo, type CoachSentInvite, type InviteCreateError } from "@wydolni/data/coach-invite";
import { t } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { coachInviteEmail } from "@/components/settings/coach-invite-schema";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Field } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { siteOrigin, useAccount } from "@/lib/account";
import { loadBrowserClient } from "@/lib/supabase/client-lazy";
import { coachInvitesEnabled } from "@/lib/supabase/config";
import { ConfirmText, InviteLinkBox } from "./parts";

export function InviteAthleteCard() {
  if (!coachInvitesEnabled()) return null;
  return <InviteAthleteGate />;
}

function InviteAthleteGate() {
  const account = useAccount();
  const [repo, setRepo] = useState<CoachInviteRepo | null>(null);
  useEffect(() => {
    if (account.status !== "signedIn") return;
    let alive = true;
    loadBrowserClient().then(
      (client) => {
        if (alive && client) setRepo(createCoachInviteRepo(client));
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [account.status]);
  return repo ? <InviteAthletePanel repo={repo} origin={siteOrigin()} /> : null;
}

type FormError = InviteCreateError | "terms" | null;

/** Formularz, link i lista oczekujących zaproszeń. `now` tylko do testów. */
export function InviteAthletePanel({ repo, origin, now }: { repo: CoachInviteRepo; origin: string; now?: () => Date }) {
  const [email, setEmail] = useState("");
  const [checked, setChecked] = useState(false);
  const [askZonesWrite, setAskZonesWrite] = useState(false);
  const zonesWriteId = useId();
  const [error, setError] = useState<FormError>(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [sent, setSent] = useState<CoachSentInvite[]>([]);
  const [note, setNote] = useState<"revoked" | "revokeFailed" | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let alive = true;
    repo.listSentAsCoach((now ?? (() => new Date()))()).then(
      (result) => {
        if (alive) setSent(result.ok ? result.items : []);
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [repo, now, version]);

  const submit = async () => {
    const parsed = coachInviteEmail.safeParse(email);
    if (!parsed.success) return setError("invalid_email");
    if (!checked) return setError("terms");
    setBusy(true);
    const result = await repo.inviteAthlete(parsed.data, askZonesWrite ? [...DEFAULT_COACH_SCOPE_GROUPS, "zonesWrite"] : DEFAULT_COACH_SCOPE_GROUPS);
    setBusy(false);
    if (!result.ok) return setError(result.reason === "consent" || result.reason === "scope" ? "failed" : result.reason);
    setLink(`${origin}${coachInvitePath(result.token)}`);
    setEmail("");
    setChecked(false);
    setAskZonesWrite(false);
    setError(null);
    reload();
  };

  const revoke = async (id: string) => {
    setNote(null);
    const result = await repo.revoke(id);
    setNote(result.ok ? "revoked" : "revokeFailed");
    reload();
  };

  return (
    <Card aria-labelledby="invite-athlete" className="flex flex-col gap-4">
      <div id="invite-athlete">
        <SectionTitle>{t("coachInvite.coach.title")}</SectionTitle>
      </div>
      <p className="text-sm text-muted">{t("coachInvite.coach.lead")}</p>
      {link ? (
        <InviteLinkBox title={t("coachInvite.coach.linkTitle")} link={link} another={t("coachInvite.coach.another")} onAnother={() => setLink(null)} />
      ) : (
        <form
          className="flex flex-col gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void submit();
          }}
        >
          <Field
            label={t("coachInvite.coach.emailLabel")}
            hint={t("coachInvite.coach.emailHint")}
            type="email"
            autoComplete="off"
            inputMode="email"
            marker="required"
            value={email}
            maxLength={254}
            error={error === "invalid_email" || error === "self" ? t(`coachInvite.coach.error.${error}`) : undefined}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
          />
          <div>
            <label htmlFor={zonesWriteId} className="flex min-h-10 pointer-coarse:min-h-11 items-center gap-3 text-md text-ink">
              <input
                id={zonesWriteId}
                type="checkbox"
                className="size-5 shrink-0 accent-[var(--accent)]"
                checked={askZonesWrite}
                aria-describedby={`${zonesWriteId}-hint`}
                onChange={(e) => setAskZonesWrite(e.target.checked)}
              />
              <span>{t("coachInvite.coach.zonesWriteLabel")}</span>
            </label>
            <p id={`${zonesWriteId}-hint`} className="pl-8 text-sm text-muted">
              {t("coachInvite.coach.zonesWriteHint")}
            </p>
          </div>
          <ConfirmText
            title={t("coachInvite.coach.termsTitle")}
            text={COACH_TERMS.text}
            checkbox={COACH_TERMS.checkbox}
            checked={checked}
            error={error === "terms" ? t("coachInvite.coach.error.terms") : undefined}
            onChange={(value) => {
              setChecked(value);
              setError(null);
            }}
          />
          {error === "too_many" || error === "not_allowed" || error === "failed" ? <Notice tone="bad">{t(`coachInvite.coach.error.${error}`)}</Notice> : null}
          <div>
            <Button type="submit" loading={busy}>
              {t("coachInvite.coach.submit")}
            </Button>
          </div>
        </form>
      )}
      <p role="status" className="text-sm text-muted empty:hidden">
        {note === "revoked" ? t("coachInvite.coach.revoked") : ""}
      </p>
      {note === "revokeFailed" ? <Notice tone="bad">{t("coachInvite.coach.error.revoke")}</Notice> : null}
      {sent.length > 0 ? (
        <div className="flex flex-col gap-2 border-t border-line pt-4">
          <h3 className="text-md font-semibold text-ink">{t("coachInvite.coach.pendingTitle")}</h3>
          <ul className="flex flex-col">
            {sent.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3 first:border-t-0">
                <span className="flex min-w-0 flex-col">
                  <span className="break-all text-md font-medium text-ink">{item.email}</span>
                  {item.expiresAt ? (
                    <span className="text-sm text-muted">
                      {t("coachInvite.coach.pendingUntil", { date: formatDayLabel(warsawLocalDate(item.expiresAt), "dateLong") })}
                    </span>
                  ) : null}
                </span>
                <Button variant="secondary" size="sm" onClick={() => void revoke(item.id)} aria-label={`${t("coachInvite.coach.revoke")}: ${item.email}`}>
                  {t("coachInvite.coach.revoke")}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}
