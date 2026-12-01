// Pliki treści w repo (faza 1, bez bazy): content/blog (opublikowane), content/drafts (szkice),
// content/inbox (fakty od zwiadowcy), content/.cache/fingerprints (odciski źródeł, poza gitem).
// Tylko serwer/CLI (node:fs). Później zastąpi to tabela `posts` w Supabase.

import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { parsePost, serializePost, type ParseResult, type Post, type PostFrontmatter } from "./content";
import type { Fingerprint } from "./fingerprint";
import { fnv1a } from "./fingerprint";
import { normalizeUrl } from "./markdown";

export type ContentPaths = { root: string; blog: string; drafts: string; inbox: string; fingerprints: string };

/** Katalog `content/` w korzeniu monorepo (szukany w górę od cwd) albo z `WYDOLNI_CONTENT_DIR`. */
export function contentPaths(override?: string): ContentPaths {
  const root = override ?? process.env.WYDOLNI_CONTENT_DIR ?? join(findRepoRoot(process.cwd()), "content");
  return {
    root,
    blog: join(root, "blog"),
    drafts: join(root, "drafts"),
    inbox: join(root, "inbox"),
    fingerprints: join(root, ".cache", "fingerprints"),
  };
}

function findRepoRoot(start: string): string {
  let dir = resolve(start);
  for (;;) {
    if (existsSync(join(dir, "pnpm-workspace.yaml"))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return resolve(start);
    dir = parent;
  }
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Bezpieczna ścieżka pliku wpisu (slug bez `..` i ukośników). */
export function postFile(dir: string, slug: string): string {
  if (!SLUG.test(slug)) throw new Error(`niepoprawny slug: ${slug}`);
  return join(dir, `${slug}.md`);
}

export type StoredPost = { file: string; slug: string; text: string; parsed: ParseResult };

function readDir(dir: string): StoredPost[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((name) => name.endsWith(".md") && SLUG.test(name.slice(0, -3)))
    .map((name) => {
      const file = join(dir, name);
      const text = readFileSync(file, "utf8");
      return { file, slug: name.slice(0, -3), text, parsed: parsePost(text) };
    });
}

const byDateDesc = (a: Post, b: Post) =>
  b.frontmatter.date.localeCompare(a.frontmatter.date) || a.frontmatter.slug.localeCompare(b.frontmatter.slug);

/** Opublikowane wpisy (tylko poprawne, status published, slug = nazwa pliku), najnowsze pierwsze. */
export function listPublished(paths = contentPaths()): Post[] {
  return readDir(paths.blog)
    .flatMap((s) => (s.parsed.ok && s.parsed.post.frontmatter.status === "published" && s.parsed.post.frontmatter.slug === s.slug ? [s.parsed.post] : []))
    .sort(byDateDesc);
}

export function readPublished(slug: string, paths = contentPaths()): Post | null {
  return listPublished(paths).find((p) => p.frontmatter.slug === slug) ?? null;
}

/** Szkice w kolejce (także niepoprawne — panel pokaże błędy). */
export function listDrafts(paths = contentPaths()): StoredPost[] {
  return readDir(paths.drafts).sort((a, b) => a.slug.localeCompare(b.slug));
}

export function readDraft(slug: string, paths = contentPaths()): StoredPost | null {
  const file = postFile(paths.drafts, slug);
  if (!existsSync(file)) return null;
  const text = readFileSync(file, "utf8");
  return { file, slug, text, parsed: parsePost(text) };
}

function write(file: string, text: string) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text.replace(/\r\n/g, "\n"), "utf8");
}

/** Zapis szkicu (edycja w panelu). Slug we frontmatter musi zgadzać się z nazwą pliku. */
export function saveDraftText(slug: string, text: string, paths = contentPaths()): ParseResult {
  const parsed = parsePost(text);
  if (parsed.ok && parsed.post.frontmatter.slug !== slug) {
    return { ok: false, errors: [`slug: we frontmatter „${parsed.post.frontmatter.slug}”, a plik to „${slug}.md”`], body: parsed.post.body };
  }
  if (parsed.ok && parsed.post.frontmatter.status === "published") {
    return { ok: false, errors: ["status: szkic nie może mieć statusu published — użyj „Publikuj”"], body: parsed.post.body };
  }
  if (parsed.ok) write(postFile(paths.drafts, slug), text);
  return parsed;
}

/** Publikacja: plik przechodzi do content/blog, status published, redaktor i data zatwierdzenia. */
export function publishDraft(slug: string, reviewer: string, today: string, paths = contentPaths()): Post {
  const draft = readDraft(slug, paths);
  if (!draft) throw new Error("Nie ma takiego szkicu.");
  if (!draft.parsed.ok) throw new Error(`Szkic ma błędy frontmatter: ${draft.parsed.errors.join("; ")}`);
  const target = postFile(paths.blog, slug);
  if (existsSync(target)) throw new Error("Wpis o tym adresie jest już opublikowany.");
  const frontmatter: PostFrontmatter = {
    ...draft.parsed.post.frontmatter,
    date: today,
    status: "published",
    reviewed_by: reviewer,
    reviewed_at: today,
    rejection_note: undefined,
    rejected_at: undefined,
  };
  const post: Post = { frontmatter, body: draft.parsed.post.body };
  write(draft.file, serializePost(post));
  mkdirSync(paths.blog, { recursive: true });
  renameSync(draft.file, target);
  return post;
}

/** Odrzucenie z uwagą: szkic zostaje w kolejce ze statusem rejected (agent poprawia w kolejnym przebiegu). */
export function rejectDraft(slug: string, note: string, today: string, paths = contentPaths()): Post {
  const draft = readDraft(slug, paths);
  if (!draft) throw new Error("Nie ma takiego szkicu.");
  if (!draft.parsed.ok) throw new Error(`Szkic ma błędy frontmatter: ${draft.parsed.errors.join("; ")}`);
  const post: Post = {
    frontmatter: { ...draft.parsed.post.frontmatter, status: "rejected", rejection_note: note, rejected_at: today },
    body: draft.parsed.post.body,
  };
  write(draft.file, serializePost(post));
  return post;
}

const fingerprintFile = (paths: ContentPaths, url: string) =>
  join(paths.fingerprints, `${fnv1a(normalizeUrl(url)).toString(16).padStart(8, "0")}.json`);

export function saveFingerprint(fp: Fingerprint, paths = contentPaths()) {
  write(fingerprintFile(paths, fp.url), `${JSON.stringify(fp)}\n`);
}

export function loadFingerprint(url: string, paths = contentPaths()): Fingerprint | null {
  const file = fingerprintFile(paths, url);
  if (!existsSync(file)) return null;
  try {
    return JSON.parse(readFileSync(file, "utf8")) as Fingerprint;
  } catch {
    return null;
  }
}

export function writeJson(file: string, data: unknown) {
  write(file, `${JSON.stringify(data, null, 2)}\n`);
}

export function readJson<T>(file: string): T | null {
  if (!existsSync(file)) return null;
  return JSON.parse(readFileSync(file, "utf8")) as T;
}

/** Tytuły źródeł zapisane przez zwiadowcę (do bramki „śródtytuły są nasze”). */
export function inboxTitles(paths = contentPaths()): string[] {
  // turbopackIgnore: skrzynka zwiadowcy jest czytana tylko lokalnie (panel), nie trafia do śladu wdrożenia.
  if (!existsSync(/*turbopackIgnore: true*/ paths.inbox)) return [];
  return readdirSync(/*turbopackIgnore: true*/ paths.inbox)
    .filter((n) => n.endsWith(".json"))
    .flatMap((n) => readJson<{ items?: { title?: string }[] }>(join(paths.inbox, n))?.items ?? [])
    .flatMap((i) => (i.title ? [i.title] : []));
}
