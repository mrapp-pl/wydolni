import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Source guard: every `<Pressable>` in the phone app must be a >= 44 pt target (layout.touch / minHeight / hitSlop)
// and expose an accessibilityRole; a Pressable without visible text must also have an accessibilityLabel.
// The rules are applied by hand, so this scan fails with file:line offenders when someone forgets one.
const ROOT = join(__dirname, "../../../apps/mobile/src");

/** Pressables that are exempt on purpose. Key = "path:rule" (rule: touch | role | label). Every entry needs a reason. */
const ALLOWED: ReadonlyArray<{ file: string; rule: "touch" | "role" | "label"; reason: string }> = [
  // Featured-calculator cards (line ~134, ~162) are multi-line panels with padding and a big number, far taller than 44 pt.
  { file: "app/(tabs)/wiecej/kalkulatory.tsx", rule: "touch", reason: "multi-line cards, always taller than 44 pt" },
];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}

type Pressable = { line: number; open: string; body: string };

/** Finds each `<Pressable ...>` opening tag (balanced `{}` so `=>` and objects don't end it) and its element body. */
function pressables(text: string): Pressable[] {
  const found: Pressable[] = [];
  for (const m of text.matchAll(/<Pressable\b/g)) {
    const start = m.index ?? 0;
    let depth = 0;
    let i = start + m[0].length;
    for (; i < text.length; i++) {
      const c = text[i];
      if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === ">" && depth === 0 && text[i - 1] !== "=") break;
    }
    const open = text.slice(start, i + 1);
    const selfClosing = open.endsWith("/>");
    const end = selfClosing ? i + 1 : text.indexOf("</Pressable>", i);
    found.push({
      line: text.slice(0, start).split("\n").length,
      open,
      body: selfClosing || end < 0 ? "" : text.slice(i + 1, end),
    });
  }
  return found;
}

const HAS_TOUCH = /layout\.touch|rowStyle\(|hitSlop|minHeight:\s*(4[4-9]|[5-9]\d|\d{3,})\b/;

describe("mobile Pressable accessibility and touch targets", () => {
  it("finds the Pressables it is supposed to guard (scanner sanity)", () => {
    const count = sourceFiles(ROOT).reduce((n, f) => n + pressables(readFileSync(f, "utf8")).length, 0);
    expect(count).toBeGreaterThan(30);
  });

  it("every Pressable has a 44 pt target, a role, and a label when it has no text (or is allow-listed)", () => {
    const allowed = new Set(ALLOWED.map((a) => `${a.file}:${a.rule}`));
    const offenders: string[] = [];
    for (const file of sourceFiles(ROOT)) {
      const rel = file.slice(ROOT.length + 1);
      for (const p of pressables(readFileSync(file, "utf8"))) {
        // `{...props}` forwards role/label/size from the caller (Button): the caller is scanned instead.
        const spreads = /\{\.\.\./.test(p.open);
        const checks: Array<[rule: string, ok: boolean]> = [
          ["touch", spreads || HAS_TOUCH.test(p.open)],
          ["role", spreads || /accessibilityRole=/.test(p.open)],
          ["label", spreads || /accessibilityLabel=/.test(p.open) || /<\w*Text\b|\{[^}]*label[^}]*\}/.test(p.body)],
        ];
        for (const [rule, ok] of checks) {
          if (!ok && !allowed.has(`${rel}:${rule}`)) offenders.push(`${rel}:${p.line}: Pressable without ${rule}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("allow-list entries carry a reason and still point at an existing file", () => {
    for (const { file, reason } of ALLOWED) {
      expect(reason.length, `${file}: give a reason`).toBeGreaterThan(10);
      expect(() => readFileSync(join(ROOT, file), "utf8")).not.toThrow();
    }
  });
});
