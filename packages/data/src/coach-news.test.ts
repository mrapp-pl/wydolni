import { describe, expect, it } from "vitest";
import { activeCoach, athletesActivity, coachTalks, commentThreads, planChanges, strengthNotes, strengthReplies } from "./coach-news";
import type { WydolniClient } from "./supabase";

type Row = Record<string, unknown>;
/** How many values each `in` filter carried. */
const inSizes: number[] = [];

/** Like the server, returns at most 1000 rows. */
const MAX_ROWS = 1000;

/** Applies the filters and the newest-first order these reads use; a table named in `refused` answers with an error. */
function client(tables: Record<string, Row[]>, refused: string[] = []): WydolniClient {
  return {
    from(table: string) {
      let rows = tables[table] ?? [];
      const keep = (test: (r: Row) => boolean) => ((rows = rows.filter(test)), q);
      const q = {
        select: () => q,
        order: (k: string) => ((rows = [...rows].sort((a, b) => String(b[k]).localeCompare(String(a[k])))), q),
        limit: () => q,
        eq: (k: string, v: unknown) => keep((r) => r[k] === v),
        neq: (k: string, v: unknown) => keep((r) => r[k] !== null && r[k] !== v),
        not: (k: string) => keep((r) => r[k] !== null && r[k] !== undefined),
        gt: (k: string, v: string) => keep((r) => String(r[k]) > v),
        gte: (k: string, v: string) => keep((r) => String(r[k]) >= v),
        in: (k: string, v: unknown[]) => (inSizes.push(v.length), keep((r) => v.includes(r[k]))),
        then: (done: (x: unknown) => unknown) => Promise.resolve(refused.includes(table) ? { data: null, error: { message: "no" } } : { data: rows.slice(0, MAX_ROWS), error: null }).then(done),
      };
      return q;
    },
  } as unknown as WydolniClient;
}

const today = "2026-12-23";

describe("commentThreads", () => {
  const comment = (id: string, over: Row) => ({ id, author_id: "coach", activity_id: "a1", status: "visible", created_at: "2026-12-22T10:00:00Z", ...over });
  const activities = [
    { id: "a1", user_id: "me", title: "Tempo", sport: "run", local_date: "2026-12-21" },
    { id: "a2", user_id: "ola", title: null, sport: "run", local_date: "2026-12-20" },
  ];

  it("comments of others with the workout they are about; old, hidden, blog and own ones left out", async () => {
    const comments = [
      comment("1", {}),
      comment("2", { author_id: "ola", activity_id: "a2" }),
      comment("3", { author_id: "me" }),
      comment("4", { status: "hidden" }),
      comment("5", { created_at: "2026-10-01T10:00:00Z" }),
      comment("6", { activity_id: null }),
    ];
    const threads = await commentThreads(client({ comments, activities }), "me", today);
    expect(threads.map((t) => [t.activityId, t.ownerId, t.comments.map((c) => c.id)])).toEqual([["a1", "me", ["1"]], ["a2", "ola", ["2"]]]);
  });

  it("asks about many workouts in parts, so the address stays short", async () => {
    const many = Array.from({ length: 150 }, (_, i) => `a${i}`);
    inSizes.length = 0;
    const threads = await commentThreads(client({ comments: many.map((id) => comment(id, { activity_id: id })), activities: many.map((id) => ({ ...activities[0], id })) }), "me", today);
    expect(threads).toHaveLength(150);
    expect(inSizes).toEqual([100, 50]);
  });

  it("a refusal is an error, not silence", async () => {
    await expect(commentThreads(client({}, ["comments"]), "me", today)).rejects.toThrow();
  });
});

it("planChanges: only the user's own days ahead that someone else changed", async () => {
  const row = (over: Row) => ({ user_id: "me", day: "2026-12-24", updated_by: "coach", updated_at: "2026-12-22T10:00:00Z", ...over });
  const plan_days = [row({}), row({ updated_by: "me" }), row({ day: today }), row({ user_id: "ola" }), row({ updated_by: null })];
  expect(await planChanges(client({ plan_days }), "me", today)).toEqual([{ day: "2026-12-24", updatedBy: "coach", updatedAt: "2026-12-22T10:00:00Z" }]);
});

it("strengthReplies: only recent rows of the user that carry a reply", async () => {
  const row = (over: Row) => ({ id: "g1", athlete_id: "me", coach_reply: "Dobrze", updated_at: "2026-12-22T10:00:00Z", ...over });
  const strength_exercise_logs = [row({}), row({ coach_reply: "" }), row({ athlete_id: "ola" }), row({ updated_at: "2026-10-01T10:00:00Z" })];
  expect(await strengthReplies(client({ strength_exercise_logs }), "me", today)).toEqual([{ id: "g1", coachReply: "Dobrze" }]);
});

it("athletesActivity: workouts and the athlete's own notes per athlete, not the coach's edits", async () => {
  const activities = [{ user_id: "ola", created_at: "2026-12-22T08:00:00Z", local_date: "2026-12-22" }, { user_id: "ola", created_at: "2026-09-01T08:00:00Z", local_date: "2026-09-01" }];
  const note = (over: Row) => ({ user_id: "ola", day: "2026-12-22", athlete_note: "Ciężkie nogi", updated_by: "ola", updated_at: "2026-12-22T09:00:00Z", ...over });
  const plan_days = [note({}), note({ updated_by: "coach" }), note({ athlete_note: null })];
  const news = await athletesActivity(client({ activities, plan_days }), ["ola", "jan"], today);
  expect(news.get("ola")).toEqual({ workoutsAddedAt: ["2026-12-22T08:00:00Z"], planNotesAt: ["2026-12-22T09:00:00Z"] });
  expect(news.get("jan")).toEqual({ workoutsAddedAt: [], planNotesAt: [] });
  expect(await athletesActivity(client({}), [], today)).toEqual(new Map());
});

it("athletesActivity: when the answer is cut, the newest workouts are still there", async () => {
  const old = Array.from({ length: MAX_ROWS }, () => ({ user_id: "ola", created_at: "2026-12-01T08:00:00Z", local_date: "2026-12-01" }));
  const activities = [...old, { user_id: "jan", created_at: "2026-12-22T08:00:00Z", local_date: "2026-12-22" }];
  const news = await athletesActivity(client({ activities }), ["ola", "jan"], today);
  expect(news.get("jan")?.workoutsAddedAt).toEqual(["2026-12-22T08:00:00Z"]);
});

it("strengthNotes: notes of the asked athletes that have no reply", async () => {
  const row = (over: Row) => ({ id: "g1", athlete_id: "ola", athlete_note: "Za ciężko", coach_reply: "", ...over });
  const strength_exercise_logs = [row({}), row({ athlete_note: "" }), row({ coach_reply: "Zmniejsz" }), row({ athlete_id: "jan" })];
  expect(await strengthNotes(client({ strength_exercise_logs }), ["ola"])).toEqual([{ id: "g1", athleteId: "ola", athleteNote: "Za ciężko", coachReply: "" }]);
});

it("strengthNotes: when the answer is cut, the newest notes are still there", async () => {
  const row = (id: string, updated_at: string) => ({ id, athlete_id: "ola", athlete_note: "Za ciężko", coach_reply: "", updated_at });
  const old = Array.from({ length: MAX_ROWS }, (_, i) => row(`old-${i}`, "2026-12-01T08:00:00Z"));
  const notes = await strengthNotes(client({ strength_exercise_logs: [...old, row("new", "2026-12-22T08:00:00Z")] }), ["ola"]);
  expect(notes).toHaveLength(MAX_ROWS);
  expect(notes[0]?.id).toBe("new");
});

describe("coachTalks", () => {
  const row = (id: string, at: string, over: Row = {}) => ({ id, author_id: "coach", activity_id: "a1", status: "visible", body: id, edited_at: null, created_at: at, ...over });

  it("gives both sides of the talk under own workouts only, newest talk first and messages in order", async () => {
    const talks = await coachTalks(
      client({
        comments: [
          row("2", "2026-12-21T11:00:00Z", { author_id: "me" }),
          row("1", "2026-12-21T10:00:00Z"),
          row("3", "2026-12-22T10:00:00Z", { activity_id: "a3" }),
          row("4", "2026-12-22T10:00:00Z", { activity_id: "a2" }),
          row("5", "2026-12-22T12:00:00Z", { status: "hidden" }),
          row("6", "2026-10-01T10:00:00Z"),
        ],
        activities: [
          { id: "a1", user_id: "me", title: "Tempo", sport: "run", local_date: "2026-12-21" },
          { id: "a2", user_id: "ola", title: null, sport: "run", local_date: "2026-12-20" },
          { id: "a3", user_id: "me", title: null, sport: "run", local_date: "2026-12-22" },
        ],
      }),
      "me",
      today,
    );
    expect(talks.map((x) => [x.activityId, x.comments.map((c) => c.body)])).toEqual([["a3", ["3"]], ["a1", ["1", "2"]]]);
  });

  it("a refusal is an error, no comments are an empty list", async () => {
    await expect(coachTalks(client({}, ["comments"]), "me", today)).rejects.toThrow();
    expect(await coachTalks(client({}), "me", today)).toEqual([]);
  });
});

describe("activeCoach", () => {
  it("gives the coach of an active link with a name, null for an ended one", async () => {
    const link = { athlete_id: "me", coach_id: "c1", status: "active", created_at: "2026-12-01T00:00:00Z" };
    const linked_profiles = [{ id: "c1", display_name: "Trener Testowy" }];
    expect(await activeCoach(client({ coach_links: [link], linked_profiles }), "me")).toEqual({ id: "c1", name: "Trener Testowy" });
    expect(await activeCoach(client({ coach_links: [{ ...link, status: "ended" }], linked_profiles }), "me")).toBeNull();
  });
});
