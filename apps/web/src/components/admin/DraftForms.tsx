"use client";

import { useActionState, useId } from "react";
import { t } from "@wydolni/ui-tokens/i18n";
import { publishAction, rejectAction, saveDraftAction, type ActionState } from "@/app/admin/actions";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";

const initial: ActionState = { status: "idle" };

function Feedback({ state }: { state: ActionState }) {
  if (state.status === "idle") return null;
  return (
    <div role={state.status === "error" ? "alert" : "status"} className={`text-sm ${state.status === "error" ? "text-bad" : "text-ok"}`}>
      {state.message ? <p>{state.message}</p> : null}
      {state.errors ? (
        <ul className="list-disc pl-5">
          {state.errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

const textareaClass =
  "w-full rounded-control border border-line bg-surface p-3 text-md text-ink focus-visible:border-accent focus-visible:outline-offset-0";

/** Edycja całego pliku szkicu (frontmatter + Markdown). */
export function DraftEditor({ slug, text }: { slug: string; text: string }) {
  const [state, action, pending] = useActionState(saveDraftAction, initial);
  const id = useId();
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="slug" value={slug} />
      <label htmlFor={id} className="sr-only">
        {t("blog.admin.edit")}
      </label>
      <p id={`${id}-hint`} className="text-sm text-muted">
        {t("blog.admin.editHint")}
      </p>
      <textarea
        id={id}
        name="text"
        defaultValue={text}
        rows={28}
        spellCheck
        lang="pl"
        aria-describedby={`${id}-hint`}
        className={`${textareaClass} font-mono text-sm leading-relaxed`}
      />
      <Feedback state={state} />
      <Button type="submit" variant="secondary" disabled={pending} className="self-start">
        {pending ? t("blog.admin.saving") : t("blog.admin.save")}
      </Button>
    </form>
  );
}

/** Publikacja: redaktor + potwierdzenie merytorycznej kontroli. Zablokowana, gdy kontrola ma błędy. */
export function PublishForm({ slug, blocked }: { slug: string; blocked: boolean }) {
  const [state, action, pending] = useActionState(publishAction, initial);
  const confirmId = useId();
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="slug" value={slug} />
      <Field label={t("blog.admin.publish.reviewer")} hint={t("blog.admin.publish.reviewerHint")} name="reviewer" autoComplete="name" required minLength={3} />
      <div className="flex items-start gap-2">
        <input id={confirmId} type="checkbox" name="confirm" required className="mt-1 size-5 shrink-0 accent-[var(--accent)]" />
        <label htmlFor={confirmId} className="text-sm text-ink">
          {t("blog.admin.publish.confirm")}
        </label>
      </div>
      {blocked ? <p className="text-sm text-bad">{t("blog.admin.publish.blocked")}</p> : null}
      <Feedback state={state} />
      <Button type="submit" disabled={pending || blocked} className="self-start">
        {pending ? t("blog.admin.publish.submitting") : t("blog.admin.publish.submit")}
      </Button>
    </form>
  );
}

/** Odrzucenie z uwagą — zapis w frontmatter, szkic zostaje w kolejce. */
export function RejectForm({ slug }: { slug: string }) {
  const [state, action, pending] = useActionState(rejectAction, initial);
  const id = useId();
  return (
    <form action={action} className="flex flex-col gap-3">
      <input type="hidden" name="slug" value={slug} />
      <div className="flex flex-col gap-1">
        <label htmlFor={id} className="text-sm font-medium text-ink">
          {t("blog.admin.reject.note")}
        </label>
        <textarea id={id} name="note" rows={3} required minLength={5} aria-describedby={`${id}-hint`} className={textareaClass} />
        <p id={`${id}-hint`} className="text-sm text-muted">
          {t("blog.admin.reject.noteHint")}
        </p>
      </div>
      <Feedback state={state} />
      <Button type="submit" variant="secondary" disabled={pending} className="self-start">
        {pending ? t("blog.admin.reject.submitting") : t("blog.admin.reject.submit")}
      </Button>
    </form>
  );
}
