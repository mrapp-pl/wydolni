import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { RemoveThumbButton, Select } from "./ui";

describe("RemoveThumbButton", () => {
  it("ma nazwę dostępną i cel dotykowy 44 px na ekranie dotykowym", () => {
    const html = renderToStaticMarkup(<RemoveThumbButton label="Usuń zdjęcie" onClick={() => {}} />);
    expect(html).toContain('aria-label="Usuń zdjęcie"');
    expect(html).toContain('type="button"');
    expect(html).toContain("pointer-coarse:size-11");
  });
});

describe("Select", () => {
  it("ogłasza błąd przez role=alert i łączy go z polem", () => {
    const html = renderToStaticMarkup(
      <Select label="Posiłek" error="Wybierz posiłek" defaultValue="">
        <option value="">—</option>
      </Select>,
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain("Wybierz posiłek");
  });

  it("bez błędu nie renderuje alertu", () => {
    const html = renderToStaticMarkup(
      <Select label="Posiłek">
        <option value="">—</option>
      </Select>,
    );
    expect(html).not.toContain('role="alert"');
  });
});
