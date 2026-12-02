import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The mobile design preview is a registered route (wydolni://komponenty), so it must bounce to the start screen
// outside development builds; only the link was hidden before.
const src = readFileSync(new URL("../../../mobile/src/app/komponenty.tsx", import.meta.url), "utf8");

describe("mobile /komponenty preview route", () => {
  it("redirects to the start screen when not in a dev build", () => {
    expect(src).toMatch(/if \(!__DEV__\) return <Redirect href="\/" \/>;/);
  });

  it("the default export is the guard, not the preview itself", () => {
    expect(src).toMatch(/export default function \w+\(\) \{\s*if \(!__DEV__\)/);
  });
});
