import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { t } from "@wydolni/ui-tokens/i18n";
import { supabase } from "./supabase";

export type AccountState =
  /** Konta wyłączone (brak konfiguracji) — tryb lokalny. */
  | { status: "disabled" }
  | { status: "loading" }
  | { status: "signedOut" }
  | { status: "signedIn"; userId: string; email: string | null };

const fromSession = (session: Session | null): AccountState =>
  session ? { status: "signedIn", userId: session.user.id, email: session.user.email ?? null } : { status: "signedOut" };

/** Stan konta (sesja z AsyncStorage, zmiany przez onAuthStateChange). */
export function useAccount(): AccountState {
  const [state, setState] = useState<AccountState>(supabase ? { status: "loading" } : { status: "disabled" });

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    supabase.auth.getSession().then(
      ({ data }) => {
        if (alive) setState(fromSession(data.session));
      },
      () => {
        if (alive) setState({ status: "signedOut" });
      },
    );
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (alive) setState(fromSession(session));
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, []);

  return state;
}

/** Can the user choose the water target? Only without an account: the account has no column for it, so the default applies. */
export function useWaterTargetEditable(): boolean {
  const { status } = useAccount();
  return status === "signedOut" || status === "disabled";
}

/** Zdanie „gdzie zapisują się dane” (konto albo ten telefon); null, dopóki stan sesji się wczytuje. */
export function useStorageNote(): string | null {
  const account = useAccount();
  if (account.status === "loading") return null;
  return t(account.status === "signedIn" ? "auth.storage.account" : "auth.storage.device");
}
