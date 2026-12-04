import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseRecurringRun } from "@wydolni/core/recurring-runs";
import { contentPaths } from "@wydolni/agents/repo";

const dir = join(contentPaths().root, "cykliczne");
const files = readdirSync(dir).filter((n) => n.endsWith(".json"));

describe("content/cykliczne", () => {
  it("every file is valid and named after its id", () => {
    for (const name of files) {
      const parsed = parseRecurringRun(JSON.parse(readFileSync(join(dir, name), "utf8")));
      expect(parsed.ok, `${name}: ${parsed.ok ? "" : parsed.errors.join("; ")}`).toBe(true);
      if (parsed.ok) expect(`${parsed.run.id}.json`).toBe(name);
    }
  });
});
