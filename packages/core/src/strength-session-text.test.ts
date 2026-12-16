import { describe, expect, it } from "vitest";
import { prescriptionLine, sessionAsText, type SessionTextItem } from "./strength-session-text";

const rx = (over: Partial<SessionTextItem>): SessionTextItem => ({
  position: 1, exercise: "Przysiad", repsText: "8", sets: 3, rir: "", tempo: "", restText: "", loadText: "", optional: false, ...over,
});

describe("sessionAsText (#2195)", () => {
  it("full line: sets × reps, load, RIR, tempo and rest in the card's notation", () => {
    expect(prescriptionLine(rx({ loadText: "60kg", rir: "rir2", tempo: "3010", restText: "150" }))).toBe(
      "Przysiad 3 × 8 · 60 kg · RIR 2 · 3010 · przerwa 150 s",
    );
  });

  it("per-side reps and distance", () => {
    expect(prescriptionLine(rx({ exercise: "Wykrok", repsText: "8+8", loadText: "2x12kg" }))).toBe("Wykrok 3 × 8+8 · 2 × 12 kg");
    expect(prescriptionLine(rx({ exercise: "Spacer farmera", repsText: "20m", sets: 2 }))).toBe("Spacer farmera 2 × 20 m");
  });

  it("missing load or sets leaves them out instead of empty separators", () => {
    expect(prescriptionLine(rx({ exercise: "Pompki", repsText: "10", sets: null }))).toBe("Pompki 10");
    expect(prescriptionLine(rx({ exercise: "Deska", repsText: "", sets: 3, loadText: "-" }))).toBe("Deska 3 serie");
    expect(prescriptionLine(rx({ exercise: "Podciąganie", loadText: "bw" }))).toBe("Podciąganie 3 × 8 · masa ciała");
  });

  it("optional exercises are marked; unparsable notation keeps the coach's text", () => {
    expect(prescriptionLine(rx({ exercise: "Face pull", repsText: "12-15", optional: true }))).toBe("Face pull 3 × 12-15 (opcjonalne)");
  });

  it("numbers exercises in their order under the heading", () => {
    const text = sessionAsText("Siła zimą · Tydz. 2 · Trening A", [
      rx({ position: 2, exercise: "Hip thrust", repsText: "10" }),
      rx({ position: 1, loadText: "60 kg" }),
    ]);
    expect(text).toBe("Siła zimą · Tydz. 2 · Trening A\n1. Przysiad 3 × 8 · 60 kg\n2. Hip thrust 3 × 10");
  });

  it("empty session gives just the heading", () => {
    expect(sessionAsText("Trening B", [])).toBe("Trening B");
  });
});
