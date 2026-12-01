import { describe, expect, it, vi } from "vitest";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/lib/supabase/config", () => ({ registrationEnabled: () => true }));
vi.mock("@/lib/supabase/server", () => ({ serverClient: async () => null }));

import { register } from "./actions";

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

describe("register: stan błędu", () => {
  it("zwraca wpisany e-mail, ale nie hasło ani rok urodzenia", async () => {
    const state = await register(
      { status: "idle" },
      form({ email: "ania@example.com", password: "x", birthYear: "1990", ageConfirmed: "on" }),
    );
    expect(state.status).toBe("error");
    if (state.status !== "error") return;
    expect(state.email).toBe("ania@example.com");
    expect(state.errors.password).toBe(true);
    const json = JSON.stringify(state);
    expect(json).not.toContain("1990");
    expect(json).not.toContain('"password":"');
  });
});
