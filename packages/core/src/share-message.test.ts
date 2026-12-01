import { describe, expect, it } from "vitest";
import { shareChannelUrl, shareMessage } from "./share-message";

const url = "https://www.wydolni.pl/kalkulatory/tempo?a=1&b=2";

describe("shareMessage", () => {
  it("łączy zdanie i link, bez podwójnej interpunkcji", () => {
    expect(shareMessage("Mój wynik w kalkulatorze Wydolni.", url).text).toBe(`Mój wynik w kalkulatorze Wydolni: ${url}`);
    expect(shareMessage("  Zacznijmy razem:  ", url).subject).toBe("Zacznijmy razem");
  });
});

describe("shareChannelUrl", () => {
  const msg = shareMessage("Mój wynik", url);
  it("WhatsApp: wa.me z zakodowanym tekstem (& w linku nie ucieka)", () => {
    const link = shareChannelUrl("whatsapp", msg);
    expect(link.startsWith("https://wa.me/?text=")).toBe(true);
    expect(link).toContain("%26b%3D2");
    expect(new URL(link).searchParams.get("text")).toBe(msg.text);
  });
  it("SMS: schemat sms: z body", () => {
    expect(shareChannelUrl("sms", msg)).toBe(`sms:?&body=${encodeURIComponent(msg.text)}`);
  });
  it("e-mail: mailto z tematem i treścią", () => {
    const link = shareChannelUrl("email", msg);
    expect(link.startsWith("mailto:?subject=M%C3%B3j%20wynik&body=")).toBe(true);
  });
});
