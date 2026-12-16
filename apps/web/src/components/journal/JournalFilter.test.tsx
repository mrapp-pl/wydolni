import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { t } from "@wydolni/ui-tokens/i18n";
import { JournalFilter } from "./JournalScreen";

const noop = () => {};

describe("JournalFilter", () => {
  it("shows sport chips only when there is more than one sport, with pressed state and a polite count", () => {
    const html = renderToStaticMarkup(<JournalFilter sports={["run", "ride"]} sport="ride" period="4weeks" shown={3} onSport={noop} onPeriod={noop} />);
    expect(html).toContain(t("journal.sport.ride"));
    expect(html).toContain('aria-pressed="true"');
    expect(html).toContain(t("journal.filter.periods.4weeks"));
    expect(html).toContain('role="status"');
    expect(html).toContain("3");
  });

  it("hides the sport group for a single sport but keeps the period chips", () => {
    const html = renderToStaticMarkup(<JournalFilter sports={["run"]} sport={null} period="all" shown={5} onSport={noop} onPeriod={noop} />);
    expect(html).not.toContain(t("journal.filter.sports"));
    expect(html).toContain(t("journal.filter.period"));
  });

  it("shows a labelled search field only when a handler is given", () => {
    const withSearch = renderToStaticMarkup(<JournalFilter sports={["run"]} sport={null} period="all" shown={5} query="łąka" onQuery={noop} onSport={noop} onPeriod={noop} />);
    expect(withSearch).toContain(t("journal.filter.search"));
    expect(withSearch).toContain('type="search"');
    expect(withSearch).toContain('value="łąka"');
    const without = renderToStaticMarkup(<JournalFilter sports={["run"]} sport={null} period="all" shown={5} onSport={noop} onPeriod={noop} />);
    expect(without).not.toContain('type="search"');
  });
});

describe("JournalFilter — Pagórkowate (#2221)", () => {
  const noop = () => {};
  it("shows the chip only with onHilly, pressed state and the threshold hint when on", () => {
    expect(renderToStaticMarkup(<JournalFilter sports={["run"]} sport={null} period="all" shown={5} onSport={noop} onPeriod={noop} />)).not.toContain("Pagórkowate");
    const off = renderToStaticMarkup(<JournalFilter sports={["run"]} sport={null} period="all" shown={5} onSport={noop} onPeriod={noop} hilly={false} onHilly={noop} />);
    expect(off).toContain("Pagórkowate");
    expect(off).not.toContain("w górę na km");
    const on = renderToStaticMarkup(<JournalFilter sports={["run"]} sport={null} period="all" shown={2} onSport={noop} onPeriod={noop} hilly onHilly={noop} />);
    expect(on).toMatch(/aria-pressed="true"[^>]*>Pagórkowate/);
    expect(on).toContain("co najmniej 15");
  });
});
