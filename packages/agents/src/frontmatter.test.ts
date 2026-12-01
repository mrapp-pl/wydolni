import { describe, expect, it } from "vitest";
import { splitFrontmatter } from "./content";

describe("splitFrontmatter", () => {
  it("rozdziela frontmatter YAML i treść", () => {
    const { data, body } = splitFrontmatter("---\ntitle: Tytuł\ntags: [a, b]\n---\n\nTreść wpisu\n");
    expect(data).toEqual({ title: "Tytuł", tags: ["a", "b"] });
    expect(body).toBe("Treść wpisu\n");
  });

  it("obsługuje końce linii CRLF i BOM", () => {
    const { data, body } = splitFrontmatter("﻿---\r\ntitle: X\r\n---\r\nTreść");
    expect(data).toEqual({ title: "X" });
    expect(body).toBe("Treść");
  });

  it("bez frontmattera zwraca data = null i całą treść", () => {
    expect(splitFrontmatter("Sam tekst\n---\nnie frontmatter")).toEqual({
      data: null,
      body: "Sam tekst\n---\nnie frontmatter",
    });
  });
});
