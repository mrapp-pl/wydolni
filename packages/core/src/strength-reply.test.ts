import { describe, expect, it } from "vitest";
import { countUnseenReplies, isReplyUnseen, markRepliesSeen, parseSeenReplies } from "./strength-reply";

const log = (id: string, coachReply: string) => ({ id, coachReply });

describe("isReplyUnseen", () => {
  it("is false without a log or a reply", () => {
    expect(isReplyUnseen(null, {})).toBe(false);
    expect(isReplyUnseen(log("a", ""), {})).toBe(false);
    expect(isReplyUnseen(log("a", "   \n"), {})).toBe(false);
  });
  it("is true for a reply never seen", () => {
    expect(isReplyUnseen(log("a", "Zmniejsz ciężar o 5 kg"), {})).toBe(true);
  });
  it("is false once the same text was seen, true again when the coach edits it", () => {
    expect(isReplyUnseen(log("a", " Dobrze "), { a: "Dobrze" })).toBe(false);
    expect(isReplyUnseen(log("a", "Dobrze, ale wolniej"), { a: "Dobrze" })).toBe(true);
  });
});

describe("countUnseenReplies / markRepliesSeen", () => {
  const logs = [log("a", "x"), log("b", ""), log("c", "z"), null];
  it("counts only unseen replies", () => {
    expect(countUnseenReplies(logs, {})).toBe(2);
    expect(countUnseenReplies(logs, { a: "x" })).toBe(1);
  });
  it("marks them seen and keeps the same object when nothing changes", () => {
    const seen = markRepliesSeen(logs, {});
    expect(seen).toEqual({ a: "x", c: "z" });
    expect(countUnseenReplies(logs, seen)).toBe(0);
    expect(markRepliesSeen(logs, seen)).toBe(seen);
  });
});

describe("parseSeenReplies", () => {
  it("survives empty and broken storage", () => {
    expect(parseSeenReplies(null)).toEqual({});
    expect(parseSeenReplies("{")).toEqual({});
    expect(parseSeenReplies("[1]")).toEqual({});
    expect(parseSeenReplies('{"a":"x","b":3}')).toEqual({ a: "x" });
  });
});
