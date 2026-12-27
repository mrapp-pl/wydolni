import { afterEach, describe, expect, it, vi } from "vitest";

const notFound = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
);
vi.mock("next/navigation", () => ({ notFound }));
// Strona importuje (przez formularz konta) akcję serwera z klientem serwisowym — w teście bez niej.
vi.mock("./actions", () => ({ createInvitedAccount: vi.fn() }));

import CoachInvitePage from "./page";

const props = { params: Promise.resolve({ token: "a".repeat(64) }), searchParams: Promise.resolve({}) };

afterEach(() => {
  vi.unstubAllEnvs();
  notFound.mockClear();
});

function env(enabled: string | undefined) {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
  vi.stubEnv("NEXT_PUBLIC_COACH_INVITES_ENABLED", enabled);
}

describe("/app/zaproszenie/[token]", () => {
  it("flaga wyłączona (domyślnie): 404", () => {
    env(undefined);
    expect(() => CoachInvitePage(props)).toThrow("NEXT_NOT_FOUND");
    env("false");
    expect(() => CoachInvitePage(props)).toThrow("NEXT_NOT_FOUND");
  });

  it("flaga włączona: strona się renderuje", () => {
    env("true");
    expect(CoachInvitePage(props)).toBeTruthy();
    expect(notFound).not.toHaveBeenCalled();
  });
});
