// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const signInWithPassword = vi.fn();
const signInWithOtp = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push() {}, replace() {}, refresh() {} }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/",
}));
const fakeClient = () => ({
  auth: {
    signInWithPassword,
    signInWithOtp,
    getSession: async () => ({ data: { session: null } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
  },
});
vi.mock("@/lib/supabase/client", () => ({ browserClient: () => fakeClient() }));
vi.mock("@/lib/supabase/client-lazy", () => ({ loadBrowserClient: async () => fakeClient() }));

import { LoginForm } from "./LoginForm";

let host: HTMLDivElement;
let root: Root;

async function setup() {
  await act(async () => root.render(<LoginForm providers={[]} registration localMode />));
}
async function submit() {
  await act(async () => {
    host.querySelector("form")?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
  });
}
async function type(name: string, value: string) {
  const input = host.querySelector<HTMLInputElement>(`input[name="${name}"]`)!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

describe("LoginForm: walidacja lokalna", () => {
  beforeEach(() => {
    signInWithPassword.mockReset();
    signInWithOtp.mockReset();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
  });

  it("puste pola pokazują oba błędy i nie pytają serwera", async () => {
    await setup();
    await submit();
    expect(host.textContent).toContain("Wpisz poprawny adres e-mail.");
    expect(host.textContent).toContain("Wpisz hasło.");
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("poprawny e-mail i puste hasło: tylko błąd hasła, bez wywołania serwera", async () => {
    await setup();
    await type("email", "ala@example.com");
    await submit();
    expect(host.textContent).not.toContain("Wpisz poprawny adres e-mail.");
    expect(host.textContent).toContain("Wpisz hasło.");
    expect(signInWithPassword).not.toHaveBeenCalled();
  });

  it("wpisanie hasła czyści błąd", async () => {
    await setup();
    await submit();
    await type("password", "x");
    expect(host.textContent).not.toContain("Wpisz hasło.");
  });

  it("wypełnione pola idą do serwera", async () => {
    signInWithPassword.mockResolvedValue({ error: null });
    await setup();
    await type("email", "ala@example.com");
    await type("password", "tajne-haslo");
    await submit();
    expect(signInWithPassword).toHaveBeenCalledWith({ email: "ala@example.com", password: "tajne-haslo" });
  });

  it("tryb linku z e-maila nie wymaga hasła", async () => {
    signInWithOtp.mockResolvedValue({ error: null });
    await setup();
    const toggle = [...host.querySelectorAll("button")].find((b) => b.textContent === "Zaloguj się linkiem z e-maila")!;
    await act(async () => toggle.click());
    await type("email", "ala@example.com");
    await submit();
    expect(host.textContent).not.toContain("Wpisz hasło.");
    expect(signInWithOtp).toHaveBeenCalledTimes(1);
  });
});
