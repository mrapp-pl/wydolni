import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { todayLocal } from "@wydolni/core/calendar";
import { defaultCalendarYear, yearCalendar } from "@wydolni/core/year-calendar";
import { seriousViolations } from "@/test/axe";
import { YearCalendarTool } from "./YearCalendarTool";

describe("YearCalendarTool", () => {
  it("pokazuje tygodnie roku liczonego z dzisiejszej daty (nie na sztywno)", () => {
    const year = defaultCalendarYear(todayLocal());
    const html = renderToStaticMarkup(<YearCalendarTool />);
    expect(html).toContain(`Rok ${year} ma ${yearCalendar(year).length} tygodni`);
    expect(html).toContain(`<option value="${year + 1}"`);
  });

  it("arkusz do druku ma wszystkie tygodnie, kolumny km i notatek oraz stopkę", () => {
    const html = renderToStaticMarkup(<YearCalendarTool />);
    const sheet = html.slice(html.indexOf('class="print-sheet"'));
    const year = defaultCalendarYear(todayLocal());
    expect(sheet.match(/<tr class="h-\[8\.6mm\]"/g)).toHaveLength(yearCalendar(year).length);
    expect(sheet).toContain("Km");
    expect(sheet).toContain("Notatki");
    expect(sheet).toContain("za darmo, bez konta");
  });

  it("nie ma naruszeń axe (serious/critical)", async () => {
    expect(await seriousViolations(<YearCalendarTool />)).toEqual([]);
  });
});
