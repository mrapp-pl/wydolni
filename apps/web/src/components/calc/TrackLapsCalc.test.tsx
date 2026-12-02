import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { TRACK_PACE_TABLE_DISTANCES_M, trackSplitsTable } from "@wydolni/core/pace-table";
import sitemap from "@/app/sitemap";
import { TrackLapsCalc } from "./TrackLapsCalc";

const html = renderToStaticMarkup(<TrackLapsCalc />);

describe("TrackLapsCalc — czasy odcinków", () => {
  it("tabela czasów jest w HTML bez JS: wiersz na każde tempo, kolumna na każdy odcinek", () => {
    expect(html).toContain("Czasy odcinków na bieżni");
    for (const m of TRACK_PACE_TABLE_DISTANCES_M) expect(html).toContain(`${m} m`);
    expect(trackSplitsTable().length).toBeGreaterThan(10);
  });

  it("nie pokazuje „:60” w czasach odcinków", () => {
    expect(html).not.toMatch(/\d:60/);
  });

  it("linkuje do /narzedzia/czasy-odcinkow, które jest w sitemap", () => {
    expect(html).toContain('href="/narzedzia/czasy-odcinkow"');
    expect(sitemap().map((e) => new URL(e.url).pathname)).toContain("/narzedzia/czasy-odcinkow");
  });
});
