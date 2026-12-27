import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// A strength session raises the day's calories and load. Web and phone must agree when it counts: the module chosen by
// the person or a plan written by their coach (`isStrengthOn`). So each app has one hook, and no screen decides alone.
const ROOT = join(__dirname, "../../..");
const APPS = { web: "apps/web/src", phone: "apps/mobile/src" } as const;

function sources(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const path = join(dir, e.name);
    if (e.isDirectory()) return sources(path);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [path] : [];
  });
}

/** The web menu builder gets the coach's plan as an argument (`strength`) and only adds the entry to the chosen modules. */
const ALLOWED = ["apps/web/src/lib/navigation.ts"];
const OWN_DECISION = /isModuleOn\([^\n]*"strength"\)|useModuleOn\("strength"\)|[mM]odules\.includes\("strength"\)|isModuleVisible\([^\n]*"strength"\)/;

describe.each(Object.entries(APPS))("%s", (_name, src) => {
  it("the hook uses the shared rule and the shared question", () => {
    const hook = readFileSync(join(ROOT, src, "lib/coaching.ts"), "utf8");
    expect(hook).toMatch(/export function useStrengthOn\(/);
    expect(hook).toMatch(/isStrengthOn\(/);
    expect(hook).toMatch(/accountFact\([^\n]*hasProgramFromCoach\)/);
  });

  it("no screen looks at the strength module on its own", () => {
    const own = sources(join(ROOT, src)).filter((file) => OWN_DECISION.test(readFileSync(file, "utf8")));
    expect(own.map((file) => relative(ROOT, file)).filter((file) => !ALLOWED.includes(file))).toEqual([]);
  });
});
