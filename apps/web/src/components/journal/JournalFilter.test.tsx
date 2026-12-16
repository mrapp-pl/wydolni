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

describe("JournalFilter hilly chip (#2221)", () => {
  const noop = () => {};
  it("shows a pressed/unpressed 'Pagórkowate' toggle in its own group with the threshold as description", () => {
    const off = renderToStaticMarkup(<JournalFilter sports={["run"]} sport={null} period="all" shown={5} onSport={noop} onPeriod={noop} hilly={false} onHilly={noop} />);
    expect(off).toContain('aria-label="Teren"');
    expect(off).toContain("Pagórkowate");
    expect(off).toContain('aria-pressed="false"');
    expect(off).toContain('aria-describedby="journal-hilly-hint"');
    expect(off).toContain("Co najmniej 15 m w górę na kilometr.");
    const on = renderToStaticMarkup(<JournalFilter sports={["run"]} sport={null} period="all" shown={2} onSport={noop} onPeriod={noop} hilly onHilly={noop} />);
    expect(on.match(/aria-pressed="true"/g)?.length).toBeGreaterThanOrEqual(1);
  });

  it("is hidden when the screen does not pass onHilly", () => {
    expect(renderToStaticMarkup(<JournalFilter sports={["run"]} sport={null} period="all" shown={5} onSport={noop} onPeriod={noop} />)).not.toContain("Pagórkowate");
  });
});
