import { guideOgImage } from "@/components/calc/guide-og";
import { t } from "@wydolni/ui-tokens/i18n";
import { metadata } from "./page";

// Link preview with the guide title (no personal data). Text is ASCII-folded in the helper.
export const alt = t("og.alt");
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function GuideOpengraphImage() {
  return guideOgImage(String(metadata.title));
}
