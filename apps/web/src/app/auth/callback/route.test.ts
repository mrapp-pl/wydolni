import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  verifyOtp: vi.fn<(args: unknown) => Promise<{ error: unknown }>>(),
  exchangeCodeForSession: vi.fn<(code: string) => Promise<{ error: unknown }>>(),
}));
vi.mock("@/lib/supabase/server", () => ({ serverClient: async () => ({ auth }) }));

import { GET } from "./route";

const TOKEN = "a".repeat(64);
const call = (query: string) => GET(new NextRequest(`https://www.wydolni.pl/auth/callback?${query}`));

beforeEach(() => {
  auth.verifyOtp.mockReset();
  auth.verifyOtp.mockResolvedValue({ error: null });
  auth.exchangeCodeForSession.mockReset();
});

describe("/auth/callback", () => {
  it("e-mail zaproszenia (type=invite, token_hash): weryfikacja i powrót na stronę zaproszenia", async () => {
    const response = await call(`next=%2Fapp%2Fzaproszenie%2F${TOKEN}&token_hash=h123&type=invite`);
    expect(auth.verifyOtp).toHaveBeenCalledWith({ token_hash: "h123", type: "invite" });
    expect(response.headers.get("location")).toBe(`https://www.wydolni.pl/app/zaproszenie/${TOKEN}`);
  });

  it("zły albo zużyty link zaproszenia: logowanie z komunikatem, bez sesji", async () => {
    auth.verifyOtp.mockResolvedValue({ error: { message: "expired" } });
    const response = await call(`next=%2Fapp%2Fzaproszenie%2F${TOKEN}&token_hash=h123&type=invite`);
    expect(response.headers.get("location")).toBe("https://www.wydolni.pl/logowanie?blad=link");
  });

  it("next tylko w obrębie serwisu (bez otwartego przekierowania)", async () => {
    for (const next of ["https%3A%2F%2Fevil.example%2F", "%2F%2Fevil.example", "%2F%5Cevil.example"]) {
      const response = await call(`next=${next}&token_hash=h&type=invite`);
      expect(response.headers.get("location")).toBe("https://www.wydolni.pl/app");
    }
  });

  it("nieznany typ linku: odrzucony", async () => {
    const response = await call("token_hash=h&type=cokolwiek");
    expect(auth.verifyOtp).not.toHaveBeenCalled();
    expect(response.headers.get("location")).toBe("https://www.wydolni.pl/logowanie?blad=link");
  });
});
