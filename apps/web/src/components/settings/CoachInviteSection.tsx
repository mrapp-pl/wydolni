"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { warsawLocalDate } from "@wydolni/core/activity-model";
import { formatDayLabel } from "@wydolni/core/calendar";
import { ALL_COACH_SCOPE_GROUPS, COACH_ZONES_WRITE_CONSENT, coachSharingConsent, DEFAULT_COACH_SCOPE_GROUPS, type CoachScopeGroup } from "@wydolni/core/coach-invite";
import { coachInvitePath, coachLinkRevocable } from "@wydolni/core/strength-coach-invite";
import { createCoachInviteRepo, type AthleteSideLink, type CoachInviteRepo, type InviteCreateError } from "@wydolni/data/coach-invite";
import { t } from "@wydolni/ui-tokens/i18n";
import { NameHint } from "@/components/coach-invite/NameHint";
import { ConfirmText, InviteLinkBox, ScopeChecklist, scopeSummary } from "@/components/coach-invite/parts";
import { SectionTitle } from "@/components/plan/ui";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import { siteOrigin, useAccount } from "@/lib/account";
import { ATHLETES_HREF } from "@/lib/navigation";
import { loadBrowserClient } from "@/lib/supabase/client-lazy";
import { coachInvitesEnabled } from "@/lib/supabase/config";
import { coachInviteEmail } from "./coach-invite-schema";

const dateLabel = (iso: string) => formatDayLabel(warsawLocalDate(iso), "dateLong");

function stateLabel(link: AthleteSideLink): string {
  if (link.state === "active") return t("coachInvite.settings.state.active", { date: dateLabel(link.acceptedAt ?? link.createdAt) });
  if (link.state === "pending") return t("coachInvite.settings.state.pending", { date: link.expiresAt ? dateLabel(link.expiresAt) : "" });
  return t(`coachInvite.settings.state.${link.state}`);
}

/** Kto po drugiej stronie: imię trenera (po przyjęciu), inaczej adres, na który poszło zaproszenie. */
const coachLabel = (link: AthleteSideLink) => link.name ?? link.email ?? t("coachInvite.settings.unnamedCoach");

/** Karta „Trener” w Ustawieniach. Ukryta, dopóki właściciel nie włączy flagi (fail-closed). */
export function CoachInviteSection() {
  if (!coachInvitesEnabled()) return null;
  return <CoachInviteGate />;
}

function CoachInviteGate() {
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
        <p className="text-sm text-muted">{t("coachInvite.settings.loading")}</p>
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

type FormError = InviteCreateError | null;

/** Formularz zaproszenia (adres, zakres, zgoda), link do skopiowania i lista trenerów. `now` tylko do testów. */
export function CoachInvitePanel({ repo, origin, now }: { repo: CoachInviteRepo; origin: string; now?: () => Date }) {
  const [email, setEmail] = useState("");
  const [groups, setGroups] = useState<CoachScopeGroup[]>([...DEFAULT_COACH_SCOPE_GROUPS]);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<FormError>(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState<string | null>(null);
  const [links, setLinks] = useState<AthleteSideLink[] | null>(null);
  const [listError, setListError] = useState<"list" | "revoke" | null>(null);
  const [note, setNote] = useState<"revoked" | "allowed" | "withdrawn" | null>(null);
  /** The active coach whose access is about to be withdrawn (asked first; a waiting invite is withdrawn at once). */
  const [ending, setEnding] = useState<AthleteSideLink | null>(null);
  const listHeadingRef = useRef<HTMLHeadingElement>(null);
  const consent = coachSharingConsent(groups);

  // Lista: wczytanie przy wejściu i po każdej zmianie (`version`); wynik tylko z odpowiedzi serwera (callback).
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    let alive = true;
    repo.listAsAthlete((now ?? (() => new Date()))()).then(
      (result) => {
        if (!alive) return;
        setLinks(result.ok ? result.items : []);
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
    if (groups.length === 0) return setError("scope");
    if (!checked) return setError("consent");
    setBusy(true);
    const result = await repo.inviteCoach(parsed.data, groups);
    setBusy(false);
    if (!result.ok) return setError(result.reason);
    setLink(`${origin}${coachInvitePath(result.token)}`);
    setEmail("");
    setChecked(false);
    setGroups([...DEFAULT_COACH_SCOPE_GROUPS]);
    setError(null);
    reload();
  };

  const revoke = async (id: string) => {
    setListError(null);
    setNote(null);
    const result = await repo.revoke(id);
    if (!result.ok) return setListError("revoke");
    setNote("revoked");
    listHeadingRef.current?.focus();
    reload();
  };

  /** Wpisywanie stref na istniejącym połączeniu: włączenie po osobnej zgodzie, wyłączenie od razu. */
  const setZonesWrite = async (id: string, on: boolean): Promise<boolean> => {
    setListError(null);
    setNote(null);
    const result = on ? await repo.allowZonesWrite(id) : await repo.withdrawZonesWrite(id);
    if (!result.ok) return false;
    setNote(on ? "allowed" : "withdrawn");
    listHeadingRef.current?.focus();
    reload();
    return true;
  };

  const noteText = note === null ? "" : note === "revoked" ? t("coachInvite.settings.revoked") : t(`coachInvite.settings.zonesWrite.${note}`);

  return (
    <CoachCard>
      <NameHint />
      {link ? (
        <InviteLinkBox title={t("coachInvite.settings.linkTitle")} link={link} another={t("coachInvite.settings.another")} onAnother={() => setLink(null)} />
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
          <ScopeChecklist
            legend={t("coachInvite.settings.scopeTitle")}
            hint={t("coachInvite.settings.scopeHint")}
            groups={ALL_COACH_SCOPE_GROUPS}
            selected={groups}
            error={error === "scope" ? t("coachInvite.settings.error.scope") : undefined}
            onChange={(next) => {
              setGroups(next);
              // Zmiana zakresu zmienia treść zgody — zaznaczenie trzeba powtórzyć.
              setChecked(false);
              setError(null);
            }}
          />
          <p className="text-sm text-muted">{t("coachInvite.stravaNote")}</p>
          {groups.length > 0 ? (
            <ConfirmText
              title={t("coachInvite.settings.consentTitle")}
              text={consent.text}
              checkbox={consent.checkbox}
              checked={checked}
              draftVersion={consent.version}
              error={error === "consent" ? t("coachInvite.settings.error.consent") : undefined}
              onChange={(value) => {
                setChecked(value);
                setError(null);
              }}
            />
          ) : null}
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
          {links === null ? t("coachInvite.settings.loading") : noteText}
        </p>
        {listError ? <Notice tone="bad">{t(`coachInvite.settings.error.${listError}`)}</Notice> : null}
        {links !== null && links.length === 0 && !listError ? <p className="text-sm text-muted">{t("coachInvite.settings.empty")}</p> : null}
        {links !== null && links.length > 0 ? (
          <ul className="flex flex-col">
            {links.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-line py-3 first:border-t-0">
                <span className="flex min-w-0 flex-col">
                  <span className="break-all text-md font-medium text-ink">{coachLabel(item)}</span>
                  <span className="text-sm text-muted">
                    {stateLabel(item)}
                    {item.direction === "coach_invites_athlete" ? ` · ${t("coachInvite.settings.fromCoach")}` : ""}
                  </span>
                  <span className="text-sm text-muted">{t("coachInvite.settings.scopeLine", { list: scopeSummary(item.groups) })}</span>
                </span>
                {coachLinkRevocable(item.state) ? (
                  <Button variant="secondary" size="sm" onClick={() => (item.state === "active" ? setEnding(item) : void revoke(item.id))} aria-label={`${t("coachInvite.settings.revoke")}: ${coachLabel(item)}`}>
                    {t("coachInvite.settings.revoke")}
                  </Button>
                ) : null}
                {item.zonesWrite !== null ? <ZonesWriteSwitch key={item.zonesWrite} link={item} onChange={(on) => setZonesWrite(item.id, on)} /> : null}
              </li>
            ))}
          </ul>
        ) : null}
        <ConfirmDialog
          open={ending !== null}
          message={ending ? t("coachInvite.settings.revokeConfirm", { name: coachLabel(ending) }) : ""}
          confirmLabel={t("coachInvite.settings.revoke")}
          onCancel={() => setEnding(null)}
          onConfirm={() => {
            if (ending) void revoke(ending.id);
            setEnding(null);
          }}
        />
      </div>
      <ButtonLink href={ATHLETES_HREF} variant="ghost" size="sm" className="self-start">
        {t("coachInvite.settings.inviteAthlete")}
      </ButtonLink>
    </CoachCard>
  );
}

/** Wpisywanie wyników badań i stref przez trenera z aktywnego połączenia: stan, zgoda przy włączaniu, wyłączenie. */
function ZonesWriteSwitch({ link, onChange }: { link: AthleteSideLink; onChange: (on: boolean) => Promise<boolean> }) {
  const [open, setOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<"consent" | "failed" | null>(null);
  const [busy, setBusy] = useState(false);
  const on = link.zonesWrite === "on";

  const change = async (next: boolean) => {
    if (next && !checked) return setError("consent");
    setBusy(true);
    const saved = await onChange(next);
    setBusy(false);
    // Po udanej zmianie lista wczytuje się od nowa, a przełącznik montuje się w nowym stanie.
    if (!saved) setError("failed");
  };

  return (
    <div className="flex basis-full flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-ink">{t(on ? "coachInvite.settings.zonesWrite.on" : "coachInvite.settings.zonesWrite.off")}</span>
        {on || !open ? (
          <Button
            variant="secondary"
            size="sm"
            loading={busy}
            aria-label={`${t(on ? "coachInvite.settings.zonesWrite.withdraw" : "coachInvite.settings.zonesWrite.allow")}: ${coachLabel(link)}`}
            onClick={() => (on ? void change(false) : setOpen(true))}
          >
            {t(on ? "coachInvite.settings.zonesWrite.withdraw" : "coachInvite.settings.zonesWrite.allow")}
          </Button>
        ) : null}
      </div>
      {!on && open ? (
        <>
          <ConfirmText
            title={t("coachInvite.settings.zonesWrite.consentTitle")}
            text={COACH_ZONES_WRITE_CONSENT.text}
            checkbox={COACH_ZONES_WRITE_CONSENT.checkbox}
            checked={checked}
            draftVersion={COACH_ZONES_WRITE_CONSENT.version}
            error={error === "consent" ? t("coachInvite.settings.zonesWrite.consentRequired") : undefined}
            onChange={(value) => {
              setChecked(value);
              setError(null);
            }}
          />
          <div className="flex flex-wrap gap-3">
            <Button size="sm" loading={busy} onClick={() => void change(true)}>
              {t("coachInvite.settings.zonesWrite.confirm")}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setOpen(false);
                setChecked(false);
                setError(null);
              }}
            >
              {t("coachInvite.settings.zonesWrite.cancel")}
            </Button>
          </div>
        </>
      ) : null}
      {error === "failed" ? <Notice tone="bad">{t("coachInvite.settings.zonesWrite.error")}</Notice> : null}
    </div>
  );
}
