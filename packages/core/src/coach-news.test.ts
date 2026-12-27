import { describe, expect, it } from "vitest";
import { athleteNews, hasNews, lastPlanChangeAt, newsSince, planNews, unreadThreads } from "./coach-news";

const day = (date: string, updatedBy: string | null, updatedAt: string) => ({ day: date, updatedBy, updatedAt });

describe("planNews", () => {
  const days = [
    day("2026-12-20", "coach", "2026-12-22T10:00:00Z"),
    day("2026-12-23", "coach", "2026-12-22T11:00:00Z"),
    day("2026-12-25", "me", "2026-12-22T11:00:00Z"),
    day("2026-12-24", "coach", "2026-12-22T12:00:00Z"),
    day("2026-12-24", "coach", "2026-12-22T12:00:00Z"),
    day("2026-12-28", "coach", "2026-12-21T09:00:00Z"),
    day("2026-12-29", null, "2026-12-22T12:00:00Z"),
  ];

  it("days ahead changed by someone else, each day once", () => {
    expect(planNews(days, "me", null, "2026-12-23")).toEqual({ days: 2, from: "2026-12-24", to: "2026-12-28" });
  });

  it("only changes made after the last look", () => {
    expect(planNews(days, "me", "2026-12-21T09:00:00Z", "2026-12-23")).toEqual({ days: 1, from: "2026-12-24", to: "2026-12-24" });
    expect(planNews(days, "me", lastPlanChangeAt(days, "me"), "2026-12-23")).toBeNull();
  });

  it("one's own changes and an empty plan bring nothing", () => {
    expect(planNews([day("2026-12-24", "me", "2026-12-22T11:00:00Z")], "me", null, "2026-12-23")).toBeNull();
    expect(lastPlanChangeAt([], "me")).toBeNull();
  });
});

describe("unreadThreads", () => {
  const comment = (id: string, authorId: string, createdAt: string) => ({ id, authorId, createdAt });
  const threads = [
    { activityId: "old", comments: [comment("1", "coach", "2026-12-20T10:00:00Z")] },
    { activityId: "new", comments: [comment("2", "coach", "2026-12-21T10:00:00Z"), comment("3", "me", "2026-12-21T11:00:00Z")] },
    { activityId: "mine", comments: [comment("4", "me", "2026-12-22T10:00:00Z")] },
  ];

  it("newest first, without threads that hold only one's own words", () => {
    expect(unreadThreads(threads, "me", {}).map((t) => [t.activityId, t.unread])).toEqual([["new", 1], ["old", 1]]);
  });

  it("a thread that was opened is not news", () => {
    expect(unreadThreads(threads, "me", { new: "2026-12-21T11:00:00Z" }).map((t) => t.activityId)).toEqual(["old"]);
  });
});

describe("athleteNews", () => {
  const input = { workoutsAddedAt: ["2026-12-20T08:00:00Z", "2026-12-22T08:00:00Z"], planNotesAt: ["2026-12-22T09:00:00Z"], unreadComments: 1, strengthNotes: 0 };

  it("counts from the last visit", () => {
    expect(athleteNews(input, "2026-12-21T00:00:00Z")).toEqual({ workouts: 1, comments: 1, planNotes: 1, strengthNotes: 0 });
  });

  it("before the first visit history is not news, a comment is", () => {
    expect(athleteNews(input, null)).toEqual({ workouts: 0, comments: 1, planNotes: 0, strengthNotes: 0 });
  });

  it("nothing new", () => {
    expect(hasNews(athleteNews({ ...input, unreadComments: 0 }, "2026-12-23T00:00:00Z"))).toBe(false);
    expect(hasNews(athleteNews({ ...input, unreadComments: 0, strengthNotes: 1 }, "2026-12-23T00:00:00Z"))).toBe(true);
    expect(newsSince("2026-12-23")).toBe("2026-11-25");
  });
});
