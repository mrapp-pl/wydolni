import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// #2226: on the phone year review the longest run (and the hilliest, #2223) opens that run.
// A linked Stat tile is one Pressable announced as a link with min. 44 px, and the date is styled as a link.
const read = (p: string) => readFileSync(new URL(`../../../../mobile/src/${p}`, import.meta.url), "utf8");

describe("phone year review links to the run", () => {
  it("Stat with onPress is a link with a full label and a 44 px target", () => {
    const stat = read("components/ui/Stat.tsx");
    expect(stat).toContain('accessibilityRole="link"');
    expect(stat).toContain("minHeight: layout.touch");
    expect(stat).toMatch(/accessibilityLabel=\{\[label,/);
  });

  it("rok.tsx opens the longest and hilliest runs by id", () => {
    const rok = read("app/rok.tsx");
    expect(rok).toContain("onPress={r.longestRun.id ? openRun(r.longestRun.id) : undefined}");
    expect(rok).toContain("onPress={r.biggestClimb.id ? openRun(r.biggestClimb.id) : undefined}");
    expect(rok).toContain('pathname: "/dziennik/[id]"');
  });
});
