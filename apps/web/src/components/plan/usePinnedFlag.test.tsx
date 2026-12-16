// @vitest-environment jsdom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { usePinnedFlag } from "./usePinnedFlag";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function Probe({ value, seen }: { value: boolean | null; seen: (v: boolean | null) => void }) {
  seen(usePinnedFlag(value));
  return null;
}

describe("usePinnedFlag (plan tools placement, #1207 review)", () => {
  it("waits while loading, then keeps the first known value for the visit", async () => {
    const host = document.createElement("div");
    const root = createRoot(host);
    const values: (boolean | null)[] = [];
    const seen = (v: boolean | null) => values.push(v);
    await act(async () => root.render(<Probe value={null} seen={seen} />));
    expect(values.at(-1)).toBeNull();
    // first load: no plan yet → tools first
    await act(async () => root.render(<Probe value={false} seen={seen} />));
    expect(values.at(-1)).toBe(false);
    // a plan was generated (or another range loaded): placement does not move
    await act(async () => root.render(<Probe value={true} seen={seen} />));
    expect(values.at(-1)).toBe(false);
    await act(async () => root.unmount());
  });
});
