// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ActivityComment } from "@wydolni/data/activity-comments";
import { ActivityComments } from "./ActivityComments";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const server = vi.hoisted(() => ({ comments: [] as unknown[], coach: true as boolean | null }));
vi.mock("@/lib/supabase/client", () => ({ browserClient: () => ({ auth: { getSession: async () => ({ data: { session: { user: { id: "athlete" } } } }) } }) }));
vi.mock("@wydolni/data/coach-athletes", () => ({ hasActivityCoach: async () => server.coach }));
vi.mock("@wydolni/data/activity-comments", () => ({
  createActivityCommentsRepo: () => ({ list: async () => ({ ok: true, data: server.comments }), remove: async () => ({ ok: true, data: null }) }),
}));

const comment = (id: string, authorId: string, body: string): ActivityComment => ({ id, authorId, body, createdAt: "2026-12-20T10:00:00Z", editedAt: null });
let root: ReturnType<typeof createRoot>;

async function render(coach: boolean | null, comments: ActivityComment[], athleteId: string | null = null): Promise<HTMLElement> {
  server.coach = coach;
  server.comments = comments;
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => root.render(<ActivityComments activityId="run" athleteId={athleteId} />));
  await act(async () => { await new Promise((r) => setTimeout(r, 0)); });
  return host;
}

describe("ActivityComments", () => {
  beforeEach(() => window.localStorage.clear());
  afterEach(async () => {
    await act(async () => root.unmount());
    document.body.innerHTML = "";
  });

  it("with a coach: the reply field is there from the start, and the note says who sees the thread", async () => {
    const host = await render(true, []);
    expect(host.textContent).toContain("Rozmowa z trenerem");
    expect(host.textContent).toContain("Widzi ją sportowiec i każdy trener, któremu udostępnia treningi.");
    expect(host.querySelector("textarea")).not.toBeNull();
  });

  it("without a coach a new conversation is not offered", async () => {
    expect((await render(false, [])).textContent).toBe("");
  });

  it("after the cooperation ended the conversation stays readable, without the reply field", async () => {
    const host = await render(false, [comment("1", "coach", "Dobry bieg"), comment("2", "athlete", "Dzięki")]);
    expect(host.textContent).toContain("Dobry bieg");
    expect(host.textContent).toContain("Dzięki");
    expect(host.querySelector("textarea, form")).toBeNull();
    expect(host.textContent).not.toContain("Wyślij");
  });

  it("removing the last own comment without a coach leaves no empty conversation behind", async () => {
    const host = await render(false, [comment("1", "athlete", "Dzięki")]);
    await act(async () => host.querySelector("button")!.click());
    expect(host.textContent).toBe("");
  });

  it("a failed coach check keeps the reply field of an existing conversation", async () => {
    expect((await render(null, [comment("1", "coach", "Dobry bieg")])).querySelector("textarea")).not.toBeNull();
  });

  it("the coach's view has the reply field", async () => {
    expect((await render(true, [], "athlete-2")).querySelector("textarea")).not.toBeNull();
  });
});
