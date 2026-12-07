import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Checkbox, Loading, Select } from "./ui";

function describedById(html: string): string | null {
  return /aria-describedby="([^"]+)"/.exec(html)?.[1] ?? null;
}

describe("Checkbox", () => {
  it("wiąże komunikat błędu z polem przez aria-describedby", () => {
    const html = renderToStaticMarkup(<Checkbox label="Mam 16 lat" error="Wymagane" />);
    const id = describedById(html);
    expect(id).toBeTruthy();
    expect(html).toContain(`id="${id}"`);
    expect(html).toContain('aria-invalid="true"');
  });

  it("bez błędu nie ma aria-describedby", () => {
    expect(renderToStaticMarkup(<Checkbox label="x" />)).not.toContain("aria-describedby");
  });
});

describe("Select", () => {
  it("przyjmuje error: obrys, aria-invalid i powiązanie z komunikatem", () => {
    const html = renderToStaticMarkup(
      <Select label="Dystans" error="Wybierz dystans">
        <option>5 km</option>
      </Select>,
    );
    const id = describedById(html);
    expect(html).toContain(`id="${id}"`);
    expect(html).toContain("border-bad");
    expect(html).toContain('aria-invalid="true"');
  });

  it("łączy błąd i podpowiedź w jednym aria-describedby", () => {
    const html = renderToStaticMarkup(
      <Select label="Dystans" hint="Podpowiedź" error="Błąd">
        <option>5 km</option>
      </Select>,
    );
    expect(describedById(html)?.split(" ")).toHaveLength(2);
  });
});

describe("Loading", () => {
  it("bez błędu pokazuje tekst ładowania", () => {
    const html = renderToStaticMarkup(<Loading text="Wczytywanie…" />);
    expect(html).toContain("Wczytywanie…");
    expect(html).toContain('role="status"');
    expect(html).not.toContain("aria-live");
    expect(html).not.toContain("Spróbuj ponownie");
  });

  it("with `skeleton` shows one labelled status region of decorative blocks and no title bar", () => {
    const html = renderToStaticMarkup(<Loading text="Wczytywanie…" skeleton="calendar" />);
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('data-skeleton="calendar"');
    expect(html).not.toContain("h-8 w-48");
    expect(html.match(/role="status"/g)).toHaveLength(1);
  });

  it("an error replaces the skeleton with the alert and retry", () => {
    const html = renderToStaticMarkup(<Loading text="x" skeleton="cards" error onRetry={() => undefined} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain("Spróbuj ponownie");
    expect(html).not.toContain("data-skeleton");
  });

  it("po błędzie wczytania pokazuje komunikat i przycisk „Spróbuj ponownie”", () => {
    const html = renderToStaticMarkup(<Loading text="Wczytywanie…" error onRetry={() => undefined} />);
    expect(html).toContain('role="alert"');
    expect(html).toContain("Nie udało się wczytać danych.");
    expect(html).toContain("Spróbuj ponownie");
    expect(html).not.toContain("Wczytywanie…");
  });
});
