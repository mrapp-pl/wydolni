import { describe, expect, it } from "vitest";
import { redactPii } from "./redact";

describe("redactPii — przypadki brzegowe", () => {
  it("konto z prefiksem PL i bez spacji", () => {
    expect(redactPii("PL12345678901234567890123456")).toBe("[KONTO_USUNIETE]");
    expect(redactPii("konto 12-3456-7890-1234-5678-9012-3456")).toBe("konto [KONTO_USUNIETE]");
  });

  it("PESEL nie wycina fragmentu dłuższej liczby ani numeru po plusie", () => {
    expect(redactPii("id 123456789012")).toBe("id 123456789012");
    expect(redactPii("PESEL 90010112345.")).toBe("PESEL [PESEL_USUNIETY].");
  });

  it("telefon rozpoznany po słowie zachowuje słowo i wycina tylko numer", () => {
    expect(redactPii("kom: 600700800")).toBe("kom: [TELEFON_USUNIETY]");
    expect(redactPii("kontakt 600-700-800")).toBe("kontakt [TELEFON_USUNIETY]");
  });

  it("nagłówki i hasła: zostaje nazwa pola, znika wartość", () => {
    expect(redactPii("Authorization: Bearer abc.def.ghi")).toBe("Authorization=[SEKRET_USUNIETY]");
    expect(redactPii("hasło=Tajne123")).toBe("hasło=[SEKRET_USUNIETY]");
    expect(redactPii("password: x")).toBe("password=[SEKRET_USUNIETY]");
  });

  it("klucze w stylu sk-… są wycinane, krótkie słowa nie", () => {
    expect(redactPii("klucz sk-abcdefghijkl1234")).toBe("klucz [SEKRET_USUNIETY]");
    expect(redactPii("sk-short i token-ring")).toBe("sk-short i token-ring");
  });

  it("wiele wystąpień w jednym tekście i tekst bez danych bez zmian", () => {
    expect(redactPii("a@b.pl oraz c@d.com")).toBe("[EMAIL_USUNIETY] oraz [EMAIL_USUNIETY]");
    expect(redactPii("Bieg łatwy 6 km, 5:30/km.")).toBe("Bieg łatwy 6 km, 5:30/km.");
    expect(redactPii("")).toBe("");
  });
});
