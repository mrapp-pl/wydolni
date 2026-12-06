import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Notice } from "./Notice";

describe("Notice", () => {
  it("announces by tone: ok/warn → status, bad → alert, info → silent", () => {
    expect(renderToStaticMarkup(<Notice tone="ok">a</Notice>)).toContain('role="status"');
    expect(renderToStaticMarkup(<Notice tone="warn">a</Notice>)).toContain('role="status"');
    expect(renderToStaticMarkup(<Notice tone="bad">a</Notice>)).toContain('role="alert"');
    expect(renderToStaticMarkup(<Notice>a</Notice>)).not.toContain("role=");
  });
  it("announce=false drops the role (notice already inside a live region)", () => {
    expect(renderToStaticMarkup(<Notice tone="bad" announce={false}>a</Notice>)).not.toContain("role=");
  });
  it("always has a decorative icon (tone is never colour only) and an optional title", () => {
    const html = renderToStaticMarkup(<Notice tone="warn" title="Uwaga">tekst</Notice>);
    expect(html).toContain("<svg");
    expect(html).toContain("Uwaga");
    expect(html).toContain("tekst");
  });
});

describe("single Notice implementation", () => {
  const root = join(__dirname, "..", "..");
  function walk(dir: string): string[] {
    return readdirSync(dir).flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? walk(p) : /\.tsx?$/.test(n) && !/\.test\./.test(n) ? [p] : [];
    });
  }
  it("no other file defines a Notice component", () => {
    const offenders = walk(root).filter((f) => !f.endsWith(join("components", "ui", "Notice.tsx")) && /(function|const)\s+[A-Z]\w*Notice\s*[=(]|(?:function|const)\s+Notice\s*[=(]/.test(readFileSync(f, "utf8")));
    expect(offenders).toEqual([]);
  });
});
