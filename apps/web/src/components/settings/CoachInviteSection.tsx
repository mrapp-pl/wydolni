"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { warsawLocalDate } from "@wydolni/core/activity-model";
import { formatDayLabel } from "@wydolni/core/calendar";
import { coachInvitePath, coachLinkRevocable, STRENGTH_COACH_ATHLETE_CONSENT } from "@wydolni/core/strength-coach-invite";
import {
  createStrengthCoachInviteRepo,
  type AthleteCoachLink,
  type CreateInviteError,
  type StrengthCoachInviteRepo,
} from "@wydolni/data/strength-coach-invite";
import { t } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CopyCodeButton } from "@/components/ui/CopyCodeButton";
import { Field } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { siteOrigin, useAccount } from "@/lib/account";
import { loadBrowserClient } from "@/lib/supabase/client-lazy";
import { coachInvitesEnabled } from "@/lib/supabase/config";
import { coachInviteEmail } from "./coach-invite-schema";

const dateLabel = (iso: string) => formatDayLabel(warsawLocalDate(iso), "dateLong");

function stateLabel(link: AthleteCoachLink): string {
  if (link.state === "active") return t("coachInvite.settings.state.active", { date: dateLabel(link.acceptedAt ?? link.createdAt) });
  if (link.state === "pending") return t("coachInvite.settings.state.pending", { date: link.expiresAt ? dateLabel(link.expiresAt) : "" });
  return t(`coachInvite.settings.state.${link.state}`);
}

/** Karta „Trener” w Ustawieniach. Ukryta, dopóki właściciel nie włączy flagi (fail-closed). */
export function CoachInviteSection() {
  if (!coachInvitesEnabled()) return null;
  return <CoachInviteGate />;
}

function CoachInviteGate() {
  const account = useAccount();
  const [repo, setRepo] = useState<StrengthCoachInviteRepo | null>(null);
  useEffect(() => {
    if (account.status !== "signedIn") return;
    let alive = true;
    loadBrowserClient().then(
      (client) => {
        if (alive && client) setRepo(createStrengthCoachInviteRepo(client));
      },
      () => undefined,
    );
    return () => {
      alive = false;
    };
  }, [account.status]);

  if (account.status === "disabled") return null;
  if (account.status === "signedOut") {
    return (
      <CoachCard>
        <p className="text-md text-ink">{t("coachInvite.settings.signedOut")}</p>
        <div>
          <ButtonLink href={`/logowanie?dalej=${encodeURIComponent("/app/ustawienia")}`} variant="secondary">
            {t("coachInvite.settings.signIn")}
          </ButtonLink>
        </div>
      </CoachCard>
    );
  }
  if (!repo) {
    return (
      <CoachCard>
        <p className="text-sm text-muted">
          {t("coachInvite.settings.loading")}
        </p>
      </CoachCard>
    );
  }
  return <CoachInvitePanel repo={repo} origin={siteOrigin()} />;
}

function CoachCard({ children }: { children: React.ReactNode }) {
  return (
    <Card aria-labelledby="settings-coach" className="flex flex-col gap-4">
      <div id="settings-coach">
        <SectionTitle>{t("coachInvite.settings.title")}</SectionTitle>
      </div>
      <p className="text-sm text-muted">{t("coachInvite.settings.lead")}</p>
      {children}
    </Card>
  );
}

type FormError = CreateInviteError | "consent" | null;

/** Formularz zaproszenia, link do skopiowania i lista linków. `now` tylko do testów. */
export function CoachInvitePanel({ repo, origin, now }: { repo: StrengthCoachInviteRepo; origin: string; now?: () => Date }) {
  const boxId = useId();
  const errorId = useId();
  const [email, setEmail] = useState("");
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<FormError>(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [links, setLinks] = useState<AthleteCoachLink[] | null>(null);
  const [listError, setListError] = useState<"list" | "revoke" | null>(null);
  const [revokedNote, setRevokedNote] = useState(false);
  // Fokus po akcjach, które usuwają aktywny przycisk: na link (po utworzeniu) i na nagłówek listy (po cofnięciu).
  const linkRef = useRef<HTMLInputElement>(null);
  const listHeadingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (link) linkRef.current?.focus();
  }, [link]);

  // Lista: wczytanie przy wejściu i po każdej zmianie (`version`); wynik tylko z odpowiedzi serwera (callback).
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    let alive = true;
    repo.listLinks((now ?? (() => new Date()))()).then(
      (result) => {
        if (!alive) return;
        setLinks(result.ok ? result.links : []);
        if (!result.ok) setListError("list");
      },
      () => {
        if (alive) setListError("list");
      },
    );
    return () => {
      alive = false;
    };
  }, [repo, now, version]);

  const submit = async () => {
    const parsed = coachInviteEmail.safeParse(email);
    if (!parsed.success) return setError("invalid_email");
    if (!checked) return setError("consent");
    setBusy(true);
    const result = await repo.createInvite(parsed.data);
    setBusy(false);
    if (!result.ok) return setError(result.reason);
    setLink(`${origin}${coachInvitePath(result.token)}`);
    setEmail("");
    setChecked(false);
    setError(null);
    reload();
  };

  const revoke = async (id: string) => {
    setListError(null);
    setRevokedNote(false);
    const result = await repo.revoke(id);
    if (!result.ok) return setListError("revoke");
    setRevokedNote(true);
    listHeadingRef.current?.focus();
    reload();
  };

  return (
    <CoachCard>
      {link ? (
        <div className="flex flex-col gap-3">
          <Notice tone="ok" title={t("coachInvite.settings.linkTitle")}>
            {t("coachInvite.settings.linkHint")}
          </Notice>
          <input
            ref={linkRef}
            readOnly
            aria-label={t("coachInvite.settings.linkTitle")}
            value={link}
            onFocus={(e) => e.currentTarget.select()}
            className="min-h-11 w-full rounded-md border border-line bg-surface px-3 font-mono text-sm text-ink"
          />
          <div className="flex flex-wrap items-center gap-3">
            <CopyCodeButton code={link} label={t("coachInvite.settings.copy")} copied={t("coachInvite.settings.copied")} failed={t("coachInvite.settings.copyFailed")} />
            <Button variant="ghost" onClick={() => setLink(null)}>
              {t("coachInvite.settings.another")}
            </Button>
          </div>
        </div>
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
            label={t("coachInvite.settings.emailLabel")}
            hint={t("coachInvite.settings.emailHint")}
            type="email"
            autoComplete="off"
            inputMode="email"
            marker="required"
            value={email}
            maxLength={254}
            error={error === "invalid_email" || error === "self" ? t(`coachInvite.settings.error.${error}`) : undefined}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
          />
          <div className="flex flex-col gap-2 rounded-md border border-line bg-zebra p-3">
            <p className="text-sm font-medium text-ink">{t("coachInvite.settings.consentTitle")}</p>
            <p className="text-md text-ink">{STRENGTH_COACH_ATHLETE_CONSENT.text}</p>
            {/* Pole domyślnie puste; link pojawia się dopiero po zaznaczeniu (§4a). */}
            <label htmlFor={boxId} className="flex min-h-10 pointer-coarse:min-h-11 items-start gap-3 text-md font-medium text-ink">
              <input
                id={boxId}
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]"
                checked={checked}
                aria-invalid={error === "consent" ? true : undefined}
                aria-describedby={error === "consent" ? errorId : undefined}
                onChange={(e) => {
                  setChecked(e.target.checked);
                  setError(null);
                }}
              />
              <span>{STRENGTH_COACH_ATHLETE_CONSENT.checkbox}</span>
            </label>
            {error === "consent" ? (
              <p id={errorId} role="alert" className="pl-8 text-sm text-bad">
                {t("coachInvite.settings.error.consent")}
              </p>
            ) : null}
          </div>
          {error === "too_many" || error === "not_allowed" || error === "failed" ? <Notice tone="bad">{t(`coachInvite.settings.error.${error}`)}</Notice> : null}
          <div>
            <Button type="submit" loading={busy}>
              {t("coachInvite.settings.submit")}
            </Button>
          </div>
        </form>
      )}

      <div className="flex flex-col gap-2 border-t border-line pt-4">
        <h3 ref={listHeadingRef} tabIndex={-1} className="text-md font-semibold text-ink outline-none">
          {t("coachInvite.settings.listTitle")}
        </h3>
        <p role="status" className="text-sm text-muted empty:hidden">
          {links === null ? t("coachInvite.settings.loading") : revokedNote ? t("coachInvite.settings.revoked") : ""}
        </p>
        {listError ? <Notice tone="bad">{t(`coachInvite.settings.error.${listError}`)}</Notice> : null}
        {links !== null && links.length === 0 && !listError ? <p className="text-sm text-muted">{t("coachInvite.settings.empty")}</p> : null}
        {links !== null && links.length > 0 ? (
          <ul className="flex flex-col">
            {links.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3 first:border-t-0">
                <span className="flex min-w-0 flex-col">
                  <span className="break-all text-md font-medium text-ink">{item.email}</span>
                  <span className="text-sm text-muted">
                    {stateLabel(item)}
                    {item.state === "active" && item.canEdit ? ` · ${t("coachInvite.settings.canEdit")}` : ""}
                  </span>
                </span>
                {coachLinkRevocable(item.state) ? (
                  <Button variant="secondary" size="sm" onClick={() => void revoke(item.id)} aria-label={`${t("coachInvite.settings.revoke")}: ${item.email}`}>
                    {t("coachInvite.settings.revoke")}
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </CoachCard>
  );
}
