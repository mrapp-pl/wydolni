// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push, replace: vi.fn() }) }));
vi.mock("@/app/app/zaproszenie/[token]/actions", () => ({ createInvitedAccount: vi.fn() }));
import { ALL_COACH_SCOPE_GROUPS, COACH_TERMS, COACH_ZONES_WRITE_CONSENT, coachSharingConsent, coachSharingConsentHash, DEFAULT_COACH_SCOPE_GROUPS, permissionsForGroups } from "@wydolni/core/coach-invite";
import { coachInviteDetails, createCoachInviteRepo, type InviteDetails } from "@wydolni/data/coach-invite";
import { createProfileRepo } from "@wydolni/data/profile";
import { createStrengthCoachInviteRepo } from "@wydolni/data/strength-coach-invite";
import { fakeSupabase, seedProfile } from "@wydolni/data/testing/fake-supabase";
import type { InviteSignupState } from "@/app/app/zaproszenie/[token]/actions";
import { InviteAthletePanel } from "@/components/coach-invite/InviteAthleteCard";
import { InviteSignupForm } from "@/components/coach-invite/InviteSignupForm";
import { getStore } from "@/lib/data";
import { CoachInviteAcceptForm, InviteSignedOut } from "./CoachInviteAccept";
import { CoachInvitePanel, CoachInviteSection } from "./CoachInviteSection";
import { coachInviteEmail, coachInviteToken } from "./coach-invite-schema";
import { seriousViolations } from "@/test/axe";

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
const checkbox = (host: HTMLElement, label: string) =>
  [...host.querySelectorAll("label")].find((l) => l.textContent?.includes(label))!.querySelector<HTMLInputElement>('input[type="checkbox"]')!;

function fake(userId = ATHLETE) {
  const f = fakeSupabase({ userId, emails: EMAILS });
  seedProfile(f, ATHLETE, { display_name: "Ola" });
  seedProfile(f, COACH, { display_name: "Marek" });
  return f;
}

beforeEach(() => push.mockReset());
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

describe("karta „Trener” (sportowiec zaprasza trenera)", () => {
  it("domyślnie pełny zakres; bez zgody nic nie wysyła; po zgodzie link, zakres i hash treści", async () => {
    const f = fake();
    const host = await mount(<CoachInvitePanel repo={createCoachInviteRepo(f.client)} origin="https://wydolni.pl" now={NOW} />);
    expect(checkbox(host, "Dieta (podgląd)").checked).toBe(true);
    expect(checkbox(host, "Treningi i analizy z tętnem").checked).toBe(true);
    expect(host.textContent).toContain(coachSharingConsent(DEFAULT_COACH_SCOPE_GROUPS).text);
    expect(host.textContent).toContain("0.2-beta");
    expect(host.textContent).toContain("Nikt nie ma jeszcze dostępu");

    await type(host.querySelector<HTMLInputElement>('input[type="email"]')!, "Trener@Example.pl");
    await click(button(host, "Utwórz link"));
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Zaznacz pole pod tekstem zgody");
    expect(f.rpcCalls).toEqual([]);

    await click(checkbox(host, "Wyrażam zgodę i udostępniam"));
    await click(button(host, "Utwórz link"));
    const link = host.querySelector<HTMLInputElement>("input[readonly]")!;
    expect(document.activeElement).toBe(link);
    expect(link.value).toMatch(/^https:\/\/wydolni\.pl\/app\/zaproszenie\/[0-9a-f]{64}$/);
    expect(f.rpcCalls[0]).toEqual({
      fn: "invite_coach",
      args: {
        p_email: "trener@example.pl",
        p_permissions: permissionsForGroups(DEFAULT_COACH_SCOPE_GROUPS),
        p_consent_version: "ZGODA-TRENER-PELNA@0.2-beta",
        p_consent_hash: coachSharingConsentHash(DEFAULT_COACH_SCOPE_GROUPS),
      },
    });
    expect(host.textContent).toContain("trener@example.pl");
    expect(host.textContent).toContain("Czeka na przyjęcie");
    expect(host.textContent).toContain("Zakres: Treningi i analizy z tętnem, Plan biegowy (podgląd i edycja)");
  });

  it("zmiana zakresu zmienia treść zgody i zdejmuje zaznaczenie; pusty zakres = komunikat", async () => {
    const f = fake();
    const host = await mount(<CoachInvitePanel repo={createCoachInviteRepo(f.client)} origin="https://wydolni.pl" now={NOW} />);
    await click(checkbox(host, "Wyrażam zgodę i udostępniam"));
    await click(checkbox(host, "Dieta (podgląd)"));
    expect(host.textContent).not.toContain("dziennik żywienia");
    expect(checkbox(host, "Wyrażam zgodę i udostępniam").checked).toBe(false);
    for (const group of ["Treningi", "Plan biegowy", "Strefy", "Starty", "Zdrowie", "Siłownia"]) await click(checkbox(host, group));
    await type(host.querySelector<HTMLInputElement>('input[type="email"]')!, "trener@example.pl");
    await click(button(host, "Utwórz link"));
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("przynajmniej jedną");
    expect(f.rpcCalls).toEqual([]);
  });

  it("„Cofnij dostęp” ustawia status 'revoked'; fokus na nagłówku listy", async () => {
    const f = fake();
    const repo = createCoachInviteRepo(f.client);
    await repo.inviteCoach("trener@example.pl", ["strength"]);
    const host = await mount(<CoachInvitePanel repo={repo} origin="https://wydolni.pl" now={NOW} />);
    expect(host.textContent).toContain("Zakres: Siłownia (podgląd i edycja)");
    await click(button(host, "Cofnij dostęp"));
    expect(f.rows("coach_links")[0]?.status).toBe("revoked");
    expect(host.textContent).toContain("Dostęp cofnięty");
    expect(document.activeElement?.textContent).toBe("Trenerzy i zaproszenia");
  });

  it("an active coach: withdrawing access asks first; cancelling keeps it", async () => {
    HTMLDialogElement.prototype.showModal ||= function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
    HTMLDialogElement.prototype.close ||= function (this: HTMLDialogElement) { this.removeAttribute("open"); };
    const f = fake();
    const repo = createCoachInviteRepo(f.client);
    await repo.inviteCoach("trener@example.pl", ["plan"]);
    Object.assign(f.rows("coach_links")[0]!, { status: "active", coach_id: COACH, accepted_at: NOW().toISOString() });
    const host = await mount(<CoachInvitePanel repo={repo} origin="https://wydolni.pl" now={NOW} />);
    const dialog = host.querySelector("dialog")!;
    await click(button(host, "Cofnij dostęp"));
    expect(dialog.textContent).toContain("Cofnąć dostęp (Marek)?");
    await click(button(dialog, "Anuluj"));
    expect(f.rows("coach_links")[0]?.status).toBe("active");
    await click(button(host, "Cofnij dostęp"));
    await click(button(dialog, "Cofnij dostęp"));
    expect(f.rows("coach_links")[0]?.status).toBe("revoked");
  });

  it("zły i własny adres: komunikat przy polu", async () => {
    const f = fake();
    const host = await mount(<CoachInvitePanel repo={createCoachInviteRepo(f.client)} origin="https://wydolni.pl" now={NOW} />);
    await type(host.querySelector<HTMLInputElement>('input[type="email"]')!, "bez-malpy");
    await click(checkbox(host, "Wyrażam zgodę i udostępniam"));
    await click(button(host, "Utwórz link"));
    expect(host.textContent).toContain("Sprawdź adres e-mail trenera.");
    await type(host.querySelector<HTMLInputElement>('input[type="email"]')!, "zawodnik@example.pl");
    await click(button(host, "Utwórz link"));
    expect(host.textContent).toContain("To Twój własny adres.");
  });
});

describe("wpisywanie wyników badań i stref: osobna decyzja sportowca", () => {
  const LABEL = "Wpisywanie wyników badań i stref";

  it("w zaproszeniu: odznaczone na start, osobny akapit zgody dopiero po zaznaczeniu, tylko razem z podglądem stref", async () => {
    const f = fake();
    const host = await mount(<CoachInvitePanel repo={createCoachInviteRepo(f.client)} origin="https://wydolni.pl" now={NOW} />);
    expect(checkbox(host, LABEL).checked).toBe(false);
    expect(host.textContent).not.toContain("Osobno pozwalam temu trenerowi");
    await click(checkbox(host, "Wyrażam zgodę i udostępniam"));
    await click(checkbox(host, LABEL));
    expect(host.textContent).toContain(coachSharingConsent(ALL_COACH_SCOPE_GROUPS).text);
    // Inna treść = zgoda od nowa.
    expect(checkbox(host, "Wyrażam zgodę i udostępniam").checked).toBe(false);
    await click(checkbox(host, "Strefy i wyniki badań"));
    expect(checkbox(host, LABEL).checked).toBe(false);
    expect(checkbox(host, LABEL).disabled).toBe(true);
    expect(host.textContent).toContain("Najpierw zaznacz „Strefy i wyniki badań”.");
    expect(host.textContent).not.toContain("Osobno pozwalam temu trenerowi");
  });

  it("trener prosi o to osobno; sportowiec widzi pozycję odznaczoną i bez zaznaczenia jej nie udostępnia", async () => {
    const f = fake(COACH);
    const host = await mount(<InviteAthletePanel repo={createCoachInviteRepo(f.client)} origin="https://wydolni.pl" now={NOW} />);
    expect(checkbox(host, "Poproś też o wpisywanie").checked).toBe(false);
    await type(host.querySelector<HTMLInputElement>('input[type="email"]')!, "zawodnik@example.pl");
    await click(checkbox(host, "Poproś też o wpisywanie"));
    await click(checkbox(host, "Potwierdzam"));
    await click(button(host, "Utwórz link"));
    expect(f.rpcCalls[0]?.args.p_permissions).toContain("zones_write");
    const token = host.querySelector<HTMLInputElement>("input[readonly]")!.value.split("/").at(-1)!;

    f.setUser(ATHLETE);
    const details = await coachInviteDetails(f.client, token);
    if (!details.ok) throw new Error("details");
    const accept = await mount(<CoachInviteAcceptForm repo={createCoachInviteRepo(f.client)} token={token} invite={details.invite} />);
    expect(checkbox(accept, LABEL).checked).toBe(false);
    await click(checkbox(accept, "Wyrażam zgodę i udostępniam"));
    await click(button(accept, "Przyjmij zaproszenie"));
    expect(f.rpcCalls.at(-1)?.args.p_permissions).toEqual(permissionsForGroups(DEFAULT_COACH_SCOPE_GROUPS));
    expect(f.rows("coach_links")[0]?.permissions).not.toContain("zones_write");
  });

  it("istniejący trener: włączenie wymaga osobnej zgody, wyłączenie to jedno kliknięcie", async () => {
    const f = fake();
    const repo = createCoachInviteRepo(f.client);
    const invite = await repo.inviteCoach("trener@example.pl", ["zones"]);
    if (!invite.ok) throw new Error("invite");
    f.setUser(COACH);
    await repo.acceptAsCoach(invite.token);
    f.setUser(ATHLETE);
    const host = await mount(<CoachInvitePanel repo={repo} origin="https://wydolni.pl" now={NOW} />);
    expect(host.textContent).toContain("Trener widzi Twoje strefy, ale ich nie wpisuje.");
    await click(button(host, "Pozwól wpisywać strefy"));
    expect(host.textContent).toContain(COACH_ZONES_WRITE_CONSENT.text);
    await click(button(host, "Zapisz zgodę"));
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Zaznacz pole pod tekstem zgody");
    expect(f.rows("coach_links")[0]?.permissions).toEqual(["zones_read"]);

    await click(checkbox(host, COACH_ZONES_WRITE_CONSENT.checkbox));
    await click(button(host, "Zapisz zgodę"));
    expect(f.rows("coach_links")[0]?.permissions).toEqual(["zones_read", "zones_write"]);
    expect(host.querySelector('[role="status"]')?.textContent).toContain("Zgoda zapisana.");

    await click(button(host, "Wyłącz wpisywanie stref"));
    expect(f.rows("coach_links")[0]?.permissions).toEqual(["zones_read"]);
    expect(f.rows("coach_links")[0]?.status).toBe("active");
    expect(host.querySelector('[role="status"]')?.textContent).toContain("Wyłączone.");
  });

  it("nieudany zapis: komunikat, stan bez zmian", async () => {
    const f = fake();
    const repo = createCoachInviteRepo(f.client);
    const invite = await repo.inviteCoach("trener@example.pl", ["zones", "zonesWrite"]);
    if (!invite.ok) throw new Error("invite");
    f.setUser(COACH);
    await repo.acceptAsCoach(invite.token);
    f.setUser(ATHLETE);
    const broken = { ...repo, withdrawZonesWrite: async () => ({ ok: false, reason: "failed" }) as const };
    const host = await mount(<CoachInvitePanel repo={broken} origin="https://wydolni.pl" now={NOW} />);
    await click(button(host, "Wyłącz wpisywanie stref"));
    expect(host.textContent).toContain("Nie udało się zapisać zmiany.");
    expect(host.textContent).toContain("Trener może wpisywać wyniki badań i strefy.");
  });
});

describe("„Zaproś podopiecznego” (trener zaprasza sportowca)", () => {
  it("bez „Potwierdzam” nic nie wysyła; potem link, warunki w RPC i lista oczekujących z cofnięciem", async () => {
    const f = fake(COACH);
    const host = await mount(<InviteAthletePanel repo={createCoachInviteRepo(f.client)} origin="https://wydolni.pl" now={NOW} />);
    expect(host.textContent).toContain(COACH_TERMS.text);
    await type(host.querySelector<HTMLInputElement>('input[type="email"]')!, "zawodnik@example.pl");
    await click(button(host, "Utwórz link"));
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Potwierdzam");
    expect(f.rpcCalls).toEqual([]);
    await click(checkbox(host, "Potwierdzam"));
    await click(button(host, "Utwórz link"));
    expect(host.querySelector<HTMLInputElement>("input[readonly]")?.value).toMatch(/\/app\/zaproszenie\/[0-9a-f]{64}$/);
    expect(f.rpcCalls[0]?.fn).toBe("invite_athlete");
    expect(host.textContent).toContain("Czekają na przyjęcie");
    await click(button(host, "Cofnij zaproszenie"));
    expect(f.rows("coach_links")[0]?.status).toBe("revoked");
    expect(host.textContent).toContain("Zaproszenie cofnięte.");
  });
});

describe("strona przyjęcia", () => {
  async function details(f: ReturnType<typeof fake>, token: string): Promise<InviteDetails> {
    const result = await coachInviteDetails(f.client, token);
    if (!result.ok) throw new Error("details");
    return result.invite;
  }

  it("trener: zakres do odczytu, bez „Potwierdzam” nie przyjmuje, po przyjęciu przejście do podopiecznych", async () => {
    const f = fake();
    const invite = await createCoachInviteRepo(f.client).inviteCoach("trener@example.pl", ["plan", "nutrition"]);
    if (!invite.ok) throw new Error("invite");
    f.setUser(COACH);
    const host = await mount(<CoachInviteAcceptForm repo={createCoachInviteRepo(f.client)} token={invite.token} invite={await details(f, invite.token)} />);
    expect(host.querySelector('ul[aria-label="Co zobaczysz"]')?.textContent).toBe("Plan biegowy (podgląd i edycja)Dieta (podgląd)");
    expect(host.textContent).toContain(COACH_TERMS.text);
    await click(button(host, "Przyjmij zaproszenie"));
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("Potwierdzam");
    await click(checkbox(host, "Potwierdzam"));
    await click(button(host, "Przyjmij zaproszenie"));
    expect(host.textContent).toContain("Masz dostęp do danych zawodnika");
    expect(push).toHaveBeenCalledWith("/app/trener/podopieczni");
    expect(f.rows("coach_links")[0]?.status).toBe("active");
  });

  it("stary link tylko do planu siłowego dalej działa (ścieżka trenera)", async () => {
    const f = fake();
    const invite = await createStrengthCoachInviteRepo(f.client).createInvite("trener@example.pl");
    if (!invite.ok) throw new Error("invite");
    f.setUser(COACH);
    const host = await mount(<CoachInviteAcceptForm repo={createCoachInviteRepo(f.client)} token={invite.token} invite={await details(f, invite.token)} />);
    expect(host.textContent).toContain("Siłownia (podgląd i edycja)");
    await click(checkbox(host, "Potwierdzam"));
    await click(button(host, "Przyjmij zaproszenie"));
    expect(f.rows("coach_links")[0]?.status).toBe("active");
  });

  it("sportowiec bez imienia zostaje na ekranie z linią o imieniu i przyciskiem dalej", async () => {
    const f = fake(COACH);
    const invite = await createCoachInviteRepo(f.client).inviteAthlete("zawodnik@example.pl", ["plan"]);
    if (!invite.ok) throw new Error("invite");
    f.setUser(ATHLETE);
    await createProfileRepo(getStore()).save({ birthYear: 1990, ageConfirmed: true });
    const host = await mount(<CoachInviteAcceptForm repo={createCoachInviteRepo(f.client)} token={invite.token} invite={await details(f, invite.token)} />);
    await click(checkbox(host, "Wyrażam zgodę i udostępniam"));
    await click(button(host, "Przyjmij zaproszenie"));
    expect(f.rows("coach_links")[0]?.status).toBe("active");
    expect(push).not.toHaveBeenCalled();
    expect(host.querySelector('a[href="/app"]')).not.toBeNull();
    window.localStorage.clear();
  });

  it("sportowiec: wybór w granicach propozycji, zgoda wymagana, po przyjęciu pulpit", async () => {
    const f = fake(COACH);
    const invite = await createCoachInviteRepo(f.client).inviteAthlete("zawodnik@example.pl", ["plan", "wellness", "nutrition"]);
    if (!invite.ok) throw new Error("invite");
    f.setUser(ATHLETE);
    const host = await mount(<CoachInviteAcceptForm repo={createCoachInviteRepo(f.client)} token={invite.token} invite={await details(f, invite.token)} />);
    expect(host.querySelectorAll('fieldset input[type="checkbox"]').length).toBe(3);
    await click(checkbox(host, "Zdrowie"));
    await click(button(host, "Przyjmij zaproszenie"));
    expect(host.querySelector('[role="alert"]')?.textContent).toContain("tekstem zgody");
    await click(checkbox(host, "Wyrażam zgodę i udostępniam"));
    await click(button(host, "Przyjmij zaproszenie"));
    expect(f.rpcCalls.at(-1)).toMatchObject({
      fn: "accept_invite_as_athlete",
      args: { p_permissions: ["plan_read", "plan_write", "nutrition_read"], p_consent_hash: coachSharingConsentHash(["plan", "nutrition"]) },
    });
    expect(push).toHaveBeenCalledWith("/app");
  });

  it("użyty token: jeden neutralny komunikat i wyjście (inne konto, panel)", async () => {
    const f = fake();
    const invite = await createCoachInviteRepo(f.client).inviteCoach("trener@example.pl", ["plan"]);
    if (!invite.ok) throw new Error("invite");
    f.setUser(COACH);
    const repo = createCoachInviteRepo(f.client);
    const invited = await details(f, invite.token);
    await repo.acceptAsCoach(invite.token);
    const host = await mount(<CoachInviteAcceptForm repo={repo} token={invite.token} invite={invited} />);
    await click(checkbox(host, "Potwierdzam"));
    await click(button(host, "Przyjmij zaproszenie"));
    expect(host.textContent).toContain("Nie udało się przyjąć zaproszenia");
    expect(button(host, "Zaloguj się innym kontem")).toBeDefined();
    expect(push).not.toHaveBeenCalled();
  });

  it("bez konta: kto zaprasza, zamaskowany adres, założenie konta i logowanie z powrotem", async () => {
    const token = "a".repeat(64);
    const host = await mount(<InviteSignedOut token={token} preview={{ direction: "coach_invites_athlete", emailMasked: "z***@e***.pl", inviterName: "Marek" }} />);
    expect(host.textContent).toContain("Marek zaprasza Cię jako podopiecznego.");
    expect(host.textContent).toContain("z***@e***.pl");
    expect(host.querySelector<HTMLInputElement>('input[name="token"]')?.value).toBe(token);
    expect(host.querySelector(`a[href="/logowanie?dalej=${encodeURIComponent(`/app/zaproszenie/${token}`)}"]`)).not.toBeNull();
  });

  it("formularz konta: adres inny niż w zaproszeniu = komunikat przy polu", async () => {
    const action = vi.fn(async (): Promise<InviteSignupState> => ({ status: "error", errors: { mismatch: true }, email: "zly@example.pl" }));
    const host = await mount(<InviteSignupForm token={"b".repeat(64)} action={action} />);
    await act(async () => host.querySelector("form")!.requestSubmit());
    expect(action).toHaveBeenCalledTimes(1);
    expect(host.textContent).toContain("To nie jest adres z zaproszenia.");
  });

  it("formularz konta: bez pola hasła; po wysyłce „Sprawdź skrzynkę” z zamaskowanym adresem", async () => {
    const action = vi.fn(async (): Promise<InviteSignupState> => ({ status: "sent", emailMasked: "z***@e***.pl" }));
    const host = await mount(<InviteSignupForm token={"b".repeat(64)} action={action} />);
    expect(host.querySelector('input[type="password"], input[name="password"]')).toBeNull();
    await act(async () => host.querySelector("form")!.requestSubmit());
    expect(host.textContent).toContain("Sprawdź skrzynkę");
    expect(host.textContent).toContain("Wysłaliśmy link na adres z***@e***.pl.");
    expect(host.querySelector("form")).toBeNull();
  });
});

describe("dostępność (axe, serious/critical)", () => {
  const repo = createCoachInviteRepo(fake().client);
  const invite = (direction: InviteDetails["direction"]): InviteDetails => ({
    linkId: "l1",
    direction,
    inviterName: "Ola",
    permissions: permissionsForGroups(DEFAULT_COACH_SCOPE_GROUPS),
    expiresAt: "2026-11-10T12:00:00Z",
  });
  const cases: [string, React.ReactElement][] = [
    ["karta „Trener”", <CoachInvitePanel key="a" repo={repo} origin="https://wydolni.pl" now={NOW} />],
    ["„Zaproś podopiecznego”", <InviteAthletePanel key="b" repo={repo} origin="https://wydolni.pl" now={NOW} />],
    ["strona przyjęcia bez konta", <InviteSignedOut key="c" token={"a".repeat(64)} preview={{ direction: "athlete_invites_coach", emailMasked: "t***@e***.pl", inviterName: "Ola" }} />],
    ["przyjęcie: trener", <CoachInviteAcceptForm key="d" repo={repo} token={"a".repeat(64)} invite={invite("athlete_invites_coach")} />],
    ["„Sprawdź skrzynkę” po wysyłce linku", <InviteSignupForm key="f" token={"a".repeat(64)} initialState={{ status: "sent", emailMasked: "t***@e***.pl" }} />],
    ["przyjęcie: sportowiec", <CoachInviteAcceptForm key="e" repo={repo} token={"a".repeat(64)} invite={invite("coach_invites_athlete")} />],
  ];
  it.each(cases)("%s", async (_name, element) => {
    expect(await seriousViolations(element)).toEqual([]);
  }, 30_000);
});

describe("schematy Zod", () => {
  it("e-mail i token", () => {
    expect(coachInviteEmail.safeParse(" A@B.pl ").data).toBe("a@b.pl");
    expect(coachInviteEmail.safeParse("x").success).toBe(false);
    expect(coachInviteToken.safeParse("a".repeat(64)).success).toBe(true);
    expect(coachInviteToken.safeParse("a".repeat(65)).success).toBe(false);
  });
});
