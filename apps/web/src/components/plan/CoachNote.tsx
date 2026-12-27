import { t } from "@wydolni/ui-tokens/i18n";
import { LinkedText } from "@/components/ui/LinkedText";

/** Read-only coach note of a plan day, labelled "Od trenera" (athlete's plan and Today cards, the coach's hub). */
export function CoachNote({ text }: { text: string }) {
  return (
    <p className="rounded-control border-l-2 border-accent bg-accent-soft px-3 py-2 text-sm text-ink">
      <span className="font-semibold">{t("coachHub.plan.coachNote")}: </span>
      <span className="whitespace-pre-line break-words">
        <LinkedText text={text} />
      </span>
    </p>
  );
}
