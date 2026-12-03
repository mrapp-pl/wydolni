import { t } from "@wydolni/ui-tokens/i18n";
import { feedbackLinks } from "@/lib/feedback-links";

export function FeedbackLinks({ className = "", hideTitle = false }: { className?: string; hideTitle?: boolean }) {
  return (
    <nav aria-label={t("site.feedback.title")} className={className}>
      {hideTitle ? null : <p className="text-sm font-medium text-ink">{t("site.feedback.title")}</p>}
      <ul className="flex flex-wrap gap-x-6 gap-y-0">
        {feedbackLinks.map((link) => (
          <li key={link.template}>
            <a
              href={link.href}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-11 items-center text-sm text-muted underline hover:text-ink"
            >
              {t(link.label)}
              <span className="sr-only"> {t("site.feedback.newTab")}</span>
            </a>
          </li>
        ))}
      </ul>
      <p className="max-w-prose text-sm text-muted">{t("site.feedback.warning")}</p>
    </nav>
  );
}
