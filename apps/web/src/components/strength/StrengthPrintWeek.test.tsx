// @vitest-environment jsdom
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { LoadedSession } from "@wydolni/data/strength";
import { StrengthPrintWeek } from "./StrengthPrintWeek";

const rx = (over: Partial<LoadedSession["items"][number]["prescription"]>): LoadedSession["items"][number] => ({
  log: null,
  prescription: {
    id: "r1", sessionId: "s1", position: 0, exercise: "hip thrust", catalogKey: null, repsText: "8+8", sets: 3, rir: "rir2",
    tempo: "2011", restText: "(30s)150s", loadText: "30kg", coachComment: "optional if time", videoUrl: "https://example.com/v", optional: true,
    ...over,
  },
});
const session = (items: LoadedSession["items"]): LoadedSession => ({
  session: { id: "s1", programId: "p", week: 1, label: "A", position: 0, plannedOn: null },
  items,
});

describe("StrengthPrintWeek", () => {
  it("prints the coach's raw notation, comment and video as text, plus an empty load column", () => {
    const html = renderToStaticMarkup(<StrengthPrintWeek title="Siła zimą" week={1} sessions={[session([rx({})])]} accessory={null} />);
    expect(html).toContain("print-sheet");
    for (const text of ["hip thrust", "8+8", "rir2", "2011", "(30s)150s", "30kg", "https://example.com/v", "optional if time", "Użyty ciężar"]) expect(html).toContain(text);
    expect(html).toContain("Siła zimą");
  });

  it("lists the accessory block and handles an empty session", () => {
    const acc = session([rx({ exercise: "clamshells", sets: 3, repsText: "12", coachComment: "na stronę", optional: false })]);
    const html = renderToStaticMarkup(<StrengthPrintWeek title="P" week={2} sessions={[session([])]} accessory={acc} />);
    expect(html).toContain("clamshells");
    expect(html).toContain("Brak ćwiczeń w tym treningu.");
  });
});
