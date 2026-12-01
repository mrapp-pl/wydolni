import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { parsePost } from "./content";
import { GOOD_DRAFT } from "./fixtures";
import {
  contentPaths,
  listDrafts,
  listPublished,
  loadFingerprint,
  postFile,
  publishDraft,
  readJson,
  rejectDraft,
  saveDraftText,
  saveFingerprint,
  type ContentPaths,
} from "./repo";
import { runScout, type Inbox } from "./scout";
import type { SourcesFile } from "./sources";

let dir: string;
let paths: ContentPaths;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "wydolni-content-"));
  paths = contentPaths(dir);
  mkdirSync(paths.drafts, { recursive: true });
  writeFileSync(join(paths.drafts, "przeglad-tygodnia-test.md"), GOOD_DRAFT);
});
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe("repo: kolejka szkiców", () => {
  it("publikacja przenosi plik i ustawia redaktora oraz daty", () => {
    expect(listDrafts(paths)).toHaveLength(1);
    publishDraft("przeglad-tygodnia-test", "Redaktor Testowy", "2026-11-03", paths);
    expect(listDrafts(paths)).toHaveLength(0);
    const [post] = listPublished(paths);
    expect(post?.frontmatter).toMatchObject({
      status: "published",
      reviewed_by: "Redaktor Testowy",
      reviewed_at: "2026-11-03",
      date: "2026-11-03",
    });
    expect(() => publishDraft("przeglad-tygodnia-test", "X", "2026-11-03", paths)).toThrow();
  });
  it("odrzucenie zapisuje uwagę w frontmatter i zostawia szkic w kolejce", () => {
    rejectDraft("przeglad-tygodnia-test", "Dodaj źródło pierwotne.", "2026-11-03", paths);
    const text = readFileSync(join(paths.drafts, "przeglad-tygodnia-test.md"), "utf8");
    const parsed = parsePost(text);
    expect(parsed.ok && parsed.post.frontmatter).toMatchObject({
      status: "rejected",
      rejection_note: "Dodaj źródło pierwotne.",
      rejected_at: "2026-11-03",
    });
  });
  it("zapis edycji waliduje slug i status", () => {
    expect(saveDraftText("przeglad-tygodnia-test", GOOD_DRAFT.replace("Krótki wstęp", "Nowy wstęp"), paths).ok).toBe(true);
    expect(saveDraftText("inny-slug", GOOD_DRAFT, paths).ok).toBe(false);
    expect(saveDraftText("przeglad-tygodnia-test", GOOD_DRAFT.replace("status: draft", "status: published"), paths).ok).toBe(false);
    expect(saveDraftText("przeglad-tygodnia-test", "bez frontmatter", paths).ok).toBe(false);
  });
  it("ścieżki odporne na ../", () => {
    expect(() => postFile(paths.drafts, "../etc/passwd")).toThrow();
  });
});

describe("scout (atrapa sieci)", () => {
  const sources: SourcesFile = {
    checked: "2026-11-02",
    userAgent: "WydolniBot/0.1 (test)",
    robotsToken: "WydolniBot",
    sources: [
      { id: "ok", name: "Portal OK", kind: "portal", lang: "pl", homepage: "https://ok.example.org/", fetch: "rss", feed: "https://ok.example.org/feed/", roles: ["zwiadowca"], notes: "" },
      { id: "ai", name: "Blokuje AI", kind: "media", lang: "en", homepage: "https://ai.example.org/", fetch: "rss", feed: "https://ai.example.org/feed/", roles: ["zwiadowca"], notes: "" },
      { id: "none", name: "Wykluczony", kind: "portal", lang: "pl", homepage: "https://none.example.org/", fetch: "none", roles: ["zwiadowca"], notes: "" },
    ],
  };
  const feed = `<rss><channel>
    <item><title>W oknie</title><link>https://ok.example.org/a</link><pubDate>Fri, 30 Oct 2026 10:00:00 GMT</pubDate><description>Pełny opis artykułu, którego nie wolno zapisać na dysk w żadnej postaci.</description></item>
    <item><title>Za stary</title><link>https://ok.example.org/b</link><pubDate>Fri, 16 Oct 2026 10:00:00 GMT</pubDate></item>
  </channel></rss>`;
  const calls: string[] = [];
  const fetchImpl = async (url: string) => {
    calls.push(url);
    if (url === "https://ai.example.org/robots.txt") return new Response("User-agent: ClaudeBot\nDisallow: /\n");
    if (url.endsWith("/robots.txt")) return new Response("User-agent: *\nDisallow: /wp-admin/\n");
    if (url.endsWith("tdmrep.json")) return new Response("nie ma", { status: 404 });
    if (url === "https://ok.example.org/feed/") return new Response(feed, { headers: { "content-type": "application/rss+xml" } });
    return new Response("?", { status: 404 });
  };

  it("zapisuje tylko metadane, respektuje robots i wykluczenia", async () => {
    const { file, inbox } = await runScout({ sources, since: "2026-10-26", until: "2026-11-01", paths, fetchImpl });
    expect(inbox.items.map((i) => i.title)).toEqual(["W oknie"]);
    expect(inbox.items[0]).toMatchObject({ source: "ok", sourceName: "Portal OK", note: null, published: "2026-10-30" });
    expect(inbox.sources.find((s) => s.id === "ai")).toMatchObject({ status: "error" });
    expect(inbox.sources.find((s) => s.id === "none")).toMatchObject({ status: "skipped" });
    expect(calls.some((c) => c.startsWith("https://none.example.org"))).toBe(false);
    expect(calls).not.toContain("https://ai.example.org/feed/");
    const saved = readFileSync(file, "utf8");
    expect(saved).not.toContain("Pełny opis");
    expect(existsSync(file)).toBe(true);
    expect(loadFingerprint("https://ok.example.org/a", paths)?.hashes.length).toBeGreaterThan(0);
  });

  it("ponowny przebieg zachowuje notatki agenta", async () => {
    const first = await runScout({ sources, since: "2026-10-26", until: "2026-11-01", paths, fetchImpl });
    const inbox = readJson<Inbox>(first.file)!;
    inbox.items[0]!.note = "Własna notatka.";
    writeFileSync(first.file, JSON.stringify(inbox));
    const second = await runScout({ sources, since: "2026-10-26", until: "2026-11-01", paths, fetchImpl });
    expect(second.inbox.items[0]?.note).toBe("Własna notatka.");
  });

  it("odciski źródeł zapisują się i wczytują", () => {
    saveFingerprint({ url: "https://x.example.org/a", fetched: "2026-11-02", n: 5, hashes: [1, 2, 3] }, paths);
    expect(loadFingerprint("https://www.x.example.org/a/", paths)?.hashes).toEqual([1, 2, 3]);
  });
});
