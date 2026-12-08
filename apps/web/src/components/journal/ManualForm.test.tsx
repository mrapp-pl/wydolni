import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { ActivitiesRepo } from "@wydolni/data/activities";
import { ManualForm } from "./ManualForm";

function html() {
  return renderToStaticMarkup(<ManualForm repo={{} as ActivitiesRepo} onSaved={() => undefined} onCancel={() => undefined} />);
}

describe("formularz „Dodaj trening”", () => {
  it("na wierzchu jest najwyżej 5 pól (data, godzina, rodzaj, dystans, czas); reszta pod „Więcej szczegółów”", () => {
    const out = html();
    const [top, more] = out.split('id="manual-more"');
    expect(more).toBeDefined();
    const count = (h: string) => (h.match(/<(input|select|textarea)\b/g) ?? []).length;
    expect(count(top!)).toBe(5);
    expect(count(more!)).toBeGreaterThanOrEqual(4);
    expect(out).toContain('aria-expanded="false"');
    expect(out).toContain('aria-controls="manual-more"');
  });

  it("odczucie wysiłku wybiera się przez RpePicker, a tętno ma jednostkę", () => {
    const out = html();
    expect(out).toContain('aria-pressed="false"');
    expect(out).toContain("ud./min");
    expect(out).not.toContain("Jednostka z katalogu");
  });
});

describe("ochrona przed utratą wpisanych danych", () => {
  it("Anuluj i zamknięcie karty pytają dopiero, gdy coś wpisano (isFormDirty)", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(new URL("./ManualForm.tsx", import.meta.url), "utf8");
    expect(src).toContain("isFormDirty(initialValues, values)");
    expect(src).toContain('addEventListener("beforeunload"');
    expect(src).toContain("<ConfirmDialog");
    expect(src).toContain("dirty ? setConfirmingDiscard(true) : onCancel()");
    expect(src).toContain("onClick={cancel}");
  });
});
