import Link from "next/link";
import { t } from "@wydolni/ui-tokens/i18n";

/** Link „Jak to liczymy” pod kalkulatorem w panelu; cel dotyku min. 40 px (44 px na ekranie dotykowym). */
export function MethodLink({ slug }: { slug: string }) {
  return (
    <p className="text-xs text-muted">
      <Link
        href={`/kalkulatory/${slug}`}
        className="inline-flex min-h-10 items-center font-medium text-ink underline-offset-2 hover:underline pointer-coarse:min-h-11"
      >
        {t("calc.common.method")}
      </Link>
    </p>
  );
}
