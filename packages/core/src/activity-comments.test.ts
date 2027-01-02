import { describe, expect, it } from "vitest";
import {
  COMMENT_MAX_LENGTH,
  commentAuthor,
  commentBody,
  countUnreadComments,
  lastCommentAt,
  linkifyComment,
  parseSeenComments, withSeenThread,
  safeHttpsUrl,
  sortThread,
} from "./activity-comments";

describe("commentBody", () => {
  it("trims and rejects empty or too long text", () => {
    expect(commentBody("  Dobra robota  ")).toBe("Dobra robota");
    expect(commentBody("   ")).toBeNull();
    expect(commentBody("a".repeat(COMMENT_MAX_LENGTH))).toHaveLength(COMMENT_MAX_LENGTH);
    expect(commentBody("a".repeat(COMMENT_MAX_LENGTH + 1))).toBeNull();
  });
});

describe("safeHttpsUrl", () => {
  it("accepts https addresses with a real host", () => {
    expect(safeHttpsUrl("https://youtu.be/abc")).toBe("https://youtu.be/abc");
    expect(safeHttpsUrl("https://drive.google.com/file/d/1/view?usp=sharing")).toBe("https://drive.google.com/file/d/1/view?usp=sharing");
  });

  it("refuses other schemes, credentials and bare hosts", () => {
    expect(safeHttpsUrl("http://example.com")).toBeNull();
    expect(safeHttpsUrl("javascript:alert(1)")).toBeNull();
    expect(safeHttpsUrl("https://user:pass@example.com")).toBeNull();
    expect(safeHttpsUrl("https://localhost/x")).toBeNull();
    expect(safeHttpsUrl("not a url")).toBeNull();
  });
});

describe("linkifyComment", () => {
  it("turns https links into link segments and keeps the rest as text", () => {
    expect(linkifyComment("Zobacz https://vimeo.com/123 i daj znać.")).toEqual([
      { kind: "text", text: "Zobacz " },
      { kind: "link", text: "https://vimeo.com/123", href: "https://vimeo.com/123" },
      { kind: "text", text: " i daj znać." },
    ]);
  });

  it("leaves sentence punctuation outside the link", () => {
    const parts = linkifyComment("Film: https://youtu.be/xyz.");
    expect(parts[1]).toEqual({ kind: "link", text: "https://youtu.be/xyz", href: "https://youtu.be/xyz" });
    expect(parts[2]).toEqual({ kind: "text", text: "." });
  });

  it("does not link http, javascript or data addresses", () => {
    for (const text of ["http://example.com", "javascript:alert(1)", "data:text/html,x"]) {
      expect(linkifyComment(text)).toEqual([{ kind: "text", text }]);
    }
  });

  it("handles several links and text without links", () => {
    const parts = linkifyComment("https://a.pl/1 oraz https://b.pl/2");
    expect(parts.filter((p) => p.kind === "link")).toHaveLength(2);
    expect(linkifyComment("Bez linku")).toEqual([{ kind: "text", text: "Bez linku" }]);
    expect(linkifyComment("")).toEqual([]);
  });

  it("joined segments give back the original text", () => {
    const text = "Analiza (https://drive.google.com/x?a=1), potem https://youtu.be/q!";
    expect(linkifyComment(text).map((p) => p.text).join("")).toBe(text);
  });
});

describe("thread helpers", () => {
  const thread = [
    { id: "b", authorId: "coach", createdAt: "2026-12-20T10:00:00.000Z" },
    { id: "a", authorId: "athlete", createdAt: "2026-12-20T09:00:00.000Z" },
    { id: "c", authorId: "coach", createdAt: "2026-12-20T10:00:00.000Z" },
  ];

  it("sorts oldest first by [created_at, id]", () => {
    expect(sortThread(thread).map((c) => c.id)).toEqual(["a", "b", "c"]);
  });

  it("labels authors from the viewer's side", () => {
    expect(commentAuthor("athlete", "athlete", "athlete")).toBe("self");
    expect(commentAuthor("coach", "athlete", "athlete")).toBe("coach");
    expect(commentAuthor("athlete", "coach", "athlete")).toBe("athlete");
    expect(commentAuthor("coach", "coach", "athlete")).toBe("self");
  });

  it("counts only the other side's comments after the last visit", () => {
    expect(countUnreadComments(thread, "athlete", null)).toBe(2);
    expect(countUnreadComments(thread, "athlete", "2026-12-20T10:00:00.000Z")).toBe(0);
    expect(countUnreadComments(thread, "coach", "2026-12-20T08:00:00.000Z")).toBe(1);
  });

  it("knows the newest comment time", () => {
    expect(lastCommentAt(thread)).toBe("2026-12-20T10:00:00.000Z");
    expect(lastCommentAt([])).toBeNull();
  });
});

describe("parseSeenComments", () => {
  it("keeps string values and survives bad input", () => {
    expect(parseSeenComments('{"a":"2026-12-20T10:00:00.000Z","b":3}')).toEqual({ a: "2026-12-20T10:00:00.000Z" });
    expect(parseSeenComments("[1]")).toEqual({});
    expect(parseSeenComments("{")).toEqual({});
    expect(parseSeenComments(null)).toEqual({});
  });
});

describe("withSeenThread", () => {
  it("moves the mark only forward and keeps the 300 most recent threads", () => {
    const seen = { a: "2026-12-20T10:00:00.000Z" };
    expect(withSeenThread(seen, "a", "2026-12-19T10:00:00.000Z")).toBe(seen);
    expect(withSeenThread(seen, "a", null)).toBe(seen);
    expect(withSeenThread(seen, "b", "2026-12-21T10:00:00.000Z")).toEqual({ ...seen, b: "2026-12-21T10:00:00.000Z" });
    const full = Object.fromEntries(Array.from({ length: 300 }, (_, i) => [`t${i}`, `2026-12-20T10:00:${String(i).padStart(3, "0")}Z`]));
    const next = withSeenThread(full, "new", "2026-12-22T10:00:00.000Z");
    expect(Object.keys(next)).toHaveLength(300);
    expect(next.new).toBeTruthy();
    expect(next.t0).toBeUndefined();
  });
});
