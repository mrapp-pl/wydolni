import { describe, expect, it } from "vitest";
import { isPathAllowed, parseRobots, robotsVerdict } from "./robots";

describe("parseRobots", () => {
  it("łączy kolejne linie User-agent w jedną grupę", () => {
    const groups = parseRobots("User-agent: A\nUser-agent: B\nDisallow: /x\n");
    expect(groups).toEqual([{ agents: ["a", "b"], rules: [{ allow: false, path: "/x" }] }]);
  });

  it("ignoruje komentarze, wielkość liter kluczy i końce linii CRLF", () => {
    const groups = parseRobots("# nagłówek\r\nUSER-AGENT: *\r\nDISALLOW: /tmp # komentarz\r\n");
    expect(groups).toEqual([{ agents: ["*"], rules: [{ allow: false, path: "/tmp" }] }]);
  });

  it("pusty Disallow nie tworzy reguły, a reguła bez grupy jest pomijana", () => {
    expect(parseRobots("Disallow: /sirota\nUser-agent: *\nDisallow:\n")).toEqual([{ agents: ["*"], rules: [] }]);
  });

  it("kolejny User-agent po regułach otwiera nową grupę", () => {
    const groups = parseRobots("User-agent: A\nDisallow: /a\nUser-agent: B\nDisallow: /b\n");
    expect(groups).toHaveLength(2);
  });
});

describe("isPathAllowed", () => {
  it("bez pasujących reguł wszystko wolno", () => {
    expect(isPathAllowed([], "/cokolwiek")).toBe(true);
    expect(isPathAllowed([{ allow: false, path: "/a" }], "/b")).toBe(true);
  });

  it("najdłuższe dopasowanie wygrywa, przy remisie Allow", () => {
    const rules = [
      { allow: false, path: "/dir/" },
      { allow: true, path: "/dir/pub" },
    ];
    expect(isPathAllowed(rules, "/dir/pub/x")).toBe(true);
    expect(isPathAllowed(rules, "/dir/inne")).toBe(false);
    const tie = [
      { allow: false, path: "/same" },
      { allow: true, path: "/same" },
    ];
    expect(isPathAllowed(tie, "/same")).toBe(true);
  });

  it("obsługuje gwiazdkę i kotwicę $ oraz znaki specjalne regex", () => {
    const rules = [{ allow: false, path: "/*.pdf$" }];
    expect(isPathAllowed(rules, "/pliki/a.pdf")).toBe(false);
    expect(isPathAllowed(rules, "/pliki/a.pdf?x=1")).toBe(true);
    expect(isPathAllowed([{ allow: false, path: "/a.b" }], "/aXb")).toBe(true);
  });
});

describe("robotsVerdict", () => {
  it("grupa z naszym tokenem ma pierwszeństwo przed *", () => {
    const text = "User-agent: WydolniBot\nAllow: /\nUser-agent: *\nDisallow: /\n";
    expect(robotsVerdict(text, "/x", "WydolniBot", []).allowed).toBe(true);
    expect(robotsVerdict(text, "/x", "InnyBot", []).allowed).toBe(false);
  });

  it("blokada bota AI tylko dla innej ścieżki nie zastrzega TDM", () => {
    const text = "User-agent: GPTBot\nDisallow: /prywatne\n";
    expect(robotsVerdict(text, "/publiczne", "WydolniBot", ["GPTBot"]).allowed).toBe(true);
    const blocked = robotsVerdict(text, "/prywatne/a", "WydolniBot", ["GPTBot"]);
    expect(blocked.allowed).toBe(false);
    expect(blocked.reason).toContain("GPTBot");
  });

  it("pusty robots.txt pozwala", () => {
    expect(robotsVerdict("", "/", "WydolniBot", ["GPTBot"])).toEqual({ allowed: true });
  });
});
