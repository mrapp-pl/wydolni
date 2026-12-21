import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  enabled: true,
  ip: "10.0.0.1",
  admin: null as unknown,
  server: null as unknown,
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-forwarded-for": state.ip }) }));
vi.mock("@/lib/supabase/config", () => ({ coachInvitesEnabled: () => state.enabled }));
vi.mock("@/lib/supabase/admin", () => ({ adminClient: () => state.admin }));
vi.mock("@/lib/supabase/server", () => ({ serverClient: async () => state.server }));

import { createInvitedAccount } from "./actions";

const TOKEN = "a".repeat(64);
let ipCounter = 0;

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}
const valid = (extra: Record<string, string> = {}) =>
  form({ token: TOKEN, email: "Zawodnik@Example.pl", password: "haslo1234", birthYear: "1990", ageConfirmed: "on", ...extra });

function fakeAdmin(opts: { valid?: boolean; matches?: boolean; createError?: { code?: string; status?: number } | null } = {}) {
  const calls: { rpc: [string, unknown][]; createUser: unknown[] } = { rpc: [], createUser: [] };
  const client = {
    async rpc(fn: string, args: unknown) {
      calls.rpc.push([fn, args]);
      if (fn === "coach_invite_preview") return { data: [{ valid: opts.valid ?? true }], error: null };
      return { data: opts.matches ?? true, error: null };
    },
    auth: {
      admin: {
        async createUser(args: unknown) {
          calls.createUser.push(args);
          return { data: {}, error: opts.createError ?? null };
        },
      },
    },
  };
  return { client, calls };
}

function fakeServer(error: unknown = null) {
  const signIn = vi.fn(async () => ({ error }));
  return { client: { auth: { signInWithPassword: signIn } }, signIn };
}

beforeEach(() => {
  state.enabled = true;
  state.ip = `10.0.0.${++ipCounter}`;
  state.admin = null;
  state.server = null;
});

describe("createInvitedAccount (konto z zaproszenia trenera)", () => {
  it("flaga wyłączona albo brak klucza serwisowego: nic nie robi (fail-closed)", async () => {
    state.enabled = false;
    expect(await createInvitedAccount({ status: "idle" }, valid())).toMatchObject({ status: "error", errors: { unavailable: true } });
    state.enabled = true;
    expect(await createInvitedAccount({ status: "idle" }, valid())).toMatchObject({ status: "error", errors: { unavailable: true } });
  });

  it("walidacja jak przy rejestracji: hasło, rok, 16+; hasło i rok nie wracają do formularza", async () => {
    const admin = fakeAdmin();
    state.admin = admin.client;
    const result = await createInvitedAccount({ status: "idle" }, valid({ password: "x", ageConfirmed: "" }));
    expect(result).toMatchObject({ status: "error", errors: { password: true, age: true }, email: "Zawodnik@Example.pl" });
    expect(JSON.stringify(result)).not.toContain("1990");
    expect(admin.calls.rpc).toEqual([]);
  });

  it("zły token, nieważne zaproszenie i inny adres niż w zaproszeniu", async () => {
    state.admin = fakeAdmin().client;
    expect(await createInvitedAccount({ status: "idle" }, valid({ token: "zly" }))).toMatchObject({ errors: { invalid: true } });
    state.admin = fakeAdmin({ valid: false }).client;
    expect(await createInvitedAccount({ status: "idle" }, valid())).toMatchObject({ errors: { invalid: true } });
    const admin = fakeAdmin({ matches: false });
    state.admin = admin.client;
    expect(await createInvitedAccount({ status: "idle" }, valid())).toMatchObject({ errors: { mismatch: true } });
    expect(admin.calls.createUser).toEqual([]);
  });

  it("zgodny adres: konto z potwierdzonym adresem i wiekiem w metadanych, potem logowanie", async () => {
    const admin = fakeAdmin();
    const server = fakeServer();
    state.admin = admin.client;
    state.server = server.client;
    expect(await createInvitedAccount({ status: "idle" }, valid())).toEqual({ status: "created" });
    expect(admin.calls.rpc[1]).toEqual(["coach_invite_email_matches", { p_token: TOKEN, p_email: "zawodnik@example.pl" }]);
    expect(admin.calls.createUser).toEqual([
      { email: "zawodnik@example.pl", password: "haslo1234", email_confirm: true, user_metadata: { birth_year: "1990", age_confirmed: "true" } },
    ]);
    expect(server.signIn).toHaveBeenCalledWith({ email: "zawodnik@example.pl", password: "haslo1234" });
  });

  it("istniejące konto: komunikat „zaloguj się”", async () => {
    state.admin = fakeAdmin({ createError: { code: "email_exists", status: 422 } }).client;
    expect(await createInvitedAccount({ status: "idle" }, valid())).toMatchObject({ errors: { exists: true } });
  });

  it("limit: 5 prób na 10 minut z jednego adresu IP", async () => {
    state.admin = fakeAdmin({ matches: false }).client;
    for (let i = 0; i < 5; i++) expect(await createInvitedAccount({ status: "idle" }, valid())).toMatchObject({ errors: { mismatch: true } });
    expect(await createInvitedAccount({ status: "idle" }, valid())).toMatchObject({ errors: { rateLimited: true } });
  });
});
