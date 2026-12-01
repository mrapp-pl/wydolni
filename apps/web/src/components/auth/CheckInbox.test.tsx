import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { CheckInbox } from "./CheckInbox";

describe("CheckInbox", () => {
  it("pokazuje komunikat z adresem, wskazówkę o spamie i „Zmień adres”", () => {
    const html = renderToStaticMarkup(<CheckInbox message="Wysłaliśmy link na ola@example.pl" onChangeAddress={() => {}} />);
    expect(html).toContain("ola@example.pl");
    expect(html).toContain("spamu");
    expect(html).toContain("Zmień adres e-mail");
    expect(html).not.toContain("Wyślij ponownie");
  });

  it("z onResend pokazuje nieaktywne „Wyślij ponownie” z odliczaniem od 60 s", () => {
    const html = renderToStaticMarkup(<CheckInbox message="x" onChangeAddress={() => {}} onResend={() => {}} />);
    expect(html).toContain("Wyślij ponownie za 60 s");
    expect(html).toMatch(/<button[^>]*disabled[^>]*>Wyślij ponownie za 60 s/);
  });
});
