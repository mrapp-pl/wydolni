import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const text = readFileSync(join(__dirname, "../../../../mobile/src/components/journal/ManualForm.tsx"), "utf8");

describe("journal manual form: keyboard Next/Done (#586)", () => {
  it("chains single-line fields with the Next key", () => {
    for (const field of ["time", "title", "distance", "duration", "hr", "rpe", "unit"]) {
      expect(text).toContain(`inputRef={${field}Ref}`);
    }
    for (const target of ["time", "title", "distance", "duration", "hr", "rpe", "unit"]) {
      expect(text).toContain(`onSubmitEditing={() => ${target}Ref.current?.focus()}`);
    }
  });

  it("the last single-line field saves from the keyboard and a second press is ignored while saving", () => {
    expect(text).toContain('returnKeyType="done"');
    expect(text).toContain("onSubmitEditing={() => void submit()}");
    expect(text).toMatch(/async function submit\(\) \{\s+if \(saving\) return;/);
  });
});
