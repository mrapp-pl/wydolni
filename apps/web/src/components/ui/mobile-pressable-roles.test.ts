import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { sources } from "@/test/sources";

const root = join(__dirname, "../../../../mobile/src");

/** Opening `<Pressable ...>` tags (up to the closing `>` that is not part of `=>`). */
function pressableTags(code: string): { line: number; tag: string }[] {
  const out: { line: number; tag: string }[] = [];
  const re = /<Pressable(?=[\s>])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(code))) {
    let depth = 0;
    let i = m.index + m[0].length;
    for (; i < code.length; i++) {
      const ch = code[i];
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
      else if (ch === ">" && depth === 0 && code[i - 1] !== "=") break;
    }
    out.push({ line: code.slice(0, m.index).split("\n").length, tag: code.slice(m.index, i + 1) });
  }
  return out;
}

describe("mobile Pressable accessibility", () => {
  it("every Pressable declares an accessibilityRole", () => {
    const bad: string[] = [];
    for (const f of sources(root, { tsxOnly: true })) {
      for (const { line, tag } of pressableTags(readFileSync(f, "utf8"))) {
        if (!/accessibilityRole=/.test(tag)) bad.push(`${f.replace(root, "")}:${line}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("detects a Pressable without a role (guard self-check)", () => {
    const sample = `<Pressable onPress={() => go()} style={({ pressed }) => x}>\n<Text/></Pressable>\n<Pressable accessibilityRole="link" onPress={f}>`;
    const tags = pressableTags(sample);
    expect(tags).toHaveLength(2);
    expect(/accessibilityRole=/.test(tags[0].tag)).toBe(false);
    expect(/accessibilityRole=/.test(tags[1].tag)).toBe(true);
  });
});
