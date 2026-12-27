import { afterEach, describe, expect, it, vi } from "vitest";
import { accountsEnabled, coachInvitesEnabled, oauthProviders, panelRequiresLogin, registrationEnabled, supabaseConfig } from "./config";

const CONFIGURED = { NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" };

function env(values: Record<string, string>) {
  for (const key of [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "NEXT_PUBLIC_AUTH_APPLE_ENABLED",
    "NEXT_PUBLIC_AUTH_GOOGLE_ENABLED",
    "NEXT_PUBLIC_LOCAL_MODE",
    "REGISTRATION_ENABLED",
    "NEXT_PUBLIC_COACH_INVITES_ENABLED",
  ]) {
    vi.stubEnv(key, undefined);
  }
  for (const [key, value] of Object.entries(values)) vi.stubEnv(key, value);
}

afterEach(() => vi.unstubAllEnvs());

describe("supabaseConfig / accountsEnabled", () => {
  it("jest wyłączone bez adresu lub klucza (fail-closed)", () => {
    env({});
    expect(supabaseConfig()).toBeNull();
    env({ NEXT_PUBLIC_SUPABASE_URL: "https://x.supabase.co" });
    expect(accountsEnabled()).toBe(false);
    env({ NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" });
    expect(accountsEnabled()).toBe(false);
  });

  it("traktuje puste i białe znaki jak brak konfiguracji", () => {
    env({ NEXT_PUBLIC_SUPABASE_URL: "  ", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon" });
    expect(supabaseConfig()).toBeNull();
  });

  it("zwraca przycięty adres i klucz", () => {
    env({ NEXT_PUBLIC_SUPABASE_URL: " https://x.supabase.co ", NEXT_PUBLIC_SUPABASE_ANON_KEY: " anon " });
    expect(supabaseConfig()).toEqual({ url: "https://x.supabase.co", anonKey: "anon" });
  });
});

describe("oauthProviders", () => {
  it("domyślnie żaden dostawca", () => {
    env({});
    expect(oauthProviders()).toEqual([]);
  });

  it("włącza tylko dokładnie „true”", () => {
    env({ NEXT_PUBLIC_AUTH_GOOGLE_ENABLED: "true", NEXT_PUBLIC_AUTH_APPLE_ENABLED: "1" });
    expect(oauthProviders()).toEqual(["google"]);
    env({ NEXT_PUBLIC_AUTH_GOOGLE_ENABLED: " true ", NEXT_PUBLIC_AUTH_APPLE_ENABLED: "true" });
    expect(oauthProviders()).toEqual(["apple", "google"]);
  });
});

describe("panelRequiresLogin", () => {
  it("bez kont panel działa lokalnie", () => {
    env({});
    expect(panelRequiresLogin()).toBe(false);
  });

  it("z kontami wymaga logowania, chyba że jawnie NEXT_PUBLIC_LOCAL_MODE=true", () => {
    env(CONFIGURED);
    expect(panelRequiresLogin()).toBe(true);
    env({ ...CONFIGURED, NEXT_PUBLIC_LOCAL_MODE: "false" });
    expect(panelRequiresLogin()).toBe(true);
    env({ ...CONFIGURED, NEXT_PUBLIC_LOCAL_MODE: "true" });
    expect(panelRequiresLogin()).toBe(false);
  });
});

describe("registrationEnabled", () => {
  it("domyślnie zamknięta", () => {
    env(CONFIGURED);
    expect(registrationEnabled()).toBe(false);
  });

  it("otwiera ją tylko REGISTRATION_ENABLED=true przy działających kontach", () => {
    env({ ...CONFIGURED, REGISTRATION_ENABLED: "true" });
    expect(registrationEnabled()).toBe(true);
    env({ REGISTRATION_ENABLED: "true" });
    expect(registrationEnabled()).toBe(false);
    env({ ...CONFIGURED, REGISTRATION_ENABLED: "yes" });
    expect(registrationEnabled()).toBe(false);
  });
});

describe("coachInvitesEnabled", () => {
  it("domyślnie wyłączone, także z kontami (fail-closed)", () => {
    env({});
    expect(coachInvitesEnabled()).toBe(false);
    env(CONFIGURED);
    expect(coachInvitesEnabled()).toBe(false);
    env({ ...CONFIGURED, NEXT_PUBLIC_COACH_INVITES_ENABLED: "1" });
    expect(coachInvitesEnabled()).toBe(false);
  });

  it("bez kont nie włącza się nawet z flagą", () => {
    env({ NEXT_PUBLIC_COACH_INVITES_ENABLED: "true" });
    expect(coachInvitesEnabled()).toBe(false);
  });

  it("włącza tylko dokładne „true” przy działających kontach", () => {
    env({ ...CONFIGURED, NEXT_PUBLIC_COACH_INVITES_ENABLED: " true " });
    expect(coachInvitesEnabled()).toBe(true);
  });
});
