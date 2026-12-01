import "server-only";
import { aiGate, type AiGateBlock, type AiGateOpen } from "@wydolni/assistant/gate";
import { currentConsents } from "@wydolni/data/account-remote";
import { serverClient } from "@/lib/supabase/server";
import { memoryLedger, supabaseLedger, type Ledger } from "./ledger";

// Kto może używać asystenta (etap „tylko właściciel”, decyzja 2026-11-12):
// - z kontami: wyłącznie zalogowany administrator (app_metadata.role = 'admin' — ustawia je tylko serwer bazy,
//   a baza i tak nie pozwoli nikomu innemu zarezerwować zużycia AI);
// - bez kont (tryb lokalny): tylko poza produkcją i tylko z AI_LOCAL_OWNER=true — do pracy na własnym komputerze.
// Wszyscy pozostali dostają odpowiedź „nie ma takiej funkcji” (menu jej nie pokazuje).

export type AiAccess =
  | { ok: true; gate: AiGateOpen; ledger: Ledger }
  /** `visible`: właściciel, ale bramka zamknięta — panel pokazuje, czego brakuje. */
  | { ok: false; visible: boolean; code: "AI_DISABLED" | "FORBIDDEN" | "AI_CONSENT"; missing: AiGateBlock | null };

const HIDDEN: AiAccess = { ok: false, visible: false, code: "FORBIDDEN", missing: null };

/** Właściciel z kontem albo lokalnie; `consent` — zgoda na funkcje AI (null = tryb lokalny, zgoda w przeglądarce). */
async function owner(): Promise<{ ledger: Ledger; consent: boolean | null } | null> {
  const production = process.env.NODE_ENV === "production";
  const client = await serverClient();
  if (!client) {
    return !production && process.env.AI_LOCAL_OWNER?.trim() === "true" ? { ledger: memoryLedger(), consent: null } : null;
  }
  // getUser() pyta serwer uwierzytelniania — nie ufamy samemu ciasteczku.
  const { data, error } = await client.auth.getUser();
  if (error || !data.user) return null;
  if (data.user.app_metadata?.role !== "admin") return null;
  // Zgoda z bazy (najnowszy wpis); błąd odczytu = brak zgody (fail-closed).
  const consent = await currentConsents(client).then(
    (state) => state.ai_features === true,
    () => false,
  );
  return { ledger: supabaseLedger(client), consent };
}

/**
 * `requireConsent` — dla żądań do dostawcy: na koncie bez zgody na funkcje AI odmowa (`AI_CONSENT`). Stan panelu
 * (`/api/ai/status`) nie wymaga zgody — panel sam pokazuje pole zgody.
 */
export async function aiAccess({ requireConsent = false }: { requireConsent?: boolean } = {}): Promise<AiAccess> {
  const who = await owner();
  if (!who) return HIDDEN;
  const { ledger } = who;
  const gate = aiGate(process.env, { production: process.env.NODE_ENV === "production" });
  if (!gate.enabled) return { ok: false, visible: true, code: "AI_DISABLED", missing: gate.reason };
  if (requireConsent && who.consent === false) return { ok: false, visible: true, code: "AI_CONSENT", missing: null };
  return { ok: true, gate, ledger };
}
