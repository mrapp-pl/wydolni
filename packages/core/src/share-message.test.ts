import { describe, expect, it } from "vitest";
import { paceTargetShareIntro, rowLinkUrl, shareChannelUrl, shareMessage, splitRowAnchorId } from "./share-message";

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

describe("paceTargetShareIntro", () => {
  it("składa cel i tempo w jedno zdanie", () => {
    expect(paceTargetShareIntro("Półmaraton w 1:50", "5:13")).toBe("Półmaraton w 1:50 = 5:13/km");
  });
  it("razem z linkiem daje tekst gotowy do wklejenia, bez podwójnej interpunkcji", () => {
    const msg = shareMessage(paceTargetShareIntro("Maraton w 4:00 ", " 5:41"), "https://www.wydolni.pl/tempo/maraton-4-00");
    expect(msg.text).toBe("Maraton w 4:00 = 5:41/km: https://www.wydolni.pl/tempo/maraton-4-00");
    expect(msg.subject).toBe("Maraton w 4:00 = 5:41/km");
  });
  it("nie zawiera „4:60” dla tempa z formatPace", () => {
    expect(paceTargetShareIntro("x", "4:59")).not.toContain("4:60");
  });
});

describe("splitRowAnchorId / rowLinkUrl", () => {
  it("buduje stabilne id z kilometra, z kropką zamienioną na myślnik", () => {
    expect(splitRowAnchorId("even", 10)).toBe("km-10");
    expect(splitRowAnchorId("even", 21.0975)).toBe("km-21-0975");
    expect(splitRowAnchorId("negative", 21.1)).toBe("negatywny-km-21-1");
  });
  it("id są bezpieczne w adresie i różne między tabelami", () => {
    for (const km of [1, 2.5, 5, 21.0975, 42.195]) {
      expect(splitRowAnchorId("even", km)).toMatch(/^[a-z0-9-]+$/);
      expect(splitRowAnchorId("even", km)).not.toBe(splitRowAnchorId("negative", km));
    }
  });
  it("dokleja kotwicę i podmienia istniejącą", () => {
    expect(rowLinkUrl("https://www.wydolni.pl/tempo/x", "km-5")).toBe("https://www.wydolni.pl/tempo/x#km-5");
    expect(rowLinkUrl("https://www.wydolni.pl/tempo/x#km-10", "km-5")).toBe("https://www.wydolni.pl/tempo/x#km-5");
  });
});
