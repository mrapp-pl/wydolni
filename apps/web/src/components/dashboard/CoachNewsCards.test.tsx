// @vitest-environment jsdom
import { act, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { textFingerprint } from "@wydolni/core/strength-execution";
import { readSeenComments } from "@/lib/comments-seen";
import { AthletesNewsCard, FromCoachCard } from "./CoachNewsCards";

/** A new account per test: the link questions are cached per account for the page's lifetime. */
let ME = "me-0";
let accounts = 0;
const COACH = "coach";
type Row = Record<string, unknown>;
let tables: Record<string, Row[]> = {};
const asked: string[] = [];

vi.mock("@/lib/supabase/client", () => ({ browserClient: () => client }));
vi.mock("@wydolni/core/calendar", async (original) => ({ ...(await original<typeof import("@wydolni/core/calendar")>()), todayLocal: () => "2026-12-23" }));

const client = {
  auth: { getSession: async () => ({ data: { session: { user: { id: ME } } } }) },
  from(table: string) {
    asked.push(table);
    let rows = tables[table] ?? [];
    const keep = (test: (r: Row) => boolean) => ((rows = rows.filter(test)), q);
    const q = {
      select: () => q,
      order: () => q,
      limit: () => q,
      eq: (k: string, v: unknown) => keep((r) => r[k] === v),
      neq: (k: string, v: unknown) => keep((r) => r[k] !== null && r[k] !== v),
      not: (k: string) => keep((r) => r[k] !== null && r[k] !== undefined),
      gt: (k: string, v: string) => keep((r) => String(r[k]) > v),
      gte: (k: string, v: string) => keep((r) => String(r[k]) >= v),
      in: (k: string, v: unknown[]) => keep((r) => v.includes(r[k])),
      contains: () => q,
      then: (done: (x: unknown) => unknown) => Promise.resolve({ data: rows, error: null }).then(done),
    };
    return q;
  },
};

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  ME = `me-${++accounts}`;
  window.localStorage.clear();
  asked.length = 0;
  tables = {};
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

async function show(Card: ComponentType) {
  await act(async () => root.render(<Card />));
  for (let i = 0; i < 5; i++) await act(async () => new Promise((done) => setTimeout(done, 0)));
}
const links = () => [...host.querySelectorAll("a")].map((a) => [a.textContent, a.getAttribute("href")]);

const run = (over: Row) => ({ id: "a1", user_id: ME, title: "Tempo nad rzeką", sport: "run", local_date: "2026-12-21", created_at: "2026-12-21T18:00:00Z", ...over });
const comment = (over: Row) => ({ id: "c1", author_id: COACH, activity_id: "a1", status: "visible", created_at: "2026-12-22T10:00:00Z", ...over });

describe("FromCoachCard", () => {
  beforeEach(() => {
    tables = {
      coach_links: [{ id: "l", coach_id: COACH, athlete_id: ME, status: "active" }],
      comments: [comment({})],
      activities: [run({})],
      strength_exercise_logs: [{ id: "g1", athlete_id: ME, coach_reply: "Ciężar w sam raz", updated_at: "2026-12-22T12:00:00Z" }],
      plan_days: [
        { user_id: ME, day: "2026-12-24", updated_by: COACH, updated_at: "2026-12-22T12:00:00Z" },
        { user_id: ME, day: "2026-12-28", updated_by: COACH, updated_at: "2026-12-22T12:00:00Z" },
      ],
    };
  });

  it("names what is new and leads to it; marking it read hides it and is remembered", async () => {
    await show(FromCoachCard);
    expect(links()).toEqual([
      ["1 nowy komentarz: Tempo nad rzeką, 21 grudnia", "/app/dziennik/a1"],
      ["1 nowa odpowiedź na siłowni", "/app/silownia"],
      ["Zmiany w planie, 2 dni: 24–28 grudnia", "/app/plan"],
    ]);
    await act(async () => host.querySelector("button")!.click());
    expect(host.textContent).toBe("");
    expect(readSeenComments()).toEqual({ a1: "2026-12-22T10:00:00Z", [`plan:${ME}`]: "2026-12-22T12:00:00Z" });
  });

  it("more than three commented workouts: the card says how many more wait in the journal", async () => {
    const ids = ["a1", "a2", "a3", "a4", "a5"];
    tables = { coach_links: tables.coach_links!, activities: ids.map((id) => run({ id })), comments: ids.map((id) => comment({ id: `c-${id}`, activity_id: id })) };
    await show(FromCoachCard);
    expect(links()).toHaveLength(4);
    expect(links()[3]).toEqual(["Komentarze do kolejnych treningów w dzienniku: 2", "/app/dziennik"]);
  });

  it("nothing new: no card", async () => {
    tables.strength_exercise_logs = [];
    window.localStorage.setItem("wydolni:activityCommentsSeen", JSON.stringify({ a1: "2026-12-22T10:00:00Z", [`plan:${ME}`]: "2026-12-22T12:00:00Z" }));
    await show(FromCoachCard);
    expect(host.textContent).toBe("");
  });

  it("without a coach nothing but the link is asked for", async () => {
    tables.coach_links = [];
    await show(FromCoachCard);
    expect(host.textContent).toBe("");
    expect(asked).toEqual(["coach_links"]);
  });
});

describe("AthletesNewsCard", () => {
  const OLA = "ola";
  beforeEach(() => {
    tables = {
      coach_links: [{ id: "l", coach_id: ME, athlete_id: OLA, status: "active", permissions: ["activities", "plan_read"] }],
      linked_profiles: [{ id: OLA, display_name: "Ola" }],
      comments: [],
      activities: [run({ user_id: OLA })],
      plan_days: [{ user_id: OLA, day: "2026-12-22", athlete_note: "Ciężkie nogi", updated_by: OLA, updated_at: "2026-12-22T12:00:00Z" }],
    };
  });
  const visited = (at: string) => window.localStorage.setItem("wydolni:activityCommentsSeen", JSON.stringify({ [`athlete:${OLA}`]: at }));

  it("what the athlete added since the last visit", async () => {
    visited("2026-12-20T10:00:00Z");
    await show(AthletesNewsCard);
    expect(links()).toEqual([["Ola: 1 nowy trening, 1 nowa notatka w planie", `/app/trener/podopieczni/${OLA}?sekcja=treningi`]]);
  });

  it("only a note in the plan leads to the plan", async () => {
    visited("2026-12-22T10:00:00Z");
    await show(AthletesNewsCard);
    expect(links()).toEqual([["Ola: 1 nowa notatka w planie", `/app/trener/podopieczni/${OLA}?sekcja=plan`]]);
  });

  it("a strength note without a reply leads to strength; one the coach has opened is not news", async () => {
    visited("2026-12-23T10:00:00Z");
    tables.strength_exercise_logs = [
      { id: "g1", athlete_id: OLA, athlete_note: "Za ciężko", coach_reply: "" },
      { id: "g2", athlete_id: OLA, athlete_note: "Bolało kolano", coach_reply: "" },
      { id: "g3", athlete_id: OLA, athlete_note: "Lekko", coach_reply: "Dodaj 2 kg" },
    ];
    window.localStorage.setItem("wydolni:strengthCoachSeenNotes", JSON.stringify({ g2: textFingerprint("Bolało kolano") }));
    await show(AthletesNewsCard);
    expect(links()).toEqual([["Ola: 1 nowa notatka do odpowiedzi", `/app/trener/podopieczni/${OLA}?sekcja=silownia`]]);
  });

  it("an athlete without a name is called by the address the coach invited; else there is no name", async () => {
    visited("2026-12-20T10:00:00Z");
    tables.linked_profiles = [{ id: OLA, display_name: null }];
    const link = tables.coach_links![0]!;
    tables.coach_links = [{ ...link, direction: "coach_invites_athlete", invited_email: "ola@example.test" }];
    await show(AthletesNewsCard);
    expect(links()[0]?.[0]).toMatch(/^ola@example\.test: /);
    tables.coach_links = [{ ...link, direction: "athlete_invites_coach", invited_email: "coach@example.test" }];
    act(() => root.unmount());
    root = createRoot(host);
    await show(AthletesNewsCard);
    expect(links()[0]?.[0]).toMatch(/^Sportowiec bez imienia: /);
  });

  it("as the first card of the screen it also says that nothing is new, with the way to the athletes", async () => {
    visited("2026-12-23T10:00:00Z");
    await show(() => <AthletesNewsCard first />);
    expect(host.textContent).toContain("Nic nowego.");
    expect(links()).toEqual([["Zobacz podopiecznych", "/app/trener/podopieczni"]]);
  });

  it("before the first visit an athlete's history is not news, a comment is", async () => {
    await show(AthletesNewsCard);
    expect(host.textContent).toBe("");
  });
});
