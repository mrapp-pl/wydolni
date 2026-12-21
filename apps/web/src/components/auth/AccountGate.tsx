"use client";

import { Suspense, useEffect, useRef, useSyncExternalStore } from "react";
import { usePathname, useRouter } from "next/navigation";
import { welcomePath } from "@wydolni/core/account";
import { onboardingComplete, pendingAcceptances } from "@wydolni/data/account-remote";
import { createProfileRepo } from "@wydolni/data/profile";
import { t } from "@wydolni/ui-tokens/i18n";

import { useAccount } from "@/lib/account";
import { getStore } from "@/lib/data";
import { browserClient } from "@/lib/supabase/client";
import { panelRequiresLogin } from "@/lib/supabase/config";
import { MigrationCard } from "./MigrationCard";
import { usePendingMigration } from "./usePendingMigration";
import { Notice } from "@/components/ui/Notice";

// „Konto właśnie usunięte”: Ustawienia zaznaczają to przed przejściem na /app (nawigacja w kliencie, stan
// modułu przetrwa), bramka pokazuje komunikat do następnej zmiany ekranu.
const deletedNotice = { value: false, listeners: new Set<() => void>() };
const setDeletedNotice = (value: boolean) => {
  deletedNotice.value = value;
  deletedNotice.listeners.forEach((listener) => listener());
};
const subscribeDeleted = (listener: () => void) => {
  deletedNotice.listeners.add(listener);
  return () => {
    deletedNotice.listeners.delete(listener);
  };
};

/** Wołane przez Ustawienia zaraz po usunięciu konta, przed przejściem na /app. */
export const markAccountDeleted = () => setDeletedNotice(true);

/**
 * Nad ekranami panelu: zalogowany bez ukończonego onboardingu albo bez akceptacji bieżących Dokumentów → /witaj
 * (bez wieku 16+ RLS nie przyjmie zapisu);
 * zalogowany z danymi trybu lokalnego w tej przeglądarce → propozycja przeniesienia ich na konto
 * (poza Ustawieniami — tam ta sama karta jest w sekcji Konto);
 * zaraz po usunięciu konta → komunikat, że konto zostało usunięte.
 * Panel tylko dla zalogowanych (domyślnie przy włączonych kontach): po wylogowaniu albo wygaśnięciu sesji → /logowanie
 * (pierwszą bramką jest proxy na serwerze; ta łapie zmiany sesji w otwartej karcie).
 * Bez kont albo z jawnym trybem bez konta nic więcej nie pokazuje — panel działa lokalnie.
 */
export function AccountGate() {
  // usePathname poza <Suspense> blokuje prerender tras dynamicznych (Cache Components) — bramka jest tylko w kliencie.
  return (
    <Suspense fallback={null}>
      <Gate />
    </Suspense>
  );
}

function Gate() {
  const router = useRouter();
  const pathname = usePathname();
  const account = useAccount();
  const userId = account.status === "signedIn" ? account.userId : null;
  const { pending, clear } = usePendingMigration(userId);
  const deleted = useSyncExternalStore(subscribeDeleted, () => deletedNotice.value, () => false);
  const shownAt = useRef<string | null>(null);
  const signedOut = account.status === "signedOut";
  // Strona zaproszenia trenera: osoba bez konta widzi podgląd i prosi o link (bez przekierowania na logowanie).
  // Zalogowany przechodzi /witaj (Regulamin, Polityka prywatności, 16+) jak wszędzie — z powrotem na zaproszenie,
  // więc zgody z art. 9 dla trenera nie da się wyrazić przed akceptacją Dokumentów.
  const onInvitePage = pathname?.startsWith("/app/zaproszenie/") ?? false;
  // Zmienia się tylko przy wejściu na stronę zaproszenia i wyjściu z niej — sprawdzenie nie biegnie na każdym ekranie.
  const welcome = welcomePath(pathname);

  useEffect(() => {
    if (signedOut && !onInvitePage && panelRequiresLogin()) router.replace(`/logowanie?dalej=${encodeURIComponent(pathname ?? "/app")}`);
  }, [signedOut, onInvitePage, pathname, router]);

  // Komunikat znika przy przejściu na inny ekran.
  useEffect(() => {
    if (!deleted) {
      shownAt.current = null;
      return;
    }
    if (shownAt.current === null) shownAt.current = pathname;
    else if (shownAt.current !== pathname) setDeletedNotice(false);
  }, [deleted, pathname]);

  useEffect(() => {
    if (!userId) return;
    let alive = true;
    (async () => {
      const profile = await createProfileRepo(getStore()).get();
      if (!alive) return;
      const client = browserClient();
      // Brak akceptacji bieżącej wersji Dokumentów (nowe konto albo zmiana Regulaminu) też prowadzi na /witaj.
      const docs = client ? await pendingAcceptances(client).catch(() => []) : [];
      if (alive && (!onboardingComplete(profile) || docs.length > 0)) router.replace(welcome);
    })().catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [userId, welcome, router]);

  const inSettings = pathname?.startsWith("/app/ustawienia") ?? false;
  const offer = userId && pending && pending.total > 0 && !pending.dismissed && !inSettings ? pending : null;

  return (
    <>
      {deleted ? (
        <div role="status">
          <Notice tone="ok">{t("auth.account.delete.done")}</Notice>
        </div>
      ) : null}
      {offer ? <MigrationCard pending={offer} onDismissed={clear} /> : null}
    </>
  );
}
