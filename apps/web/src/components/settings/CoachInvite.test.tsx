// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), replace: vi.fn() }) }));
import { STRENGTH_COACH_ATHLETE_CONSENT, STRENGTH_COACH_TERMS } from "@wydolni/core/strength-coach-invite";
import { createStrengthCoachInviteRepo } from "@wydolni/data/strength-coach-invite";
import { fakeSupabase } from "@wydolni/data/testing/fake-supabase";
import { CoachInviteAcceptForm } from "./CoachInviteAccept";
import { CoachInvitePanel, CoachInviteSection } from "./CoachInviteSection";
import { coachInviteEmail, coachInviteToken } from "./coach-invite-schema";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const ATHLETE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const COACH = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const EMAILS = { [ATHLETE]: "zawodnik@example.pl", [COACH]: "trener@example.pl" };
const NOW = () => new Date("2026-11-03T12:00:00Z");

async function mount(node: React.ReactNode) {
  const host = document.createElement("div");
  document.body.append(host);
  await act(async () => createRoot(host).render(node));
  return host;
}

async function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  await act(async () => {
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

const click = (el: Element) => act(async () => (el as HTMLElement).click());
const button = (host: HTMLElement, text: string) => [...host.querySelectorAll("button")].find((b) => b.textContent?.includes(text))!;

afterEach(() => {
  document.body.innerHTML = "";
  vi.unstubAllEnvs();
});

describe("flaga NEXT_PUBLIC_COACH_INVITES_ENABLED", () => {
  it("wyłączona (domyślnie): karta „Trener” się nie pokazuje", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    vi.stubEnv("NEXT_PUBLIC_COACH_INVITES_ENABLED", undefined);
    const host = await mount(<CoachInviteSection />);
    expect(host.innerHTML).toBe("");
  });

  it("włączona: karta się pokazuje (stan ładowania sesji)", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://x.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon");
    vi.stubEnv("NEXT_PUBLIC_COACH_INVITES_ENABLED", "true");
    const host = await mount(<CoachInviteSection />);
    expect(host.textContent).toContain("Trener");
  });
});

describe("karta „Trener” (sportowiec)", () => {
  function setup() {
    const fake = fakeSupabase({ userId: ATHLETE, emails: EMAILS });
    return { fake, repo: createStrengthCoachInviteRepo(fake.client) };
  }

  it("bez zaznaczenia zgody nie tworzy linku; po zaznaczeniu pokazuje link do skopiowania i listę", async () => {
    const { fake, repo } = setup();
    const host = await mount(<CoachInvitePanel repo={repo} origin="https://wydolni.pl" now={NOW} />);
    expect(host.textContent).toContain(STRENGTH_COACH_ATHLETE_CONSENT.text);
    expect(host.textContent).toContain("Nikt nie ma jeszcze dostępu");

    await type(host.querySelector<HTMLInputElement>('input[type="email"]')!, "Trener@Example.pl");
    await click(button(host, "Utwórz link"));
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Zaznacz pole");
    expect(fake.rpcCalls).toEqual([]);

    await click(host.querySelector('input[type="checkbox"]')!);
    await click(button(host, "Utwórz link"));
    const link = host.querySelector<HTMLInputElement>("input[readonly]")!;
    expect(document.activeElement).toBe(link);
    expect(link.value).toMatch(/^https:\/\/wydolni\.pl\/app\/zaproszenie\/[0-9a-f]{64}$/);
    expect(fake.rpcCalls).toEqual([{ fn: "create_strength_coach_invite", args: { p_email: "trener@example.pl" } }]);
    expect(host.textContent).toContain("trener@example.pl");
    expect(host.textContent).toContain("Czeka na przyjęcie");
  });

  it("zły adres: komunikat przy polu, bez wywołania serwera", async () => {
    const { fake, repo } = setup();
    const host = await mount(<CoachInvitePanel repo={repo} origin="https://wydolni.pl" now={NOW} />);
    await type(host.querySelector<HTMLInputElement>('input[type="email"]')!, "bez-malpy");
    await click(host.querySelector('input[type="checkbox"]')!);
    await click(button(host, "Utwórz link"));
    expect(host.textContent).toContain("Sprawdź adres e-mail trenera.");
    expect(fake.rpcCalls).toEqual([]);
  });

  it("własny adres: komunikat z serwera", async () => {
    const { repo } = setup();
    const host = await mount(<CoachInvitePanel repo={repo} origin="https://wydolni.pl" now={NOW} />);
    await type(host.querySelector<HTMLInputElement>('input[type="email"]')!, "zawodnik@example.pl");
    await click(host.querySelector('input[type="checkbox"]')!);
    await click(button(host, "Utwórz link"));
    expect(host.textContent).toContain("To Twój własny adres.");
  });

  it("„Cofnij dostęp” ustawia status 'revoked' i znika z wiersza", async () => {
    const { fake, repo } = setup();
    await repo.createInvite("trener@example.pl");
    const host = await mount(<CoachInvitePanel repo={repo} origin="https://wydolni.pl" now={NOW} />);
    await click(button(host, "Cofnij dostęp"));
    expect(fake.rows("coach_links")[0]?.status).toBe("revoked");
    expect(host.textContent).toContain("Dostęp cofnięty");
    expect(button(host, "Cofnij dostęp")).toBeUndefined();
    expect(document.activeElement?.textContent).toBe("Zaproszenia i trenerzy");
  });

  it("limit oczekujących: komunikat nad przyciskiem, pole e-mail nie jest oznaczone jako błędne", async () => {
    const { repo } = setup();
    for (let i = 0; i < 10; i++) await repo.createInvite(`t${i}@example.pl`);
    const host = await mount(<CoachInvitePanel repo={repo} origin="https://wydolni.pl" now={NOW} />);
    const email = host.querySelector<HTMLInputElement>('input[type="email"]')!;
    await type(email, "kolejny@example.pl");
    await click(host.querySelector('input[type="checkbox"]')!);
    await click(button(host, "Utwórz link"));
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("za dużo oczekujących");
    expect(email.getAttribute("aria-invalid")).not.toBe("true");
  });
});

describe("strona przyjęcia (trener)", () => {
  async function invited() {
    const fake = fakeSupabase({ userId: ATHLETE, emails: EMAILS });
    const repo = createStrengthCoachInviteRepo(fake.client);
    const invite = await repo.createInvite("trener@example.pl");
    if (!invite.ok) throw new Error("invite");
    fake.setUser(COACH);
    return { fake, repo, token: invite.token };
  }

  it("bez „Potwierdzam” nie przyjmuje; po zaznaczeniu sukces i link do listy podopiecznych (nie do kart AI)", async () => {
    const { fake, repo, token } = await invited();
    const host = await mount(<CoachInviteAcceptForm repo={repo} token={token} />);
    expect(host.textContent).toContain(STRENGTH_COACH_TERMS.text);
    await click(button(host, "Przyjmij zaproszenie"));
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Potwierdzam");
    expect(fake.rpcCalls.at(-1)?.fn).toBe("create_strength_coach_invite");

    await click(host.querySelector('input[type="checkbox"]')!);
    await click(button(host, "Przyjmij zaproszenie"));
    expect(host.textContent).toContain("Masz dostęp do planu siłowego zawodnika");
    expect(host.querySelector('a[href="/app/trener/podopieczni"]')).not.toBeNull();
    expect(fake.rows("coach_links")[0]?.status).toBe("active");
  });

  it("użyty token: jeden neutralny komunikat", async () => {
    const { repo, token } = await invited();
    await repo.accept(token);
    const host = await mount(<CoachInviteAcceptForm repo={repo} token={token} />);
    await click(host.querySelector('input[type="checkbox"]')!);
    await click(button(host, "Przyjmij zaproszenie"));
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Nie udało się przyjąć zaproszenia");
    expect(host.textContent).not.toContain("Masz dostęp");
    // nie ślepa uliczka: inne konto albo panel trenera
    expect(button(host, "Zaloguj się innym kontem")).toBeDefined();
    expect(host.querySelector('a[href="/app/trener/podopieczni"]')).not.toBeNull();
  });
});

describe("schematy Zod", () => {
  it("e-mail i token", () => {
    expect(coachInviteEmail.safeParse(" A@B.pl ").data).toBe("a@b.pl");
    expect(coachInviteEmail.safeParse("x").success).toBe(false);
    expect(coachInviteToken.safeParse("a".repeat(64)).success).toBe(true);
    expect(coachInviteToken.safeParse("a".repeat(65)).success).toBe(false);
  });
});
