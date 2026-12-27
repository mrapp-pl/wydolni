import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  enabled: true,
  ip: "10.0.0.1",
  admin: null as unknown,
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": state.ip }) }));
vi.mock("@/lib/supabase/config", () => ({ coachInvitesEnabled: () => state.enabled }));
vi.mock("@/lib/supabase/admin", () => ({ adminClient: () => state.admin }));

import { createInvitedAccount } from "./actions";

const TOKEN = "a".repeat(64);
let ipCounter = 0;

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}
const valid = (extra: Record<string, string> = {}) =>
  form({ token: TOKEN, email: "Zawodnik@Example.pl", birthYear: "1990", ageConfirmed: "on", ...extra });

type GoTrueError = { code?: string; status?: number } | null;

function fakeAdmin(opts: { valid?: boolean; matches?: boolean; inviteError?: GoTrueError } = {}) {
  const calls: { rpc: [string, unknown][]; invite: unknown[][]; other: string[] } = { rpc: [], invite: [], other: [] };
  const client = {
    async rpc(fn: string, args: unknown) {
      calls.rpc.push([fn, args]);
      if (fn === "coach_invite_preview") {
        return { data: [opts.valid === false ? { valid: false, email_masked: null } : { valid: true, email_masked: "z***@e***.pl" }], error: null };
      }
      return { data: opts.matches ?? true, error: null };
    },
    auth: {
      admin: {
        async inviteUserByEmail(...args: unknown[]) {
          calls.invite.push(args);
          return { data: {}, error: opts.inviteError ?? null };
        },
        // Nie wolno: konto z potwierdzonym adresem i hasłem ustawionym przez serwer (sam token nie dowodzi skrzynki).
        async createUser() {
          calls.other.push("createUser");
          return { data: {}, error: null };
        },
      },
    },
  };
  return { client, calls };
}

beforeEach(() => {
  state.enabled = true;
  state.ip = `10.0.0.${++ipCounter}`;
  state.admin = null;
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://www.wydolni.pl/");
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("createInvitedAccount (konto z zaproszenia trenera)", () => {
  it("flaga wyłączona, brak klucza serwisowego albo brak zaufanego adresu serwisu: nic nie robi (fail-closed)", async () => {
    state.enabled = false;
    expect(await createInvitedAccount({ status: "idle" }, valid())).toMatchObject({ status: "error", errors: { unavailable: true } });
    state.enabled = true;
    expect(await createInvitedAccount({ status: "idle" }, valid())).toMatchObject({ status: "error", errors: { unavailable: true } });
    const admin = fakeAdmin();
    state.admin = admin.client;
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    expect(await createInvitedAccount({ status: "idle" }, valid())).toMatchObject({ status: "error", errors: { unavailable: true } });
    expect(admin.calls.rpc).toEqual([]);
  });

  it("walidacja: rok, 16+; rok nie wraca do formularza; formularz bez hasła", async () => {
    const admin = fakeAdmin();
    state.admin = admin.client;
    const result = await createInvitedAccount({ status: "idle" }, valid({ birthYear: "1990", ageConfirmed: "", email: "zly" }));
    expect(result).toMatchObject({ status: "error", errors: { email: true, age: true }, email: "zly" });
    expect(JSON.stringify(result)).not.toContain("1990");
    expect(admin.calls.rpc).toEqual([]);
  });

  it("zły token, nieważne zaproszenie i inny adres niż w zaproszeniu: bez e-maila", async () => {
    state.admin = fakeAdmin().client;
    expect(await createInvitedAccount({ status: "idle" }, valid({ token: "zly" }))).toMatchObject({ errors: { invalid: true } });
    state.admin = fakeAdmin({ valid: false }).client;
    expect(await createInvitedAccount({ status: "idle" }, valid())).toMatchObject({ errors: { invalid: true } });
    const admin = fakeAdmin({ matches: false });
    state.admin = admin.client;
    expect(await createInvitedAccount({ status: "idle" }, valid())).toMatchObject({ errors: { mismatch: true } });
    expect(admin.calls.invite).toEqual([]);
  });

  it("zgodny adres: tylko e-mail z linkiem (bez hasła, bez potwierdzania adresu przez serwer), powrót na zaproszenie", async () => {
    const admin = fakeAdmin();
    state.admin = admin.client;
    expect(await createInvitedAccount({ status: "idle" }, valid())).toEqual({ status: "sent", emailMasked: "z***@e***.pl" });
    expect(admin.calls.rpc[1]).toEqual(["coach_invite_email_matches", { p_token: TOKEN, p_email: "zawodnik@example.pl" }]);
    expect(admin.calls.invite).toEqual([
      [
        "zawodnik@example.pl",
        {
          redirectTo: `https://www.wydolni.pl/auth/callback?next=%2Fapp%2Fzaproszenie%2F${TOKEN}`,
          data: { birth_year: "1990", age_confirmed: "true" },
        },
      ],
    ]);
    expect(admin.calls.other).toEqual([]);
    expect(JSON.stringify(admin.calls.invite)).not.toMatch(/password|email_confirm/);
  });

  it("adres powrotu tylko z konfiguracji, nie z nagłówka Host", async () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://www.wydolni.pl");
    const admin = fakeAdmin();
    state.admin = admin.client;
    await createInvitedAccount({ status: "idle" }, valid());
    expect(String((admin.calls.invite[0]?.[1] as { redirectTo: string }).redirectTo)).toMatch(/^https:\/\/www\.wydolni\.pl\/auth\/callback\?/);
  });

  it("błędy GoTrue tylko po kodzie: email_exists = konto istnieje; inny 422 to błąd ogólny; limit wysyłki", async () => {
    state.admin = fakeAdmin({ inviteError: { code: "email_exists", status: 422 } }).client;
    expect(await createInvitedAccount({ status: "idle" }, valid())).toMatchObject({ errors: { exists: true } });
    state.admin = fakeAdmin({ inviteError: { code: "weak_password", status: 422 } }).client;
    expect(await createInvitedAccount({ status: "idle" }, valid())).toMatchObject({ errors: { generic: true } });
    state.admin = fakeAdmin({ inviteError: { status: 422 } }).client;
    expect(await createInvitedAccount({ status: "idle" }, valid())).toMatchObject({ errors: { generic: true } });
    state.admin = fakeAdmin({ inviteError: { code: "over_email_send_rate_limit", status: 429 } }).client;
    expect(await createInvitedAccount({ status: "idle" }, valid())).toMatchObject({ errors: { rateLimited: true } });
  });

  it("limit: 5 prób na 10 minut z jednego adresu IP", async () => {
    state.admin = fakeAdmin({ matches: false }).client;
    for (let i = 0; i < 5; i++) expect(await createInvitedAccount({ status: "idle" }, valid())).toMatchObject({ errors: { mismatch: true } });
    expect(await createInvitedAccount({ status: "idle" }, valid())).toMatchObject({ errors: { rateLimited: true } });
  });
});
