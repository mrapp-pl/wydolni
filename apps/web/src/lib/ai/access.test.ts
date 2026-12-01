import "server-only";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const serverClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({ serverClient: () => serverClient() }));
const currentConsents = vi.fn();
vi.mock("@wydolni/data/account-remote", () => ({ currentConsents: (...args: unknown[]) => currentConsents(...args) }));
vi.mock("./ledger", () => ({ memoryLedger: () => ({ kind: "memory" }), supabaseLedger: () => ({ kind: "supabase" }) }));

import { aiAccess } from "./access";

const OPEN_ENV = {
  AI_PROVIDER: "fake",
  AI_VENDOR_APPROVED: "true",
  AI_MONTHLY_COST_CAP_PLN: "10",
};

const clientFor = (user: { app_metadata?: { role?: string } } | null, error: unknown = null) => ({
  auth: { getUser: async () => ({ data: { user }, error }) },
});

beforeEach(() => {
  serverClient.mockReset();
  currentConsents.mockReset();
  vi.stubEnv("NODE_ENV", "test");
  for (const [key, value] of Object.entries(OPEN_ENV)) vi.stubEnv(key, value);
  vi.stubEnv("AI_LOCAL_OWNER", "");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

const hidden = { ok: false, visible: false, code: "FORBIDDEN", missing: null };

describe("aiAccess — tryb lokalny (bez kont)", () => {
  it("bez AI_LOCAL_OWNER nikt nie ma dostępu", async () => {
    serverClient.mockResolvedValue(null);
    expect(await aiAccess()).toEqual(hidden);
  });

  it("z AI_LOCAL_OWNER=true poza produkcją właściciel ma dostęp z licznikiem w pamięci", async () => {
    serverClient.mockResolvedValue(null);
    vi.stubEnv("AI_LOCAL_OWNER", "true");
    const access = await aiAccess({ requireConsent: true });
    expect(access).toMatchObject({ ok: true, ledger: { kind: "memory" } });
  });

  it("w produkcji AI_LOCAL_OWNER jest ignorowane (fail-closed)", async () => {
    serverClient.mockResolvedValue(null);
    vi.stubEnv("AI_LOCAL_OWNER", "true");
    vi.stubEnv("NODE_ENV", "production");
    expect(await aiAccess()).toEqual(hidden);
  });
});

describe("aiAccess — z kontami", () => {
  it("niezalogowany albo błąd uwierzytelniania = brak dostępu", async () => {
    serverClient.mockResolvedValue(clientFor(null));
    expect(await aiAccess()).toEqual(hidden);
    serverClient.mockResolvedValue(clientFor({ app_metadata: { role: "admin" } }, new Error("jwt")));
    expect(await aiAccess()).toEqual(hidden);
  });

  it("zwykły użytkownik nie jest właścicielem", async () => {
    serverClient.mockResolvedValue(clientFor({ app_metadata: {} }));
    expect(await aiAccess()).toEqual(hidden);
    serverClient.mockResolvedValue(clientFor({ app_metadata: { role: "coach" } }));
    expect(await aiAccess()).toEqual(hidden);
  });

  it("administrator przy zamkniętej bramce widzi panel i dowiaduje się, czego brakuje", async () => {
    serverClient.mockResolvedValue(clientFor({ app_metadata: { role: "admin" } }));
    currentConsents.mockResolvedValue({ ai_features: true });
    vi.stubEnv("AI_PROVIDER", "");
    expect(await aiAccess()).toEqual({ ok: false, visible: true, code: "AI_DISABLED", missing: "provider" });
  });

  it("administrator ze zgodą i otwartą bramką dostaje dostęp z licznikiem z bazy", async () => {
    serverClient.mockResolvedValue(clientFor({ app_metadata: { role: "admin" } }));
    currentConsents.mockResolvedValue({ ai_features: true });
    expect(await aiAccess({ requireConsent: true })).toMatchObject({ ok: true, ledger: { kind: "supabase" } });
  });

  it("żądanie do dostawcy bez zgody na funkcje AI jest odrzucone (AI_CONSENT)", async () => {
    serverClient.mockResolvedValue(clientFor({ app_metadata: { role: "admin" } }));
    currentConsents.mockResolvedValue({ ai_features: false });
    expect(await aiAccess({ requireConsent: true })).toEqual({ ok: false, visible: true, code: "AI_CONSENT", missing: null });
  });

  it("stan panelu (bez requireConsent) nie wymaga zgody", async () => {
    serverClient.mockResolvedValue(clientFor({ app_metadata: { role: "admin" } }));
    currentConsents.mockResolvedValue({ ai_features: false });
    expect(await aiAccess()).toMatchObject({ ok: true });
  });

  it("błąd odczytu zgody = brak zgody (fail-closed)", async () => {
    serverClient.mockResolvedValue(clientFor({ app_metadata: { role: "admin" } }));
    currentConsents.mockRejectedValue(new Error("baza"));
    expect(await aiAccess({ requireConsent: true })).toMatchObject({ ok: false, code: "AI_CONSENT" });
  });
});
