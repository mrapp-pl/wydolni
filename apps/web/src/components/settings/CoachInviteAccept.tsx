"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { coachInvitePath, STRENGTH_COACH_TERMS } from "@wydolni/core/strength-coach-invite";
import { createStrengthCoachInviteRepo, type StrengthCoachInviteRepo } from "@wydolni/data/strength-coach-invite";
import { t } from "@wydolni/ui-tokens/i18n";
import { SectionTitle } from "@/components/plan/ui";
import { clearOfflineCache } from "@/components/pwa/ServiceWorker";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { useAccount } from "@/lib/account";
import { ATHLETES_HREF } from "@/lib/navigation";
import { loadBrowserClient } from "@/lib/supabase/client-lazy";

/** Strona przyjęcia: logowanie (jeśli trzeba) → warunki + „Potwierdzam” → przyjęcie. `token` null = zły adres. */
export function CoachInviteAccept({ token }: { token: string | null }) {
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

  if (token === null) return <Notice tone="bad">{t("coachInvite.accept.error")}</Notice>;
  if (account.status === "signedOut" || account.status === "disabled") {
    return (
      <Card className="flex flex-col gap-4">
        <p className="text-md text-ink">{t("coachInvite.accept.signedOut")}</p>
        <div>
          <ButtonLink href={`/logowanie?dalej=${encodeURIComponent(coachInvitePath(token))}`}>{t("coachInvite.accept.signIn")}</ButtonLink>
        </div>
      </Card>
    );
  }
  if (!repo) {
    return (
      <p className="text-sm text-muted" role="status">
        {t("coachInvite.accept.loading")}
      </p>
    );
  }
  return <CoachInviteAcceptForm repo={repo} token={token} />;
}

/** Wylogowanie i powrót na tę stronę przez logowanie (zalogowanego logowanie odsyła od razu dalej, więc najpierw wyloguj). */
async function switchAccount(token: string, go: (href: string) => void) {
  const client = await loadBrowserClient().catch(() => null);
  await client?.auth.signOut().catch(() => undefined);
  // Jak przy zwykłym wylogowaniu: kopie stron z pamięci urządzenia znikają razem z sesją.
  await clearOfflineCache();
  go(`/logowanie?dalej=${encodeURIComponent(coachInvitePath(token))}`);
}

/** Warunki trenera (TRN-WARUNKI-002) z wymaganym polem i jeden wynik: sukces albo jeden neutralny błąd. */
export function CoachInviteAcceptForm({ repo, token }: { repo: StrengthCoachInviteRepo; token: string }) {
  const router = useRouter();
  const boxId = useId();
  const errorId = useId();
  const [checked, setChecked] = useState(false);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<"ok" | "error" | null>(null);

  if (result === "ok") {
    return (
      <div className="flex flex-col gap-4">
        <Notice tone="ok" title={t("coachInvite.accept.successTitle")}>
          {t("coachInvite.accept.successText")}
        </Notice>
        <div>
          <ButtonLink href={ATHLETES_HREF}>{t("coachInvite.accept.successLink")}</ButtonLink>
        </div>
      </div>
    );
  }
  if (result === "error") {
    // Najczęstsza przyczyna: inne konto niż adres z zaproszenia — więc wyjście do logowania i do panelu.
    return (
      <div className="flex flex-col gap-4">
        <Notice tone="bad">{t("coachInvite.accept.error")}</Notice>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={() => void switchAccount(token, router.push)}>
            {t("coachInvite.accept.otherAccount")}
          </Button>
          <ButtonLink href={ATHLETES_HREF} variant="ghost">
            {t("coachInvite.accept.successLink")}
          </ButtonLink>
        </div>
      </div>
    );
  }

  const accept = async () => {
    if (!checked) return setMissing(true);
    setBusy(true);
    const outcome = await repo.accept(token);
    setBusy(false);
    // Każdy błąd (zły, wygasły, cudzy, cofnięty token, brak uprawnień, sieć) = ten sam neutralny komunikat.
    setResult(outcome.ok ? "ok" : "error");
  };

  return (
    <Card aria-labelledby="coach-terms" className="flex flex-col gap-4">
      <p className="text-md text-ink">{t("coachInvite.accept.scope")}</p>
      <div id="coach-terms">
        <SectionTitle>{t("coachInvite.accept.termsTitle")}</SectionTitle>
      </div>
      <form
        className="flex flex-col gap-4"
        onSubmit={(e) => {
          e.preventDefault();
          void accept();
        }}
      >
        <p className="rounded-md border border-line bg-zebra p-3 text-md text-ink">{STRENGTH_COACH_TERMS.text}</p>
        <div className="flex flex-col gap-1">
          <label htmlFor={boxId} className="flex min-h-10 pointer-coarse:min-h-11 items-start gap-3 text-md font-medium text-ink">
            <input
              id={boxId}
              type="checkbox"
              className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]"
              checked={checked}
              aria-invalid={missing ? true : undefined}
              aria-describedby={missing ? errorId : undefined}
              onChange={(e) => {
                setChecked(e.target.checked);
                setMissing(false);
              }}
            />
            <span>{STRENGTH_COACH_TERMS.checkbox}</span>
          </label>
          {missing ? (
            <p id={errorId} role="alert" className="pl-8 text-sm text-bad">
              {t("coachInvite.accept.required")}
            </p>
          ) : null}
        </div>
        <div>
          <Button type="submit" loading={busy}>
            {t("coachInvite.accept.submit")}
          </Button>
        </div>
      </form>
    </Card>
  );
}
