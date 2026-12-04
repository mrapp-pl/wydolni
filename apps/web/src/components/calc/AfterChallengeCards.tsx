import Link from "next/link";
import type { AfterChallengeOption } from "@wydolni/core/after-challenge";
import { t } from "@wydolni/ui-tokens/i18n";
import { CARD_SURFACE } from "@/components/ui/Card";

/** „Co dalej po 4 tygodniach?”: 1–3 karty z krokami z `afterChallengeOptions`; pusta lista = nic się nie renderuje. */
export function AfterChallengeCards({ options }: { options: readonly AfterChallengeOption[] }) {
  if (options.length === 0) return null;
  return (
    <section aria-labelledby="after-challenge-title" className="flex flex-col gap-3 print:hidden">
      <h2 id="after-challenge-title" className="text-lg font-semibold text-ink">{t("calc.couchChallenge.afterTitle")}</h2>
      <ul className="grid list-none gap-3 p-0 sm:grid-cols-3">
        {options.map((o) => (
          <li key={o.id} className={`${CARD_SURFACE} flex flex-col gap-2 p-4`}>
            <h3 className="text-md font-semibold text-ink">{o.title}</h3>
            <p className="text-sm text-muted">{o.text}</p>
            <Link href={o.href} className="mt-auto inline-flex min-h-11 items-center text-md font-medium underline">{t("calc.couchChallenge.afterOpen")}<span className="sr-only">: {o.title}</span></Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
