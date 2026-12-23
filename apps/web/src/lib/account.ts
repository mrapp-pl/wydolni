"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { t } from "@wydolni/ui-tokens/i18n";
import type { WydolniClient } from "@wydolni/data/supabase";
import { loadBrowserClient } from "./supabase/client-lazy";
import { accountsEnabled } from "./supabase/config";

export type AccountState =
  /** Konta wyłączone (brak konfiguracji Supabase) — tryb lokalny. */
  | { status: "disabled" }
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "signedIn"; userId: string; email: string | null };

const fromSession = (session: Session | null): AccountState =>
  session ? { status: "signedIn", userId: session.user.id, email: session.user.email ?? null } : { status: "signedOut" };

/** Stan konta w przeglądarce (sesja z ciasteczek, zmiany przez onAuthStateChange — także z innej karty). */
export function useAccount(): AccountState {
  // Stan początkowy tylko z konfiguracji — taki sam na serwerze i przy hydracji.
  const [state, setState] = useState<AccountState>(() => (accountsEnabled() ? { status: "loading" } : { status: "disabled" }));

  useEffect(() => {
    let alive = true;
    let unsubscribe: (() => void) | undefined;
    const watch = (client: WydolniClient) => {
      client.auth.getSession().then(
        ({ data }) => {
          if (alive) setState(fromSession(data.session));
        },
        () => {
          if (alive) setState({ status: "signedOut" });
        },
      );
      const { data } = client.auth.onAuthStateChange((_event, session) => {
        if (alive) setState(fromSession(session));
      });
      unsubscribe = () => data.subscription.unsubscribe();
    };
    // SDK Supabase doładowuje się po hydracji (osobny plik), więc nie wchodzi do paczki początkowej strony.
    loadBrowserClient().then(
      (client) => {
        if (!alive) return;
        if (client) watch(client);
      },
      () => {
        if (alive) setState({ status: "signedOut" });
      },
    );
    return () => {
      alive = false;
      unsubscribe?.();
    };
  }, []);

  return state;
}

/** Can the user choose the water target? Only without an account: the account has no column for it, so the default applies. */
export function useWaterTargetEditable(): boolean {
  const { status } = useAccount();
  return status === "signedOut" || status === "disabled";
}

/** Zdanie „gdzie zapisują się dane” (konto albo to urządzenie); null, dopóki stan sesji się wczytuje. */
export function useStorageNote(): string | null {
  const account = useAccount();
  if (account.status === "loading") return null;
  return t(account.status === "signedIn" ? "auth.storage.account" : "auth.storage.device");
}

/** Adres strony (do linków w e-mailach): NEXT_PUBLIC_SITE_URL albo bieżący origin. */
export function siteOrigin(): string {
  return process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/$/, "") || window.location.origin;
}
