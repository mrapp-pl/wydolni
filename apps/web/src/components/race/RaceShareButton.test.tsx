import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { pickMessages } from "@wydolni/ui-tokens/i18n/scoped";
import { shareMessage } from "@wydolni/core/share-message";
import { RaceShareButton } from "./RaceShareButton";

const messages = pickMessages(["starty.detail"]);
const props = { url: "https://www.wydolni.pl/starty/x", intro: "Biegniemy razem? Start, 1 stycznia (10 km)", messages };

describe("RaceShareButton (#1159)", () => {
  it("pokazuje przycisk i wyjaśnienie, że nic nie jest zapisywane; ukrywa się w druku", () => {
    const html = renderToStaticMarkup(<RaceShareButton {...props} />);
    expect(html).toContain("Biegniemy razem? Wyślij znajomym");
    expect(html).toContain("nic nie zapisujemy");
    expect(html).toContain("print:hidden");
    expect(html).not.toContain('role="status"');
  });

  it("wiadomość = zdanie ze startem + sam link do strony (bez parametrów)", () => {
    const m = shareMessage(props.intro, props.url);
    expect(m.text).toBe("Biegniemy razem? Start, 1 stycznia (10 km): https://www.wydolni.pl/starty/x");
    expect(m.text).not.toContain("?utm");
  });
});
