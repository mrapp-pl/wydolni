"use server";

// Akcje redakcji na plikach w repo (faza 1). Każda akcja sprawdza najpierw, czy panel jest włączony (fail-closed).

import { refresh, revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { warsawDate } from "@wydolni/agents/date";
import { publishDraft, readDraft, rejectDraft, saveDraftText } from "@wydolni/agents/repo";
import { t } from "@wydolni/ui-tokens/i18n";
import { isAdminEnabled, runCheck } from "@/lib/admin";

export type ActionState = { status: "idle" | "ok" | "error"; message?: string; errors?: string[] };

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function guard(formData: FormData): { slug: string } | ActionState {
  if (!isAdminEnabled()) return { status: "error", message: t("blog.admin.errorsText.disabled") };
  const slug = String(formData.get("slug") ?? "");
  if (!SLUG.test(slug)) return { status: "error", message: t("blog.admin.errorsText.notFound") };
  return { slug };
}

export async function saveDraftAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const g = guard(formData);
  if ("status" in g) return g;
  if (!readDraft(g.slug)) return { status: "error", message: t("blog.admin.errorsText.notFound") };
  const result = saveDraftText(g.slug, String(formData.get("text") ?? ""));
  if (!result.ok) return { status: "error", errors: result.errors };
  refresh();
  return { status: "ok", message: t("blog.admin.saved") };
}

export async function publishAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const g = guard(formData);
  if ("status" in g) return g;
  const reviewer = String(formData.get("reviewer") ?? "").trim();
  if (reviewer.length < 3) return { status: "error", message: t("blog.admin.errorsText.reviewer") };
  if (formData.get("confirm") !== "on") return { status: "error", message: t("blog.admin.errorsText.confirm") };
  const draft = readDraft(g.slug);
  if (!draft) return { status: "error", message: t("blog.admin.errorsText.notFound") };
  // Kontrola ponownie na serwerze, na aktualnym pliku — przycisk w UI to nie zabezpieczenie.
  const report = runCheck(draft.text);
  if (!report.ok) return { status: "error", message: t("blog.admin.publish.blocked") };
  try {
    publishDraft(g.slug, reviewer, warsawDate());
  } catch (error) {
    return { status: "error", message: (error as Error).message };
  }
  revalidatePath("/blog");
  revalidatePath(`/blog/${g.slug}`);
  // Pierwszy wpis dodaje /blog do mapy strony (pusty blog jest poza nią) — odśwież ją od razu.
  revalidatePath("/sitemap.xml");
  // Szkic zniknął z kolejki — wracamy do listy z potwierdzeniem (redirect poza try/catch).
  redirect(`/admin?opublikowano=${g.slug}`);
}

export async function rejectAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const g = guard(formData);
  if ("status" in g) return g;
  const note = String(formData.get("note") ?? "").trim();
  if (note.length < 5) return { status: "error", message: t("blog.admin.errorsText.note") };
  try {
    rejectDraft(g.slug, note, warsawDate());
    refresh();
    return { status: "ok", message: t("blog.admin.reject.done") };
  } catch (error) {
    return { status: "error", message: (error as Error).message };
  }
}
