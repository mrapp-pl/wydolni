import { describe, expect, it } from "vitest";
import { createHabitsRepo, habitKindOf } from "./habits";
import { createWellnessRepo } from "./wellness";
import { memoryStore } from "./store";

const TODAY = "2026-12-07";

describe("habitKindOf", () => {
  it("keeps known kinds and falls back to custom", () => {
    expect(habitKindOf({ kind: "steps" })).toBe("steps");
    expect(habitKindOf({ kind: "water" })).toBe("water");
    expect(habitKindOf({ kind: "stretching" })).toBe("stretching");
    expect(habitKindOf({ kind: "yoga" })).toBe("custom");
  });
});

describe("createHabitsRepo", () => {
  it("adds a habit with the default target and trims the name", async () => {
    const repo = createHabitsRepo(memoryStore());
    const row = await repo.add({ name: "  Steps  ", kind: "steps" });
    expect(row.name).toBe("Steps");
    expect(row.target).toBe(8000);
    expect(row.active).toBe(true);
    expect((await repo.add({ name: "Read", kind: "custom" })).target).toBeNull();
    expect((await repo.add({ name: "Water", kind: "water", target: 3 })).target).toBe(3);
  });

  it("rejects empty and over-long names", async () => {
    const repo = createHabitsRepo(memoryStore());
    await expect(repo.add({ name: "   ", kind: "custom" })).rejects.toThrow(RangeError);
    await expect(repo.add({ name: "x".repeat(81), kind: "custom" })).rejects.toThrow(RangeError);
    await expect(repo.add({ name: "x".repeat(80), kind: "custom" })).resolves.toBeDefined();
  });

  it("archived habits leave the list", async () => {
    const repo = createHabitsRepo(memoryStore());
    const a = await repo.add({ name: "A", kind: "custom" });
    await repo.add({ name: "B", kind: "custom" });
    await repo.archive(a.id);
    expect((await repo.list()).map((h) => h.name)).toEqual(["B"]);
  });

  it("setChecked is idempotent and can be undone", async () => {
    const repo = createHabitsRepo(memoryStore());
    const h = await repo.add({ name: "Stretch", kind: "stretching" });
    await repo.setChecked(h.id, TODAY, true);
    await repo.setChecked(h.id, TODAY, true);
    expect(await repo.logs.list()).toHaveLength(1);
    await repo.setChecked(h.id, TODAY, false);
    expect(await repo.logs.list()).toHaveLength(0);
  });

  it("remove deletes the habit with its check-ins only", async () => {
    const repo = createHabitsRepo(memoryStore());
    const a = await repo.add({ name: "A", kind: "custom" });
    const b = await repo.add({ name: "B", kind: "custom" });
    await repo.setChecked(a.id, TODAY, true);
    await repo.setChecked(b.id, TODAY, true);
    await repo.remove(a.id);
    expect((await repo.habits.list()).map((h) => h.id)).toEqual([b.id]);
    expect((await repo.logs.list()).map((l) => l.habit_id)).toEqual([b.id]);
  });

  it("removeWithSnapshot + restore round-trips the habit and its days", async () => {
    const repo = createHabitsRepo(memoryStore());
    const h = await repo.add({ name: "Water", kind: "water" });
    await repo.setChecked(h.id, "2026-12-05", true);
    await repo.setChecked(h.id, "2026-12-06", true);
    const snapshot = await repo.removeWithSnapshot(h.id);
    expect(snapshot).not.toBeNull();
    expect(await repo.habits.list()).toHaveLength(0);
    expect(await repo.logs.list()).toHaveLength(0);
    const restored = await repo.restore(snapshot!);
    expect(restored.id).not.toBe(h.id);
    expect(restored).toMatchObject({ name: "Water", kind: "water", target: 2, active: true });
    expect((await repo.logs.list()).map((l) => l.day).sort()).toEqual(["2026-12-05", "2026-12-06"]);
    expect(await repo.removeWithSnapshot("missing")).toBeNull();
  });

  it("statusFor computes the streak from check-ins", async () => {
    const repo = createHabitsRepo(memoryStore());
    const h = await repo.add({ name: "Stretch", kind: "stretching" });
    for (const d of ["2026-12-05", "2026-12-06"]) await repo.setChecked(h.id, d, true);
    const [status] = await repo.statusFor(TODAY, "2026-11-01");
    expect(status?.done).toBe(false);
    expect(status?.checked).toBe(false);
    expect(status?.streak.current).toBe(2);
    await repo.setChecked(h.id, TODAY, true);
    const [after] = await repo.statusFor(TODAY, "2026-11-01");
    expect(after).toMatchObject({ done: true, checked: true });
    expect(after?.streak.current).toBe(3);
  });

  it("steps habit counts days from wellness steps without a manual check", async () => {
    const store = memoryStore();
    const repo = createHabitsRepo(store);
    const wellness = createWellnessRepo(store);
    const h = await repo.add({ name: "Steps", kind: "steps", target: 8000 });
    await wellness.saveDay(TODAY, { steps: 9000 });
    await wellness.saveDay("2026-12-06", { steps: 7999 });
    const [status] = await repo.statusFor(TODAY, "2026-11-01");
    expect(status?.habit.id).toBe(h.id);
    expect(status?.done).toBe(true);
    expect(status?.checked).toBe(false);
    expect(status?.streak.current).toBe(1);
  });

  it("works without a wellness module in the store", async () => {
    const repo = createHabitsRepo(memoryStore());
    await repo.add({ name: "Steps", kind: "steps" });
    const [status] = await repo.statusFor(TODAY, "2026-11-01");
    expect(status?.done).toBe(false);
  });

  it("exportAll and clear cover both collections", async () => {
    const repo = createHabitsRepo(memoryStore());
    const h = await repo.add({ name: "A", kind: "custom" });
    await repo.setChecked(h.id, TODAY, true);
    const out = await repo.exportAll();
    expect(out.habits).toHaveLength(1);
    expect(out.habit_logs).toHaveLength(1);
    await repo.clear();
    expect(await repo.habits.list()).toHaveLength(0);
    expect(await repo.logs.list()).toHaveLength(0);
  });
});
