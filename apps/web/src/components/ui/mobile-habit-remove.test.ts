import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(join(__dirname, "../../../../mobile/src/app/(tabs)/cele.tsx"), "utf8");

describe("mobile habit removal", () => {
  it("removes at once and offers an undo toast instead of a confirm dialog", () => {
    expect(src).toMatch(/habits\.removeWithSnapshot\(/);
    expect(src).toMatch(/undoLabel: t\("common\.undo"\)/);
    expect(src).toMatch(/habits\.restore\(snapshot\)/);
    expect(src).not.toMatch(/Alert\.alert\(t\("goals\.habits\.confirmRemove"/);
  });

  it("shows an error instead of failing silently", () => {
    expect(src).toMatch(/goals\.habits\.removeError/);
  });

  it("gives each remove button a unique accessible name", () => {
    expect(src).toMatch(/accessibilityLabel=\{`\$\{t\("goals\.habits\.remove"\)\}: \$\{s\.habit\.name\}`\}/);
  });

  it("does not remove a habit straight from the button press", () => {
    expect(src).not.toMatch(/onPress=\{async \(\) => \{\s*await goalRepos\.habits\.remove/);
  });
});
