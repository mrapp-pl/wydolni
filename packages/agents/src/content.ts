// Wpis bloga jako plik Markdown z frontmatter (faza 1: pliki w repo; później tabela `posts`).
// Jedno źródło schematu dla skryptów agentów, panelu admina i strony bloga.

import { parse as parseYaml, stringify as stringifyYaml } from "yaml";
import { z } from "zod";
import { isIsoDate } from "./date";

const isoDate = z.string().refine(isIsoDate, { message: "data w formacie RRRR-MM-DD" });

export const postSourceSchema = z.object({
  /** Nazwa źródła widoczna w stopce, np. „World Athletics”, „Bieganie.pl”. */
  name: z.string().trim().min(2, "nazwa źródła jest wymagana"),
  url: z.url({ protocol: /^https?$/, message: "adres źródła musi być pełnym adresem http(s)" }),
  /** Data dostępu (pobrania) — ślad redakcyjny z § 8.3 pkt 11. */
  accessed: isoDate,
});

export const postStatusSchema = z.enum(["draft", "rejected", "published"]);

export const postFrontmatterSchema = z.object({
  title: z.string().trim().min(5, "tytuł ma co najmniej 5 znaków").max(120, "tytuł ma najwyżej 120 znaków"),
  slug: z
    .string()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "slug: małe litery bez polskich znaków, cyfry i myślniki"),
  date: isoDate,
  author: z.string().trim().min(2, "autor jest wymagany"),
  summary: z.string().trim().min(40, "streszczenie ma co najmniej 40 znaków").max(300, "streszczenie ma najwyżej 300 znaków"),
  sources: z.array(postSourceSchema).min(1, "wpis musi mieć co najmniej jedno źródło"),
  ai_assisted: z.boolean(),
  reviewed_by: z.string().trim().min(2).nullable().default(null),
  reviewed_at: isoDate.nullable().default(null),
  status: postStatusSchema,
  rejection_note: z.string().trim().min(1).optional(),
  rejected_at: isoDate.optional(),
  tags: z.array(z.string().trim().min(1)).optional(),
  /** Slugi kalkulatorów polecanych pod wpisem (2–3 linki); nieznane slugi web pomija. Pole opcjonalne. */
  calculators: z
    .array(z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "calculators: slug kalkulatora (małe litery, cyfry, myślniki)"))
    .max(3, "calculators: najwyżej 3 kalkulatory")
    .optional(),
});

export type PostSource = z.infer<typeof postSourceSchema>;
export type PostStatus = z.infer<typeof postStatusSchema>;
export type PostFrontmatter = z.infer<typeof postFrontmatterSchema>;
export type Post = { frontmatter: PostFrontmatter; body: string };

export type RawPost = { data: unknown; body: string };

const FRONTMATTER = /^﻿?---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/;

/** Rozdziela plik na surowy frontmatter (YAML) i treść. Bez walidacji schematu. */
export function splitFrontmatter(text: string): RawPost {
  const match = FRONTMATTER.exec(text);
  if (!match) return { data: null, body: text };
  return { data: parseYaml(match[1] ?? "") as unknown, body: (match[2] ?? "").replace(/^\r?\n/, "") };
}

export type ParseResult = { ok: true; post: Post } | { ok: false; errors: string[]; body: string };

/** Parsuje i waliduje wpis. Błędy po polsku z nazwą pola. */
export function parsePost(text: string): ParseResult {
  let raw: RawPost;
  try {
    raw = splitFrontmatter(text);
  } catch (error) {
    return { ok: false, errors: [`frontmatter: niepoprawny YAML (${(error as Error).message})`], body: text };
  }
  if (raw.data === null || typeof raw.data !== "object") {
    return { ok: false, errors: ["brak frontmatter (blok --- na początku pliku)"], body: raw.body };
  }
  const result = postFrontmatterSchema.safeParse(raw.data);
  if (!result.success) {
    return {
      ok: false,
      errors: result.error.issues.map((issue) => `${issue.path.join(".") || "frontmatter"}: ${issue.message}`),
      body: raw.body,
    };
  }
  return { ok: true, post: { frontmatter: result.data, body: raw.body } };
}

const KEY_ORDER: (keyof PostFrontmatter)[] = [
  "title",
  "slug",
  "date",
  "author",
  "summary",
  "tags",
  "calculators",
  "sources",
  "ai_assisted",
  "reviewed_by",
  "reviewed_at",
  "status",
  "rejection_note",
  "rejected_at",
];

/** Zapisuje wpis z powrotem do Markdown (stała kolejność pól, pola opcjonalne pomijane, gdy puste). */
export function serializePost({ frontmatter, body }: Post): string {
  const ordered: Record<string, unknown> = {};
  for (const key of KEY_ORDER) {
    const value = frontmatter[key];
    if (value === undefined) continue;
    ordered[key] = value;
  }
  const yaml = stringifyYaml(ordered, { lineWidth: 0 }).trimEnd();
  return `---\n${yaml}\n---\n\n${body.replace(/^\s+/, "").replace(/\s*$/, "\n")}`;
}
