import { describe, expect, it } from "vitest";
import type { ActivityImport } from "@wydolni/core/activity-model";
import type { ActivitiesRepo } from "@wydolni/data/activities";
import { saveErrorKind } from "@wydolni/data/save-error";
import { guardedRepo, minutesLeft } from "./import-session";

describe("guardedRepo", () => {
  it("writes nothing after a sign-out or a change of account during the import", async () => {
    const writes: string[] = [];
    const write = (name: string) => async () => void writes.push(name);
    const repo = { list: async () => [], addImported: write("add"), addImportedAgain: write("again"), completeImport: write("complete"), mergeUnfinished: write("merge"), update: write("update") } as unknown as ActivitiesRepo;
    let account: string | null = "a";
    const guarded = await guardedRepo(repo, async () => account);
    const data = {} as ActivityImport;
    await guarded.addImported(data);
    for (const next of [null, "b"]) {
      account = next;
      for (const attempt of [() => guarded.addImported(data), () => guarded.addImportedAgain(data), () => guarded.completeImport("1", data), () => guarded.mergeUnfinished("1", "2"), () => guarded.update("1", {})]) {
        const error = await attempt().then(() => null, (e: unknown) => e);
        expect(saveErrorKind(error)).toBe("session");
      }
    }
    expect(writes).toEqual(["add"]);
  });
});

describe("minutesLeft", () => {
  it("estimates from the pace so far, and says nothing for the first files or the last minute", () => {
    expect(minutesLeft({ done: 10, total: 2000 }, 5_000)).toBeNull();
    expect(minutesLeft({ done: 100, total: 2000 }, 30_000)).toBe(10);
    expect(minutesLeft({ done: 1990, total: 2000 }, 600_000)).toBeNull();
  });
});
