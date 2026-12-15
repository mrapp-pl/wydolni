import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Metric, MetricList } from "./Metric";

describe("Metric", () => {
  it("renders a label/number pair with the unit next to the number", () => {
    const html = renderToStaticMarkup(
      <dl>
        <Metric label="Dystans" value="12,4" unit="km" />
      </dl>,
    );
    expect(html).toContain("<dt");
    expect(html).toContain("Dystans");
    expect(html).toContain("tabular-nums");
    expect(html).toContain("km");
  });

  it("renders nothing for a missing measurement", () => {
    expect(renderToStaticMarkup(<Metric label="Moc" value={null} unit="W" />)).toBe("");
  });

  it("shows the hint as a second description", () => {
    const html = renderToStaticMarkup(
      <dl>
        <Metric label="Forma" value="+4" hint="świeżość" />
      </dl>,
    );
    expect(html.match(/<dd/g)).toHaveLength(2);
    expect(html).toContain("świeżość");
  });
});

describe("MetricList", () => {
  it("is a description list with the chosen column count", () => {
    const html = renderToStaticMarkup(
      <MetricList cols={3}>
        <Metric label="A" value="1" unit="x" />
      </MetricList>,
    );
    expect(html.startsWith("<dl")).toBe(true);
    expect(html).toContain("grid-cols-3");
  });
});

describe("Metric hint at 320 px (#926)", () => {
  it("wraps instead of cutting the text with an ellipsis", () => {
    const html = renderToStaticMarkup(
      <dl>
        <Metric label="Kondycja" value="34" hint="średnia z 6 tygodni" />
      </dl>,
    );
    const hint = html.slice(html.lastIndexOf("<dd"));
    expect(hint).toContain("średnia z 6 tygodni");
    expect(hint).not.toContain("truncate");
  });
});
