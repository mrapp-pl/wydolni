import "server-only";
import { connection } from "next/server";
import { AI_STATUS_HIDDEN, type AiStatus } from "@wydolni/assistant/protocol";
import { aiAccess } from "@/lib/ai/access";

// Stan asystenta dla panelu: czy w ogóle go pokazywać (tylko właściciel), czy jest włączony, czego brakuje
// do włączenia i ile z miesięcznego limitu już wydano. Dla wszystkich innych odpowiedź „ukryte” — bez szczegółów.

const json = (status: AiStatus) => Response.json(status, { headers: { "Cache-Control": "no-store" } });

export async function GET() {
  // Odpowiedź zależy od zalogowanego użytkownika i od zmiennych środowiskowych serwera — nigdy nie może zostać
  // policzona raz przy budowaniu (bez tego build bez kont zapisałby na stałe „ukryte”).
  await connection();
  const access = await aiAccess();
  if (!access.ok) {
    return json(access.visible ? { visible: true, enabled: false, missing: access.missing, model: null, budget: null } : AI_STATUS_HIDDEN);
  }
  const { gate, ledger } = access;
  try {
    const spentPln = await ledger.spentPln(gate.usdPln);
    return json({ visible: true, enabled: true, missing: null, model: gate.model, budget: { spentPln, capPln: gate.monthlyCapPln } });
  } catch {
    // Licznik niedostępny (np. migracja jeszcze nie nałożona) — asystent widoczny, ale nie do użycia.
    return json({ visible: true, enabled: false, missing: null, model: gate.model, budget: null });
  }
}
