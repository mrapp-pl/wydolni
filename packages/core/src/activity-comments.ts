// Private athlete ↔ coach thread under one activity (`public.comments` with `activity_id`): body rules, safe links,
// author labels and the unread count. Pure functions; the database (RLS) decides who reads and writes.

/** Same limit as the `comments.body` check constraint. */
export const COMMENT_MAX_LENGTH = 4000;

/** Trimmed body ready to save, or null when it is empty or over the limit. */
export function commentBody(text: string): string | null {
  const body = text.trim();
  return body.length === 0 || body.length > COMMENT_MAX_LENGTH ? null : body;
}

export type CommentSegment = { kind: "text"; text: string } | { kind: "link"; text: string; href: string };

// Only https:// links become clickable; anything else (http, javascript:, data:) stays plain text.
const URL_RE = /https:\/\/[^\s<>"'`]+/gi;
// Punctuation that usually ends a sentence rather than the address.
const TRAILING = /[.,;:!?)\]}»”’]+$/;

/** A clickable https address (no credentials, a real host), normalised by the URL parser; null otherwise. */
export function safeHttpsUrl(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username !== "" || url.password !== "" || !url.hostname.includes(".")) return null;
  return url.href;
}

/** Splits a comment into plain text and https links (in order); joined texts give back the original. */
export function linkifyComment(text: string): CommentSegment[] {
  const out: CommentSegment[] = [];
  let last = 0;
  const push = (s: string) => {
    if (!s) return;
    const prev = out[out.length - 1];
    if (prev?.kind === "text") prev.text += s;
    else out.push({ kind: "text", text: s });
  };
  for (const match of text.matchAll(URL_RE)) {
    const start = match.index;
    let raw = match[0];
    const tail = TRAILING.exec(raw)?.[0] ?? "";
    raw = raw.slice(0, raw.length - tail.length);
    push(text.slice(last, start));
    const href = safeHttpsUrl(raw);
    if (href) out.push({ kind: "link", text: raw, href });
    else push(raw);
    push(tail);
    last = start + match[0].length;
  }
  push(text.slice(last));
  return out;
}

export interface ThreadComment {
  id: string;
  authorId: string;
  createdAt: string;
}

/** Oldest first by [created_at, id] — the order the thread is read in (newest last). */
export function sortThread<T extends ThreadComment>(comments: readonly T[]): T[] {
  return [...comments].sort((a, b) => (a.createdAt !== b.createdAt ? (a.createdAt < b.createdAt ? -1 : 1) : a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Who wrote a comment, from the viewer's side: "self" (Ty), the "coach" (Trener) or the "athlete" (their name). */
export type CommentAuthor = "self" | "coach" | "athlete";

export function commentAuthor(authorId: string, viewerId: string, athleteId: string): CommentAuthor {
  if (authorId === viewerId) return "self";
  return authorId === athleteId ? "athlete" : "coach";
}

/** Comments by someone else written after the viewer last opened the thread (no mark yet = all of them). */
export function countUnreadComments(comments: readonly ThreadComment[], viewerId: string, seenAt: string | null | undefined): number {
  return comments.filter((c) => c.authorId !== viewerId && (!seenAt || c.createdAt > seenAt)).length;
}

/** Newest `createdAt` of a thread (what "seen" stores), null for an empty thread. */
export function lastCommentAt(comments: readonly ThreadComment[]): string | null {
  return comments.reduce<string | null>((max, c) => (max === null || c.createdAt > max ? c.createdAt : max), null);
}

/** Parses the stored "seen" map (activity id → ISO time of the newest comment seen); bad input = nothing seen. */
export function parseSeenComments(raw: string | null): Record<string, string> {
  if (!raw) return {};
  try {
    const value: unknown = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return {};
    return Object.fromEntries(Object.entries(value).filter((e): e is [string, string] => typeof e[1] === "string"));
  } catch {
    return {};
  }
}

/** Keeps the stored map small: only the most recently seen threads. */
const SEEN_MAX = 300;

/** The "seen" map after opening a thread whose newest comment is from `newestAt`; the same object when nothing changes. */
export function withSeenThread(seen: Record<string, string>, key: string, newestAt: string | null): Record<string, string> {
  if (!newestAt || (seen[key] ?? "") >= newestAt) return seen;
  return Object.fromEntries(
    Object.entries({ ...seen, [key]: newestAt })
      .sort((a, b) => (a[1] < b[1] ? 1 : -1))
      .slice(0, SEEN_MAX),
  );
}

/** Entries of the same map that are not threads: one's own plan changed by a coach, an athlete's card. */
export const planSeenKey = (userId: string) => `plan:${userId}`;
export const athleteSeenKey = (athleteId: string) => `athlete:${athleteId}`;
