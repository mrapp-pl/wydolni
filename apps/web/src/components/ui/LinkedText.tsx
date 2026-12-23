import { linkifyComment } from "@wydolni/core/activity-comments";
import { t } from "@wydolni/ui-tokens/i18n";

/** Text typed by a person, with https links opened in a new tab (never followed by search engines, no referrer). Inline. */
export function LinkedText({ text }: { text: string }) {
  return linkifyComment(text).map((part, i) =>
    part.kind === "link" ? (
      <a key={i} href={part.href} target="_blank" rel="noopener noreferrer nofollow" className="break-words font-medium text-accent underline underline-offset-2 hover:text-ink">
        {part.text}
        <span className="sr-only"> {t("common.newTab")}</span>
      </a>
    ) : (
      <span key={i}>{part.text}</span>
    ),
  );
}
