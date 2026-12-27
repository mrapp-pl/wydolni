import { describe, expect, it } from "vitest";
import { COACH_ZONES_WRITE_CONSENT, DEFAULT_COACH_SCOPE_GROUPS, coachSharingConsentHash, permissionsForGroups } from "@wydolni/core/coach-invite";
import { coachTermsHash, STRENGTH_COACH_TERMS } from "@wydolni/core/strength-coach-invite";
import { coachInviteDetails, createCoachInviteRepo, inviteAcceptError, inviteCreateError, previewCoachInvite } from "./coach-invite";
import { fakeSupabase, seedProfile } from "./testing/fake-supabase";

const ATHLETE = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const COACH = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
const STRANGER = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const EMAILS = { [ATHLETE]: "zawodnik@example.pl", [COACH]: "trener@mail.example.pl", [STRANGER]: "obcy@example.pl" };
// Zegar atrapy zaczyna się 2.11.2026 (serverTime); zaproszenie ważne 7 dni.
const NOW = new Date("2026-11-03T12:00:00Z");

function setup(userId = ATHLETE) {
  const fake = fakeSupabase({ userId, emails: EMAILS });
  seedProfile(fake, ATHLETE, { display_name: "Ola" });
  seedProfile(fake, COACH, { display_name: "Trener Marek" });
  return { fake, repo: createCoachInviteRepo(fake.client) };
}

describe("sportowiec zaprasza trenera", () => {
  it("wysyła zakres i zgodę (wersja + SHA-256 treści dla wybranych grup); w bazie zostaje dowód", async () => {
    const { fake, repo } = setup();
    const result = await repo.inviteCoach(" Trener@Mail.Example.PL ", ["nutrition", "plan"]);
    expect(result.ok).toBe(true);
    expect(fake.rpcCalls).toEqual([
      {
        fn: "invite_coach",
        args: {
          p_email: "trener@mail.example.pl",
          p_permissions: ["plan_read", "plan_write", "nutrition_read"],
          p_consent_version: "ZGODA-TRENER-PELNA@0.2-beta",
          p_consent_hash: coachSharingConsentHash(["plan", "nutrition"]),
        },
      },
    ]);
    expect(fake.rows("legal_events")[0]).toMatchObject({ event_type: "coach_sharing_consented", user_id: ATHLETE });
  });

  it("bez grup, zły adres i własny adres: powody bez wywołania albo z serwera", async () => {
    const { fake, repo } = setup();
    expect(await repo.inviteCoach("trener@mail.example.pl", [])).toEqual({ ok: false, reason: "scope" });
    expect(await repo.inviteCoach("  ", DEFAULT_COACH_SCOPE_GROUPS)).toEqual({ ok: false, reason: "invalid_email" });
    expect(fake.rpcCalls).toEqual([]);
    expect(await repo.inviteCoach("zawodnik@example.pl", DEFAULT_COACH_SCOPE_GROUPS)).toEqual({ ok: false, reason: "self" });
  });

  it("lista: zaproszenie z zakresem, po przyjęciu imię trenera; cofnięcie", async () => {
    const { fake, repo } = setup();
    const invite = await repo.inviteCoach("trener@mail.example.pl", DEFAULT_COACH_SCOPE_GROUPS);
    if (!invite.ok) throw new Error("invite");
    let list = await repo.listAsAthlete(NOW);
    expect(list.ok && list.items[0]).toMatchObject({ email: "trener@mail.example.pl", name: null, state: "pending", groups: [...DEFAULT_COACH_SCOPE_GROUPS] });

    fake.setUser(COACH);
    expect(await repo.acceptAsCoach(invite.token)).toEqual({ ok: true, linkId: invite.linkId });
    fake.setUser(ATHLETE);
    list = await repo.listAsAthlete(NOW);
    expect(list.ok && list.items[0]).toMatchObject({ name: "Trener Marek", state: "active" });

    expect(await repo.revoke(invite.linkId)).toEqual({ ok: true });
    list = await repo.listAsAthlete(NOW);
    expect(list.ok && list.items[0]?.state).toBe("revoked");
  });
});

describe("trener zaprasza sportowca", () => {
  it("wysyła warunki TRN-WARUNKI-002 i proponowany zakres; lista oczekujących i cofnięcie", async () => {
    const { fake, repo } = setup(COACH);
    const invite = await repo.inviteAthlete("Zawodnik@example.pl", DEFAULT_COACH_SCOPE_GROUPS);
    expect(invite.ok).toBe(true);
    expect(fake.rpcCalls[0]).toEqual({
      fn: "invite_athlete",
      args: {
        p_email: "zawodnik@example.pl",
        p_permissions: permissionsForGroups(DEFAULT_COACH_SCOPE_GROUPS),
        p_terms_version: "TRN-WARUNKI-002@0.1",
        p_terms_hash: coachTermsHash(STRENGTH_COACH_TERMS),
      },
    });
    const sent = await repo.listSentAsCoach(NOW);
    expect(sent.ok && sent.items.map((i) => i.email)).toEqual(["zawodnik@example.pl"]);
    if (!invite.ok) return;
    expect(await repo.revoke(invite.linkId)).toEqual({ ok: true });
    const after = await repo.listSentAsCoach(NOW);
    expect(after.ok && after.items).toEqual([]);
  });

  it("sportowiec przyjmuje z węższym zakresem; szerszy niż propozycja = `scope`", async () => {
    const { fake, repo } = setup(COACH);
    const invite = await repo.inviteAthlete("zawodnik@example.pl", ["plan", "nutrition"]);
    if (!invite.ok) throw new Error("invite");
    fake.setUser(ATHLETE);
    expect(await repo.acceptAsAthlete(invite.token, ["wellness"])).toEqual({ ok: false, reason: "scope" });
    expect(await repo.acceptAsAthlete(invite.token, [])).toEqual({ ok: false, reason: "scope" });
    expect(await repo.acceptAsAthlete(invite.token, ["nutrition"])).toEqual({ ok: true, linkId: invite.linkId });
    expect(fake.rows("coach_links")[0]).toMatchObject({ athlete_id: ATHLETE, status: "active", permissions: ["nutrition_read"] });
    expect(fake.rpcCalls.at(-1)?.args).toMatchObject({ p_consent_hash: coachSharingConsentHash(["nutrition"]) });
    const list = await repo.listAsAthlete(NOW);
    expect(list.ok && list.items[0]).toMatchObject({ email: null, name: "Trener Marek", direction: "coach_invites_athlete", groups: ["nutrition"] });
  });

  it("inne konto nie przyjmie (jeden powód `invalid`); zły token bez pytania serwera", async () => {
    const { fake, repo } = setup(COACH);
    const invite = await repo.inviteAthlete("zawodnik@example.pl", ["plan"]);
    if (!invite.ok) throw new Error("invite");
    fake.setUser(STRANGER);
    expect(await repo.acceptAsAthlete(invite.token, ["plan"])).toEqual({ ok: false, reason: "invalid" });
    const calls = fake.rpcCalls.length;
    expect(await repo.acceptAsCoach("nie-token")).toEqual({ ok: false, reason: "invalid" });
    expect(fake.rpcCalls.length).toBe(calls);
  });
});

describe("podgląd i szczegóły zaproszenia", () => {
  it("podgląd bez sesji: kierunek, zamaskowany adres, imię — nic więcej", async () => {
    const { fake, repo } = setup();
    const invite = await repo.inviteCoach("trener@mail.example.pl", DEFAULT_COACH_SCOPE_GROUPS);
    if (!invite.ok) throw new Error("invite");
    fake.setUser(null);
    expect(await previewCoachInvite(fake.client, invite.token)).toEqual({ direction: "athlete_invites_coach", emailMasked: "t***@m***.pl", inviterName: "Ola" });
    expect(await previewCoachInvite(fake.client, "0".repeat(64))).toBeNull();
    expect(await previewCoachInvite(fake.client, "zły")).toBeNull();
  });

  it("szczegóły tylko dla zaproszonego adresu", async () => {
    const { fake, repo } = setup();
    const invite = await repo.inviteCoach("trener@mail.example.pl", ["strength"]);
    if (!invite.ok) throw new Error("invite");
    fake.setUser(STRANGER);
    expect(await coachInviteDetails(fake.client, invite.token)).toEqual({ ok: false, reason: "invalid" });
    fake.setUser(COACH);
    const details = await coachInviteDetails(fake.client, invite.token);
    expect(details).toMatchObject({ ok: true, invite: { direction: "athlete_invites_coach", inviterName: "Ola", permissions: ["strength_read", "strength_write"] } });
  });
});

describe("mapowanie błędów bazy", () => {
  it("tworzenie i przyjęcie", () => {
    expect(inviteCreateError({ code: "22023", message: "sharing consent not confirmed" })).toBe("consent");
    expect(inviteCreateError({ code: "22023", message: "invalid scope" })).toBe("scope");
    expect(inviteCreateError({ code: "22023", message: "invalid email" })).toBe("invalid_email");
    expect(inviteCreateError({ code: "54000" })).toBe("too_many");
    expect(inviteCreateError({ code: "42501" })).toBe("not_allowed");
    expect(inviteCreateError({ code: "XX000" })).toBe("failed");
    expect(inviteAcceptError({ code: "22023", message: "invalid or expired invite" })).toBe("invalid");
    expect(inviteAcceptError({ code: "22023", message: "invalid scope" })).toBe("scope");
    expect(inviteAcceptError({ code: "42501" })).toBe("not_allowed");
  });
});

describe("wpisywanie stref na istniejącym połączeniu (osobna zgoda)", () => {
  async function pair(groups: Parameters<ReturnType<typeof createCoachInviteRepo>["inviteCoach"]>[1]) {
    const { fake, repo } = setup();
    const invite = await repo.inviteCoach("trener@mail.example.pl", groups);
    if (!invite.ok) throw new Error("invite");
    fake.setUser(COACH);
    await repo.acceptAsCoach(invite.token);
    fake.setUser(ATHLETE);
    return { fake, repo, linkId: invite.linkId };
  }
  const state = async (repo: ReturnType<typeof createCoachInviteRepo>) => {
    const list = await repo.listAsAthlete(NOW);
    return list.ok ? list.items[0]?.zonesWrite : undefined;
  };

  it("pełny zakres nie obejmuje wpisywania stref; włączenie wysyła osobną zgodę, wyłączenie działa od razu", async () => {
    const { fake, repo, linkId } = await pair(DEFAULT_COACH_SCOPE_GROUPS);
    expect(await state(repo)).toBe("off");
    expect(await repo.allowZonesWrite(linkId)).toEqual({ ok: true });
    expect(fake.rpcCalls.at(-1)).toEqual({
      fn: "allow_coach_zones_write",
      args: { p_link_id: linkId, p_consent_version: "ZGODA-TRENER-STREFY@0.1-beta", p_consent_hash: coachTermsHash(COACH_ZONES_WRITE_CONSENT) },
    });
    expect(await state(repo)).toBe("on");
    expect(await repo.withdrawZonesWrite(linkId)).toEqual({ ok: true });
    expect(await state(repo)).toBe("off");
    expect(fake.rows("legal_events").map((e) => e.event_type)).toEqual([
      "coach_sharing_consented",
      "coach_terms_confirmed",
      "coach_sharing_consented",
      "coach_sharing_withdrawn",
    ]);
  });

  it("bez podglądu stref nie ma czego włączać; trener nie włączy sobie sam; cofnięte połączenie nie wraca", async () => {
    const { fake, repo, linkId } = await pair(["strength"]);
    expect(await state(repo)).toBeNull();
    expect(await repo.allowZonesWrite(linkId)).toEqual({ ok: false, reason: "failed" });
    const other = await pair(["zones"]);
    other.fake.setUser(COACH);
    expect(await other.repo.allowZonesWrite(other.linkId)).toEqual({ ok: false, reason: "failed" });
    other.fake.setUser(ATHLETE);
    await other.repo.revoke(other.linkId);
    expect(await state(other.repo)).toBeNull();
    expect(await other.repo.allowZonesWrite(other.linkId)).toEqual({ ok: false, reason: "failed" });
    expect(fake.rows("coach_links")[0]?.permissions).toEqual(["strength_read", "strength_write"]);
  });

  it("zaproszenie z wpisywaniem stref: zakres i nowa wersja zgody", async () => {
    const { repo } = await pair(["zones", "zonesWrite"]);
    expect(await state(repo)).toBe("on");
  });
});
