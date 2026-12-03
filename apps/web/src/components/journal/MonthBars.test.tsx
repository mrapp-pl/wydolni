import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { seriousViolations } from "@/test/axe";
import { MonthBars } from "./MonthBars";

const names = ["", "styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"];
const element = (
  <MonthBars
    monthlyKm={[10, 0, 25.5, 0, 0, 0, 0, 0, 0, 0, 0, 40]}
    max={40}
    monthName={(m) => names[m] ?? ""}
    monthShort={(m) => (names[m] ?? "").slice(0, 3)}
  />
);

describe("MonthBars", () => {
  it("słupki są ukryte przed czytnikiem, a liczby czyta tabela", () => {
    const html = renderToStaticMarkup(element);
    expect(html).toMatch(/<ol aria-hidden="true"/);
    expect(html).toContain("<th scope=\"row\">marzec</th><td>25,5 km</td>");
  });
  it("najlepszy miesiąc ma podpis, a porównanie z rokiem wcześniej ma kreskę, legendę i kolumnę w tabeli", () => {
    const html = renderToStaticMarkup(
      <MonthBars
        monthlyKm={[10, 0, 25.5, 0, 0, 0, 0, 0, 0, 0, 0, 40]}
        max={40}
        monthName={(m) => names[m] ?? ""}
        monthShort={(m) => (names[m] ?? "").slice(0, 3)}
        previousMonthlyKm={[0, 0, 30, 0, 0, 0, 0, 0, 0, 0, 0, 20]}
        previousLabel="2025"
        legend="rok wcześniej (2025)"
      />,
    );
    expect(html).toContain(">40</span>");
    expect(html.match(/border-t-2/g)).toHaveLength(3); // 2 kreski + znacznik legendy
    expect(html).toContain("<th scope=\"col\">2025</th>");
    expect(html).toContain("<td>30 km</td>");
  });
  it("pierwszy nagłówek kolumny ma dostępną nazwę", () => {
    const html = renderToStaticMarkup(
      <MonthBars monthlyKm={Array(12).fill(0)} max={1} monthName={() => "m"} monthShort={() => "m"} previousMonthlyKm={Array(12).fill(0)} previousLabel="2025" legend="x" monthColumnLabel="Month" />,
    );
    expect(html).not.toContain('<th scope="col"></th>');
    expect(html).toContain('<th scope="col"><span class="sr-only">Month</span></th>');
  });
  it("z numbersLabel tabela jest widoczna w <details>, a nie sr-only (dotyk)", () => {
    const html = renderToStaticMarkup(
      <MonthBars monthlyKm={[10, 0, 25.5, 0, 0, 0, 0, 0, 0, 0, 0, 40]} max={40} monthName={(m) => names[m] ?? ""} monthShort={(m) => (names[m] ?? "").slice(0, 3)} numbersLabel="Pokaż liczby" />,
    );
    expect(html).toContain("<summary");
    expect(html).toContain("Pokaż liczby");
    expect(html).not.toContain("sr-only");
    expect(html.match(/<table/g)).toHaveLength(1);
    expect(html).toContain("<td>25,5 km</td>");
  });
  it("axe: 0 naruszeń serious/critical", async () => {
    expect(await seriousViolations(element)).toEqual([]);
  });
});
