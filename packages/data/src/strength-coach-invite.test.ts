import { describe, expect, it } from "vitest";
import { coachTermsHash, STRENGTH_COACH_TERMS } from "@wydolni/core/strength-coach-invite";
import {
  acceptInviteError,
  createInviteError,
  createStrengthCoachInviteRepo,
  sortAthleteLinks,
  type AthleteCoachLink,
} from "./strength-coach-invite";
import { fakeSupabase } from "./testing/fake-supabase";

const ATHLETE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const COACH = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const STRANGER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const EMAILS = { [ATHLETE]: "zawodnik@example.pl", [COACH]: "trener@example.pl", [STRANGER]: "obcy@example.pl" };
// Zegar atrapy zaczyna się 2.11.2026 (serverTime); zaproszenie ważne 7 dni.
const NOW = new Date("2026-11-03T12:00:00Z");

function setup() {
  const fake = fakeSupabase({ userId: ATHLETE, emails: EMAILS });
  return { fake, repo: createStrengthCoachInviteRepo(fake.client) };
}

describe("sportowiec: zaproszenie", () => {
  it("tworzy zaproszenie siłowe z adresem bez spacji i wielkich liter, zwraca token 64 hex", async () => {
    const { fake, repo } = setup();
    const result = await repo.createInvite("  Trener@Example.PL ");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.token).toMatch(/^[0-9a-f]{64}$/);
    expect(fake.rpcCalls).toEqual([{ fn: "create_strength_coach_invite", args: { p_email: "trener@example.pl" } }]);
    const [row] = fake.rows("coach_links");
    expect(row).toMatchObject({ athlete_id: ATHLETE, invited_email: "trener@example.pl", status: "pending", permissions: ["strength_read", "strength_write"] });
  });

  it("zły adres, własny adres i limit oczekujących mają osobne powody", async () => {
    const { repo } = setup();
    expect(await repo.createInvite("   ")).toEqual({ ok: false, reason: "invalid_email" });
    expect(await repo.createInvite("bez-malpy")).toEqual({ ok: false, reason: "invalid_email" });
    expect(await repo.createInvite("Zawodnik@example.pl")).toEqual({ ok: false, reason: "self" });
    for (let i = 0; i < 10; i++) expect((await repo.createInvite(`t${i}@example.pl`)).ok).toBe(true);
    expect(await repo.createInvite("t10@example.pl")).toEqual({ ok: false, reason: "too_many" });
  });

  it("bez sesji: not_allowed", async () => {
    const { fake, repo } = setup();
    fake.setUser(null);
    expect(await repo.createInvite("trener@example.pl")).toEqual({ ok: false, reason: "not_allowed" });
    expect(await repo.listLinks(NOW)).toEqual({ ok: false, reason: "not_allowed" });
  });
});

describe("lista i cofnięcie", () => {
  it("pokazuje tylko własne linki siłowe sportowca, w kolejności aktywne → oczekujące → wygasłe → cofnięte", async () => {
    const { fake, repo } = setup();
    const invite = await repo.createInvite("trener@example.pl");
    if (!invite.ok) throw new Error("invite");
    // Ogólny link trenera (dane o zdrowiu) i cudzy link nie należą do tej karty.
    fake.rows("coach_links").push(
      { id: "general", athlete_id: ATHLETE, coach_id: COACH, invited_email: "inny@example.pl", permissions: ["wellness_read"], status: "active", created_at: "2026-11-01T00:00:00Z", expires_at: null, accepted_at: null, revoked_at: null },
      { id: "foreign", athlete_id: STRANGER, coach_id: null, invited_email: "x@example.pl", permissions: ["strength_read"], status: "pending", created_at: "2026-11-01T00:00:00Z", expires_at: "2026-12-30T00:00:00Z", accepted_at: null, revoked_at: null },
      { id: "old", athlete_id: ATHLETE, coach_id: null, invited_email: "stary@example.pl", permissions: ["strength_read", "strength_write"], status: "pending", created_at: "2026-10-01T00:00:00Z", expires_at: "2026-10-08T00:00:00Z", accepted_at: null, revoked_at: null },
    );
    const list = await repo.listLinks(NOW);
    expect(list.ok).toBe(true);
    if (!list.ok) return;
    expect(list.links.map((l) => [l.email, l.state])).toEqual([
      ["trener@example.pl", "pending"],
      ["stary@example.pl", "expired"],
    ]);
    expect(list.links[0]?.canEdit).toBe(true);
  });

  it("cofnięcie ustawia tylko status; drugi raz i cudzy link się nie udają", async () => {
    const { fake, repo } = setup();
    const invite = await repo.createInvite("trener@example.pl");
    if (!invite.ok) throw new Error("invite");
    expect(await repo.revoke(invite.linkId)).toEqual({ ok: true });
    const [row] = fake.rows("coach_links");
    expect(row).toMatchObject({ status: "revoked", invite_token_hash: null });
    expect(row?.revoked_at).toBeTruthy();
    expect(await repo.revoke(invite.linkId)).toEqual({ ok: false, reason: "failed" });
    fake.setUser(STRANGER);
    expect(await repo.revoke(invite.linkId)).toEqual({ ok: false, reason: "failed" });
  });
});

describe("trener: przyjęcie", () => {
  it("przyjmuje z wersją i SHA-256 warunków; zapis w legal_events; link aktywny i widoczny u sportowca", async () => {
    const { fake, repo } = setup();
    const invite = await repo.createInvite("trener@example.pl");
    if (!invite.ok) throw new Error("invite");
    fake.setUser(COACH);
    const accepted = await repo.accept(invite.token);
    expect(accepted).toEqual({ ok: true, linkId: invite.linkId });
    expect(fake.rpcCalls.at(-1)).toEqual({
      fn: "accept_strength_coach_invite",
      args: { p_token: invite.token, p_terms_version: "TRN-WARUNKI-002@0.1", p_terms_hash: coachTermsHash(STRENGTH_COACH_TERMS) },
    });
    expect(fake.rows("legal_events")).toEqual([
      expect.objectContaining({ user_id: COACH, event_type: "coach_terms_confirmed", document_hash: coachTermsHash(), metadata: { coach_link_id: invite.linkId } }),
    ]);
    fake.setUser(ATHLETE);
    const list = await repo.listLinks(NOW);
    expect(list.ok && list.links.map((l) => l.state)).toEqual(["active"]);
  });

  it("token użyty drugi raz, cudzy adres i zły token to ten sam powód `invalid`", async () => {
    const { fake, repo } = setup();
    const invite = await repo.createInvite("trener@example.pl");
    if (!invite.ok) throw new Error("invite");
    fake.setUser(STRANGER);
    expect(await repo.accept(invite.token)).toEqual({ ok: false, reason: "invalid" });
    fake.setUser(COACH);
    expect(await repo.accept("nie-token")).toEqual({ ok: false, reason: "invalid" });
    expect(await repo.accept("f".repeat(64))).toEqual({ ok: false, reason: "invalid" });
    expect((await repo.accept(invite.token)).ok).toBe(true);
    expect(await repo.accept(invite.token)).toEqual({ ok: false, reason: "invalid" });
  });

  it("po cofnięciu zaproszenia trener nie może go przyjąć", async () => {
    const { fake, repo } = setup();
    const invite = await repo.createInvite("trener@example.pl");
    if (!invite.ok) throw new Error("invite");
    await repo.revoke(invite.linkId);
    fake.setUser(COACH);
    expect(await repo.accept(invite.token)).toEqual({ ok: false, reason: "invalid" });
  });

  it("zły token nie idzie do serwera", async () => {
    const { fake, repo } = setup();
    await repo.accept("../etc");
    expect(fake.rpcCalls).toEqual([]);
  });
});

describe("mapowanie błędów i kolejność", () => {
  it("błędy bazy → powody", () => {
    expect(createInviteError({ code: "54000" })).toBe("too_many");
    expect(createInviteError({ code: "22023", message: "cannot invite yourself" })).toBe("self");
    expect(createInviteError({ code: "22023", message: "invalid email" })).toBe("invalid_email");
    expect(createInviteError({ code: "42501" })).toBe("not_allowed");
    expect(createInviteError({ code: "08006" })).toBe("failed");
    expect(acceptInviteError({ code: "22023" })).toBe("invalid");
    expect(acceptInviteError({ code: "42501" })).toBe("not_allowed");
    expect(acceptInviteError({})).toBe("failed");
  });

  it("w grupie najnowsze pierwsze", () => {
    const link = (id: string, state: AthleteCoachLink["state"], createdAt: string): AthleteCoachLink => ({
      id, email: `${id}@x.pl`, state, createdAt, acceptedAt: null, expiresAt: null, canEdit: true,
    });
    const sorted = sortAthleteLinks([link("a", "revoked", "2026-12-03"), link("b", "pending", "2026-12-01"), link("c", "pending", "2026-12-02"), link("d", "active", "2026-11-01")]);
    expect(sorted.map((l) => l.id)).toEqual(["d", "c", "b", "a"]);
  });
});
