import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DataTable } from "./DataTable";

const html = renderToStaticMarkup(
  <DataTable
    caption="Speed to pace"
    headers={["Speed", "Pace"]}
    rows={[
      { key: 10, cells: ["10", "6:00"] },
      { key: 12, cells: ["12", "5:00"] },
    ]}
  />,
);

describe("DataTable", () => {
  it("renders a captioned table inside a named, focusable scroll region on a card", () => {
    expect(html).toContain("<caption");
    expect(html).toContain('role="region"');
    expect(html).toContain('aria-label="Speed to pace"');
    expect(html).toContain('tabindex="0"');
    expect(html).toContain("rounded-card");
  });

  it("uses column headers and makes the first cell of each row a row header", () => {
    expect(html.match(/<th scope="col"/g)).toHaveLength(2);
    expect(html.match(/<th scope="row"/g)).toHaveLength(2);
    expect(html.match(/<td /g)).toHaveLength(2);
  });

  it("accepts rich cells such as links", () => {
    const rich = renderToStaticMarkup(
      <DataTable caption="c" headers={["a"]} rows={[{ key: "x", cells: [<a key="l" href="/x">go</a>] }]} />,
    );
    expect(rich).toContain('<a href="/x">go</a>');
  });
});
