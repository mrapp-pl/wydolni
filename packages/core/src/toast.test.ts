import { describe, expect, it } from "vitest";
import { TOAST_MS, TOAST_UNDO_MS, TOAST_UNDO_SCREEN_READER_MS, initialToastState, toastReducer } from "./toast";

describe("toastReducer", () => {
  it("shows a toast with the default duration", () => {
    const s = toastReducer(initialToastState, { type: "show", toast: { message: "Zapisano" } });
    expect(s.current).toEqual({ id: 1, message: "Zapisano", undoLabel: null, durationMs: TOAST_MS });
  });
  it("an undo toast stays longer", () => {
    const s = toastReducer(initialToastState, { type: "show", toast: { message: "Dodano", undoLabel: "Cofnij" } });
    expect(s.current?.undoLabel).toBe("Cofnij");
    expect(s.current?.durationMs).toBe(TOAST_UNDO_MS);
  });
  it("an undo toast stays at least 15 s with a screen reader on", () => {
    const s = toastReducer(initialToastState, { type: "show", toast: { message: "Usunięto", undoLabel: "Cofnij" }, screenReader: true });
    expect(s.current?.durationMs).toBe(TOAST_UNDO_SCREEN_READER_MS);
    expect(TOAST_UNDO_SCREEN_READER_MS).toBeGreaterThanOrEqual(15000);
    const long = toastReducer(initialToastState, { type: "show", toast: { message: "A", undoLabel: "Cofnij", durationMs: 30000 }, screenReader: true });
    expect(long.current?.durationMs).toBe(30000);
  });
  it("normal timings are unchanged without a screen reader or without undo", () => {
    const off = toastReducer(initialToastState, { type: "show", toast: { message: "A", undoLabel: "Cofnij" }, screenReader: false });
    expect(off.current?.durationMs).toBe(TOAST_UNDO_MS);
    const plain = toastReducer(initialToastState, { type: "show", toast: { message: "A" }, screenReader: true });
    expect(plain.current?.durationMs).toBe(TOAST_MS);
  });
  it("a new toast replaces the old one with a new id", () => {
    const a = toastReducer(initialToastState, { type: "show", toast: { message: "A" } });
    const b = toastReducer(a, { type: "show", toast: { message: "B" } });
    expect(b.current?.message).toBe("B");
    expect(b.current?.id).toBe(2);
  });
  it("ignores empty messages and bad durations", () => {
    expect(toastReducer(initialToastState, { type: "show", toast: { message: "  " } })).toBe(initialToastState);
    const s = toastReducer(initialToastState, { type: "show", toast: { message: "A", durationMs: -5 } });
    expect(s.current?.durationMs).toBe(TOAST_MS);
  });
  it("a stale dismiss does not close a newer toast", () => {
    const a = toastReducer(initialToastState, { type: "show", toast: { message: "A" } });
    const b = toastReducer(a, { type: "show", toast: { message: "B" } });
    expect(toastReducer(b, { type: "dismiss", id: 1 })).toBe(b);
    expect(toastReducer(b, { type: "dismiss", id: 2 }).current).toBeNull();
    expect(toastReducer(b, { type: "dismiss" }).current).toBeNull();
  });
});
