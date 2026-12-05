import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { sources } from "@/test/sources";

const root = join(__dirname, "../../../../mobile/src");

/** Conditionally rendered success messages (`{done ? <AppText tone="ok" ...>`) that lack a live region. */
function silentOkMessages(code: string): number[] {
  const out: number[] = [];
  const re = /(?:\?|&&)\s*<AppText\b[^>]*\btone="ok"[^>]*>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code))) {
    if (!/accessibilityLiveRegion=/.test(m[0])) out.push(code.slice(0, m.index).split("\n").length);
  }
  return out;
}

describe("mobile post-action messages", () => {
  it("every conditional tone=\"ok\" message is announced through accessibilityLiveRegion", () => {
    const bad: string[] = [];
    for (const f of sources(root, { tsxOnly: true })) {
      for (const line of silentOkMessages(readFileSync(f, "utf8"))) bad.push(`${f.replace(root, "")}:${line}`);
    }
    expect(bad).toEqual([]);
  });

  it("detects a silent success message (guard self-check)", () => {
    expect(silentOkMessages(`{saved ? <AppText tone="ok">x</AppText> : null}`)).toEqual([1]);
    expect(silentOkMessages(`{saved ? <AppText tone="ok" accessibilityLiveRegion="polite">x</AppText> : null}`)).toEqual([]);
  });
});
