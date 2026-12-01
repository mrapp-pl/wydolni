import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HiddenTable } from "./WeekCard";

describe("HiddenTable (#1171)", () => {
  it("ma opis tabeli (caption) dla czytnika ekranu", () => {
    const html = renderToStaticMarkup(<HiddenTable caption="Tydzień biegowy" head={["Dzień", "km"]} rows={[["pon.", "5"]]} />);
    expect(html).toContain("<caption>Tydzień biegowy</caption>");
    expect(html).toContain('<th scope="col">Dzień</th>');
  });
});
