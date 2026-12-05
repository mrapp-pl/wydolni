import { toolOgImage } from "@/components/calc/guide-og";
import { t } from "@wydolni/ui-tokens/i18n";
import { generateMetadata } from "./page";

// Link preview with the page title (no personal data). Text is ASCII-folded in the helper.
export const alt = t("og.alt");
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return toolOgImage(String(generateMetadata().title));
}
