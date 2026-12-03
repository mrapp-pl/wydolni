import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RACE_TARGETS, TEMPO_HUB_DISTANCES } from "@wydolni/core/race-targets";
import TempoHubPage from "./page";

describe("/tempo hub", () => {
  const html = renderToStaticMarkup(<TempoHubPage />);

  it("groups the pace tables by distance in disclosures, only the first one open", () => {
    expect(html.match(/<details/g)).toHaveLength(TEMPO_HUB_DISTANCES.length);
    expect(html.match(/<details[^>]* open/g)).toHaveLength(1);
  });

  it("keeps every target page linked in the HTML", () => {
    for (const r of RACE_TARGETS) expect(html).toContain(`href="/tempo/${r.slug}"`);
  });
});
