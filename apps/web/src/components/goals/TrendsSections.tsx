"use client";

// Sections of `/app/trendy` in the order of ux-kierunek §5.5 (week first, charts last, #2168); one list in core,
// shared with the phone (#2169).
import { TRENDS_SECTIONS, type TrendsSection } from "@wydolni/core/trends-sections";
import { t } from "@wydolni/ui-tokens/i18n";
import { PILL_LINK } from "@/components/ui/pill-link";

export { TRENDS_SECTIONS, type TrendsSection };

export const trendsSectionId = (section: TrendsSection) => `trendy-${section}`;

/**
 * One row of in-page links to the sections shown on the screen. A tap scrolls to the section and moves focus to its
 * heading (`SectionTitle focusable`), so keyboard and screen-reader users continue reading from there.
 */
export function TrendsSectionChips({ sections }: { sections: readonly TrendsSection[] }) {
  if (sections.length < 2) return null;
  return (
    <nav aria-label={t("goals.trends.sections.nav")}>
      <ul className="flex flex-wrap gap-2">
        {sections.map((section) => (
          <li key={section}>
            <a
              href={`#${trendsSectionId(section)}`}
              className={PILL_LINK}
              onClick={() => {
                // Default anchor scroll first, then focus the heading without a second jump.
                window.requestAnimationFrame(() => document.getElementById(trendsSectionId(section))?.focus({ preventScroll: true }));
              }}
            >
              {t(`goals.trends.sections.${section}`)}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
