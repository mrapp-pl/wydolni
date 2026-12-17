import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// #2142: on Android (and in react-native-web) ScrollView renders `cloneElement(refreshControl, { style }, scrollView)` —
// the scroll view becomes a CHILD of the refresh-control element. A wrapper that does not pass `children` (and `style`)
// on to RefreshControl drops the whole screen: every phone screen with data and pull-to-refresh rendered blank.
const file = join(__dirname, "../../../apps/mobile/src/components/ui/ScreenRefresh.tsx");

describe("ScreenRefresh (pull-to-refresh wrapper)", () => {
  it("forwards the rest of its props (children, style) to RefreshControl", () => {
    const src = readFileSync(file, "utf8");
    expect(src).toMatch(/function ScreenRefresh\(\{[^}]*\.\.\.(\w+)\s*\}/);
    const rest = /function ScreenRefresh\(\{[^}]*\.\.\.(\w+)\s*\}/.exec(src)![1];
    expect(src).toMatch(new RegExp(`<RefreshControl[\\s\\S]*\\{\\.\\.\\.${rest}\\}`));
  });
});
