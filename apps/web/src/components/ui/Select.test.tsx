import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { controlClass, CONTROL_SURFACE } from "./control";
import { Field } from "./Field";
import { Select } from "./Select";

const options = [
  <option key="a" value="a">
    A
  </option>,
];

describe("Select", () => {
  it("links label, hint and error (both stay visible) to the select", () => {
    const html = renderToStaticMarkup(
      <Select label="Dystans" hint="Wybierz start" error="Wymagane" defaultValue="a">
        {options}
      </Select>,
    );
    const id = /<select id="([^"]+)"/.exec(html)?.[1];
    expect(id).toBeTruthy();
    expect(html).toContain(`for="${id}"`);
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain(`aria-describedby="${id}-hint ${id}-error"`);
    expect(html).toContain('role="alert"');
    expect(html).toContain("Wybierz start");
  });

  it("shows the hint and a visible (line-strong) border when valid", () => {
    const html = renderToStaticMarkup(
      <Select label="Dystans" hint="Wybierz start">
        {options}
      </Select>,
    );
    expect(html).toContain("Wybierz start");
    expect(html).toContain("border-line-strong");
    expect(html).not.toContain("aria-invalid");
  });

  it("shares one surface with Field (same height, radius, focus) and switches to the error border", () => {
    const select = renderToStaticMarkup(<Select label="x">{options}</Select>);
    const field = renderToStaticMarkup(<Field label="x" />);
    for (const html of [select, field]) expect(html).toContain(CONTROL_SURFACE);
    expect(controlClass({ error: true })).toContain("border-bad");
    expect(controlClass({ error: true })).not.toContain("border-line-strong");
  });

  it("keeps the 44 px touch height on coarse pointers", () => {
    expect(CONTROL_SURFACE).toContain("pointer-coarse:min-h-11");
  });
});
