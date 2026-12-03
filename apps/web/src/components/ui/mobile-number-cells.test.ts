import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = join(__dirname, "../../../../mobile/src");

describe("mobile number cells grow with the system font size", () => {
  it.each(["components/race/RaceHubScreen.tsx", "app/(tabs)/starty.tsx", "components/catalog/CatalogList.tsx"])(
    "%s has no fixed width on number cells",
    (file) => {
      const src = readFileSync(join(root, file), "utf8");
      expect(src).not.toMatch(/variant="number" style=\{\{ width:/);
      expect(src).toMatch(/variant="number" style=\{\{ minWidth:/);
    },
  );
});
