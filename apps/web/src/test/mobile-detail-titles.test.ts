import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// Mobile detail screens only set their own title after the data loads. The root layout must declare a default,
// otherwise the header (and screen readers) show the raw route name ("dziennik/[id]") while loading or on error.
const layout = readFileSync(new URL("../../../mobile/src/app/_layout.tsx", import.meta.url), "utf8");

describe("mobile root layout: default titles of detail screens", () => {
  it.each(["dziennik/[id]", "katalog/[kod]", "start/[id]"])("%s declares a title", (name) => {
    const escaped = name.replace(/[[\]/]/g, "\\$&");
    expect(layout).toMatch(new RegExp(`<Stack\\.Screen name="${escaped}" options=\\{\\{ title: t\\("[a-z.]+"\\)`));
  });
});
