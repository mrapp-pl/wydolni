import type { ReactNode } from "react";
import { PACE_COEFFICIENTS, PACE_ZONES } from "@wydolni/core/paces";
import { formatDistance as trimmed, runKcalTable, RUN_KCAL_TABLE } from "@wydolni/core/calculators";
import { t } from "@wydolni/ui-tokens/i18n";
import { tc } from "@wydolni/ui-tokens/i18n/content";
import { calcExample } from "./examples";
import type { CalcEntry } from "./registry";
import { ResultTable } from "./results";
import { SectionTitle } from "@/components/ui/SectionTitle";

const paragraphs = (text: string) => text.split("\n\n");

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <SectionTitle>{title}</SectionTitle>
      {children}
    </section>
  );
}

function Prose({ text }: { text: string }) {
  return (
    <>
      {paragraphs(text).map((p) => (
        <p key={p} className="max-w-prose text-md text-ink">
          {p}
        </p>
      ))}
    </>
  );
}

/** Pierwszy akapit „Jak to liczymy”: widoczny od razu pod kalkulatorem, bez rozwijania (#240). */
export function CalcMethodLead({ entry }: { entry: CalcEntry }) {
  const [lead] = paragraphs(tc(`calc.calculators.${entry.id}.method`));
  return (
    <section className="flex max-w-prose flex-col gap-2">
      <SectionTitle size="lg">{t("calc.common.method")}</SectionTitle>
      <p className="text-md text-ink">{lead}</p>
    </section>
  );
}

/** Opis metody, przykład, zastrzeżenia i źródła — część strony do czytania (i dla wyszukiwarek). */
export function CalcArticle({ entry }: { entry: CalcEntry }) {
  const base = `calc.calculators.${entry.id}` as const;
  // Pierwszy akapit metody jest wyżej (CalcMethodLead) — tu reszta, żeby nie dublować treści.
  const [, ...rest] = paragraphs(tc(`${base}.method`));
  return (
    <div className="flex flex-col gap-5">
      <Section title={t("calc.common.example")}>
        <p className="max-w-prose text-md text-ink">{calcExample(entry.id)}</p>
      </Section>

      {rest.length > 0 || entry.id === "trainingPaces" ? (
        <Section title={t("calc.common.methodMore")}>
          <Prose text={rest.join("\n\n")} />
          {entry.id === "trainingPaces" ? (
            <div className="flex max-w-prose flex-col gap-2">
              <h3 className="text-md font-semibold text-ink">{t("calc.calculators.trainingPaces.coefficients")}</h3>
              <p className="text-sm text-muted">{t("calc.calculators.trainingPaces.coefficientsLead")}</p>
              <ResultTable
                label={t("calc.calculators.trainingPaces.coefficients")}
                columns={[{ label: t("calc.common.zone") }, { label: t("calc.calculators.trainingPaces.coefficient"), numeric: true }]}
                rows={PACE_ZONES.map((zone) => {
                  const c = PACE_COEFFICIENTS[zone];
                  const value = c.fast === c.slow ? trimmed(c.fast, 3) : `${trimmed(c.fast, 3)}–${trimmed(c.slow, 3)}`;
                  return [
                    <span key="z">
                      <span className="font-numeric font-semibold">{zone}</span>
                      <span className="ml-2 text-muted">{t(`calc.zones.${zone}.name`)}</span>
                    </span>,
                    value,
                  ];
                })}
              />
            </div>
          ) : null}
        </Section>
      ) : null}

      {entry.id === "runKcal" ? (
        <Section title={t("calc.calculators.runKcal.tableTitle")}>
          <p className="max-w-prose text-sm text-muted">{t("calc.calculators.runKcal.tableLead")}</p>
          <ResultTable
            caption={t("calc.calculators.runKcal.tableCaption")}
            columns={[
              { label: t("calc.calculators.runKcal.tableWeight") },
              ...RUN_KCAL_TABLE.distancesKm.map((km) => ({ label: t("calc.calculators.runKcal.tableDistance", { km: trimmed(km, 1) }), numeric: true })),
            ]}
            rows={runKcalTable().map((row) => [`${row.weightKg} kg`, ...row.kcal.map(String)])}
          />
        </Section>
      ) : null}

      <Section title={t("calc.common.caveats")}>
        <Prose text={tc(`${base}.caveats`)} />
      </Section>

      {entry.sources.length > 0 ? (
        <Section title={t("calc.common.sources")}>
          <ul className="flex max-w-prose list-disc flex-col gap-2 pl-5 text-md text-ink">
            {entry.sources.map((source) => (
              <li key={source}>{tc(`calc.sources.${source}`)}</li>
            ))}
          </ul>
        </Section>
      ) : null}

      <div className="flex max-w-prose flex-col gap-1 border-t border-line pt-4 text-sm text-muted">
        <p>{t("calc.common.checked")}</p>
        <p>{t("calc.common.disclaimer")}</p>
      </div>
    </div>
  );
}
