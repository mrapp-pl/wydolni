"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  acceptingRole,
  afterAcceptPath,
  coachSharingConsent,
  COACH_TERMS,
  groupsCoveredBy,
  groupsTouchedBy,
  isOptInGroup,
  type CoachScopeGroup,
} from "@wydolni/core/coach-invite";
import { coachInvitePath } from "@wydolni/core/strength-coach-invite";
import {
  coachInviteDetails,
  createCoachInviteRepo,
  previewCoachInvite,
  type CoachInviteRepo,
  type InviteDetails,
  type InvitePreview,
} from "@wydolni/data/coach-invite";
import type { WydolniClient } from "@wydolni/data/supabase";
import { t } from "@wydolni/ui-tokens/i18n";
import { ConfirmText, ScopeChecklist, ScopeList } from "@/components/coach-invite/parts";
import { InviteSignupForm } from "@/components/coach-invite/InviteSignupForm";
import { isNameMissing, NameHint } from "@/components/coach-invite/NameHint";
import { SectionTitle } from "@/components/plan/ui";
import { clearOfflineCache } from "@/components/pwa/ServiceWorker";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { useAccount } from "@/lib/account";
import { loadBrowserClient } from "@/lib/supabase/client-lazy";

type Loaded<T> = { status: "loading" } | { status: "done"; value: T };

/**
 * Strona przyjęcia zaproszenia (oba kierunki). Najpierw podgląd (działa bez logowania: kto zaprasza, w jakiej roli,
 * zamaskowany adres), potem: bez konta — „Nie mam konta” (założenie konta z zaproszenia) albo „Mam już konto”;
 * zalogowany z adresem z zaproszenia — zakres i warunki trenera albo wybór zakresu i zgoda sportowca.
 * `token` null = zły adres strony.
 */
export function CoachInviteAccept({ token }: { token: string | null }) {
  const account = useAccount();
  const [client, setClient] = useState<WydolniClient | null>(null);
  const [preview, setPreview] = useState<Loaded<InvitePreview | null>>({ status: "loading" });

  useEffect(() => {
    let alive = true;
    loadBrowserClient().then(
      (loaded) => {
        if (!alive) return;
        setClient(loaded);
        if (!loaded || token === null) setPreview({ status: "done", value: null });
      },
      () => {
        if (alive) setPreview({ status: "done", value: null });
      },
    );
    return () => {
      alive = false;
    };
  }, [token]);

  // Podgląd po ustaleniu sesji (anon albo zalogowany — ta sama odpowiedź).
  const sessionKnown = account.status === "signedIn" || account.status === "signedOut";
  useEffect(() => {
    if (!client || token === null || !sessionKnown) return;
    let alive = true;
    previewCoachInvite(client, token).then(
      (value) => {
        if (alive) setPreview({ status: "done", value });
      },
      () => {
        if (alive) setPreview({ status: "done", value: null });
      },
    );
    return () => {
      alive = false;
    };
  }, [client, token, sessionKnown]);

  if (token === null) return <Notice tone="bad">{t("coachInvite.accept.invalid")}</Notice>;
  if (account.status === "disabled") return <Notice tone="bad">{t("coachInvite.accept.invalid")}</Notice>;
  if (account.status === "loading" || preview.status === "loading") {
    return (
      <p className="text-sm text-muted" role="status">
        {t("coachInvite.accept.loading")}
      </p>
    );
  }
  if (preview.value === null) {
    return (
      <div className="flex flex-col gap-4">
        <Notice tone="bad">{t("coachInvite.accept.invalid")}</Notice>
        {account.status === "signedIn" ? (
          <div>
            <ButtonLink href="/app" variant="secondary">
              {t("coachInvite.accept.toPanel")}
            </ButtonLink>
          </div>
        ) : null}
      </div>
    );
  }
  if (account.status === "signedOut" || !client) return <InviteSignedOut token={token} preview={preview.value} />;
  return <InviteSignedIn client={client} token={token} preview={preview.value} />;
}

/** Kto zaprasza i dla jakiego adresu (tylko dane z podglądu). */
export function InviteIntro({ preview }: { preview: InvitePreview }) {
  const name = preview.inviterName ?? t("coachInvite.accept.someone");
  return (
    <div className="flex flex-col gap-1">
      <p className="text-lg font-semibold text-ink">
        {t(preview.direction === "athlete_invites_coach" ? "coachInvite.accept.fromAthlete" : "coachInvite.accept.fromCoach", { name })}
      </p>
      <p className="text-md text-muted">{t("coachInvite.accept.forEmail", { email: preview.emailMasked })}</p>
    </div>
  );
}

/** Bez sesji: założenie konta z zaproszenia albo logowanie (powrót na tę stronę). */
export function InviteSignedOut({ token, preview }: { token: string; preview: InvitePreview }) {
  return (
    <div className="flex flex-col gap-4">
      <InviteIntro preview={preview} />
      <Card aria-labelledby="invite-create" className="flex flex-col gap-4">
        <div id="invite-create">
          <SectionTitle>{t("coachInvite.accept.createTitle")}</SectionTitle>
        </div>
        <p className="text-sm text-muted">{t("coachInvite.accept.createLead")}</p>
        <InviteSignupForm token={token} />
      </Card>
      <Card aria-labelledby="invite-login" className="flex flex-col gap-3">
        <div id="invite-login">
          <SectionTitle>{t("coachInvite.accept.loginTitle")}</SectionTitle>
        </div>
        <p className="text-sm text-muted">{t("coachInvite.accept.loginLead")}</p>
        <div>
          <ButtonLink href={`/logowanie?dalej=${encodeURIComponent(coachInvitePath(token))}`} variant="secondary">
            {t("coachInvite.accept.signIn")}
          </ButtonLink>
        </div>
      </Card>
    </div>
  );
}

/** Wylogowanie i powrót na tę stronę przez logowanie (zalogowanego logowanie odsyła od razu dalej, więc najpierw wyloguj). */
async function switchAccount(token: string, go: (href: string) => void) {
  const client = await loadBrowserClient().catch(() => null);
  await client?.auth.signOut().catch(() => undefined);
  // Jak przy zwykłym wylogowaniu: kopie stron z pamięci urządzenia znikają razem z sesją.
  await clearOfflineCache();
  go(`/logowanie?dalej=${encodeURIComponent(coachInvitePath(token))}`);
}

function WrongAccount({ token, emailMasked }: { token: string; emailMasked: string }) {
  const router = useRouter();
  return (
    <div className="flex flex-col gap-4">
      <Notice tone="bad">{t("coachInvite.accept.wrongAccount", { email: emailMasked })}</Notice>
      <div className="flex flex-wrap gap-3">
        <Button variant="secondary" onClick={() => void switchAccount(token, router.push)}>
          {t("coachInvite.accept.otherAccount")}
        </Button>
        <ButtonLink href="/app" variant="ghost">
          {t("coachInvite.accept.toPanel")}
        </ButtonLink>
      </div>
    </div>
  );
}

function InviteSignedIn({ client, token, preview }: { client: WydolniClient; token: string; preview: InvitePreview }) {
  const [details, setDetails] = useState<Loaded<InviteDetails | null>>({ status: "loading" });
  useEffect(() => {
    let alive = true;
    coachInviteDetails(client, token).then(
      (result) => {
        if (alive) setDetails({ status: "done", value: result.ok ? result.invite : null });
      },
      () => {
        if (alive) setDetails({ status: "done", value: null });
      },
    );
    return () => {
      alive = false;
    };
  }, [client, token]);

  if (details.status === "loading") {
    return (
      <p className="text-sm text-muted" role="status">
        {t("coachInvite.accept.loading")}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      <InviteIntro preview={preview} />
      {details.value === null ? (
        <WrongAccount token={token} emailMasked={preview.emailMasked} />
      ) : (
        <CoachInviteAcceptForm repo={createCoachInviteRepo(client)} token={token} invite={details.value} />
      )}
    </div>
  );
}

/**
 * Przyjęcie zalogowanego z adresem z zaproszenia. Trener: zakres do odczytu + warunki TRN-WARUNKI-002.
 * Sportowiec: wybór zakresu (w granicach propozycji trenera) + zgoda dla wybranych grup. Po sukcesie przejście:
 * trener → lista podopiecznych, sportowiec → pulpit.
 */
export function CoachInviteAcceptForm({ repo, token, invite }: { repo: CoachInviteRepo; token: string; invite: InviteDetails }) {
  const router = useRouter();
  const role = acceptingRole(invite.direction);
  const offered = role === "athlete" ? groupsCoveredBy(invite.permissions) : groupsTouchedBy(invite.permissions);
  // Wpisywanie stref to osobna decyzja: nawet gdy trener o nie prosi, pole jest na start odznaczone.
  const [groups, setGroups] = useState<CoachScopeGroup[]>(() => offered.filter((g) => !isOptInGroup(g)));
  const [checked, setChecked] = useState(false);
  const [missing, setMissing] = useState<"scope" | "confirm" | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<"ok" | "okNoName" | "error" | null>(null);
  const next = afterAcceptPath(invite.direction);

  useEffect(() => {
    if (result === "ok") router.push(next);
  }, [result, next, router]);

  if (result === "ok" || result === "okNoName") {
    return (
      <div className="flex flex-col gap-4">
        <Notice tone="ok" title={t(role === "coach" ? "coachInvite.accept.successCoach" : "coachInvite.accept.successAthlete")}>
          {t("coachInvite.stravaNote")}
        </Notice>
        {result === "okNoName" ? <NameHint /> : null}
        <div>
          <ButtonLink href={next}>{t("coachInvite.accept.continue")}</ButtonLink>
        </div>
      </div>
    );
  }
  if (result === "error") {
    return (
      <div className="flex flex-col gap-4">
        <Notice tone="bad">{t("coachInvite.accept.error")}</Notice>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => void switchAccount(token, router.push)}>
            {t("coachInvite.accept.otherAccount")}
          </Button>
          <ButtonLink href="/app" variant="ghost">
            {t("coachInvite.accept.toPanel")}
          </ButtonLink>
        </div>
      </div>
    );
  }

  const accept = async () => {
    if (role === "athlete" && groups.length === 0) return setMissing("scope");
    if (!checked) return setMissing("confirm");
    setBusy(true);
    const outcome = role === "coach" ? await repo.acceptAsCoach(token) : await repo.acceptAsAthlete(token, groups);
    // An athlete without a name stays here for the line about it; a coach finds the same line on the list of athletes.
    const noName = outcome.ok && role === "athlete" && (await isNameMissing());
    setBusy(false);
    // Każdy błąd (zły, wygasły, cudzy, cofnięty token, brak uprawnień, sieć) = ten sam neutralny komunikat.
    setResult(!outcome.ok ? "error" : noName ? "okNoName" : "ok");
  };

  const consent = coachSharingConsent(groups);
  return (
    <Card className="flex flex-col gap-4">
      <form
        className="flex flex-col gap-4"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void accept();
        }}
      >
        {role === "coach" ? (
          <>
            <SectionTitle>{t("coachInvite.accept.coachScopeTitle")}</SectionTitle>
            <p className="text-md text-ink">{t("coachInvite.accept.coachScopeLead")}</p>
            <ScopeList groups={offered} label={t("coachInvite.accept.coachScopeTitle")} />
            <p className="text-sm text-muted">{t("coachInvite.stravaNote")}</p>
            <ConfirmText
              title={t("coachInvite.accept.termsTitle")}
              text={COACH_TERMS.text}
              checkbox={COACH_TERMS.checkbox}
              checked={checked}
              error={missing === "confirm" ? t("coachInvite.accept.termsRequired") : undefined}
              onChange={(value) => {
                setChecked(value);
                setMissing(null);
              }}
            />
          </>
        ) : (
          <>
            <ScopeChecklist
                legend={t("coachInvite.accept.athleteScopeTitle")}
                hint={t("coachInvite.accept.athleteScopeLead")}
                groups={offered}
                selected={groups}
                error={missing === "scope" ? t("coachInvite.accept.scopeRequired") : undefined}
                onChange={(value) => {
                  setGroups(value);
                  setChecked(false);
                  setMissing(null);
                }}
              />
            <p className="text-sm text-muted">{t("coachInvite.stravaNote")}</p>
            {groups.length > 0 ? (
              <ConfirmText
                title={t("coachInvite.accept.consentTitle")}
                text={consent.text}
                checkbox={consent.checkbox}
                checked={checked}
                draftVersion={consent.version}
                error={missing === "confirm" ? t("coachInvite.accept.consentRequired") : undefined}
                onChange={(value) => {
                  setChecked(value);
                  setMissing(null);
                }}
              />
            ) : null}
          </>
        )}
        <div>
          <Button type="submit" loading={busy}>
            {t("coachInvite.accept.submit")}
          </Button>
        </div>
      </form>
    </Card>
  );
}
