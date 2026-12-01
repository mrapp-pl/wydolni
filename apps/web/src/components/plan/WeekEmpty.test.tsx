import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { WeekEmpty } from "./WeekEmpty";

describe("WeekEmpty", () => {
  it("explains the empty week and links to the goal plan wizard", () => {
    const html = renderToStaticMarkup(<WeekEmpty />);
    expect(html).toContain("Ten tydzień jest pusty");
    expect(html).toContain('href="/plan-na-cel"');
    expect(html).toContain("Plan pod mój cel");
    expect(html).toContain('href="/kalkulatory/wyzwanie-4-tygodnie#stale-terminy"');
  });
});
