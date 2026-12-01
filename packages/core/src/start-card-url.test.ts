import { describe, expect, it } from "vitest";
import { DEFAULT_START_CARD_STATE, parseStartCardState, serializeStartCardState, startBagHref } from "./start-card-url";

const parse = (q: string) => parseStartCardState(new URLSearchParams(q));

describe("start-card-url", () => {
  it("pusty adres daje stan domyślny", () => {
    expect(parse("")).toEqual(DEFAULT_START_CARD_STATE);
  });

  it("round-trip", () => {
    const state = { distance: "marathon", targetS: 12600, startTime: "09:30", fuel: true } as const;
    expect(parse(serializeStartCardState(state))).toEqual(state);
  });

  it("obce i błędne wartości zastępuje domyślnymi", () => {
    expect(parse("d=ultra&t=abc&s=25:99&f=yes")).toEqual(DEFAULT_START_CARD_STATE);
    expect(parse("t=5").targetS).toBeNull();
    expect(parse("t=99999999").targetS).toBeNull();
    expect(parse("s=9:00").startTime).toBeNull();
  });

  it("nie zapisuje pustych pól", () => {
    expect(serializeStartCardState(DEFAULT_START_CARD_STATE)).toBe("?d=hm");
  });
});

describe("startBagHref", () => {
  it("wybiera najdłuższy znany dystans", () => {
    expect(startBagHref([21.0975, 10])).toBe("/narzedzia/torba-startowa?d=hm");
    expect(startBagHref([42.195, 10, 5])).toBe("/narzedzia/torba-startowa?d=marathon");
    expect(startBagHref([5])).toBe("/narzedzia/torba-startowa?d=5k");
  });

  it("dystanse spoza listy lub brak → null", () => {
    expect(startBagHref([7.5, 15])).toBeNull();
    expect(startBagHref([])).toBeNull();
  });
});
