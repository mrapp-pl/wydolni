"use client";

import { useRef, useState } from "react";
import { todayLocal } from "@wydolni/core/calendar";
import type { AddZonesResult, CoachZonesRepo } from "@wydolni/data/coach-zones";
import { readPaceZones, type ZonesRow } from "@wydolni/data/profile";
import { t } from "@wydolni/ui-tokens/i18n";
import { labFormFromZones, labFormToZonesInput } from "@/components/plan/lab-form";
import { LabFields, LabPreview } from "@/components/plan/LabFields";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { focusInvalidSoon } from "@/components/ui/FormErrors";
import { Notice } from "@/components/ui/Notice";
import { SectionTitle } from "@/components/ui/SectionTitle";

type Failure = Extract<AddZonesResult, { ok: false }>["reason"] | "check" | "same";
const FAILURE_KEY = {
  check: "coachZones.form.check",
  same: "coachZones.form.same",
  empty: "coachZones.form.empty",
  date: "coachZones.form.date",
  changed: "coachZones.form.changed",
  no_access: "coachZones.form.noAccess",
  failed: "coachZones.form.failed",
} as const satisfies Record<Failure, string>;

/**
 * The coach adds a new version of the athlete's results and zones (`zones_write`), with the same fields as the runner's
 * profile. Starts from the version in force; `onChanged` reloads it when the athlete saved another one meanwhile.
 */
export function CoachZonesForm({ repo, current, onSaved, onChanged }: { repo: CoachZonesRepo; current: ZonesRow | null; onSaved: () => void; onChanged: () => void }) {
  const [initial] = useState(() => labFormFromZones(current, todayLocal()));
  const [form, setForm] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const card = useRef<HTMLDivElement>(null);

  async function save() {
    setSubmitted(true);
    const input = labFormToZonesInput(form, current);
    if (!input) {
      focusInvalidSoon(card.current);
      return setFailure("check");
    }
    // Nothing touched: another version with the same results would only lengthen the history (it cannot be deleted here).
    if (current && JSON.stringify(form) === JSON.stringify(initial)) return setFailure("same");
    setFailure(null);
    setBusy(true);
    const result = await repo.add(input, current?.id ?? null, todayLocal());
    setBusy(false);
    if (result.ok) return onSaved();
    setFailure(result.reason);
    if (result.reason === "changed") onChanged();
  }

  return (
    <Card ref={card} className="flex flex-col gap-4">
      <SectionTitle>{t("coachZones.form.title")}</SectionTitle>
      <p className="max-w-prose text-md text-muted">{t("coachZones.form.lead")}</p>
      <LabFields
        form={form}
        onChange={(next) => {
          setForm(next);
          setFailure(null);
        }}
        current={current}
        submitted={submitted}
        hints={{ hrmax: t("coachZones.form.hrmaxHint"), lthr: t("coachZones.form.lthrHint") }}
      />
      <LabPreview form={form} pace={readPaceZones(current?.pace_zones)} noPaces={t("coachZones.noPaces")} />
      {failure ? <Notice tone="bad">{t(FAILURE_KEY[failure])}</Notice> : null}
      <div>
        <Button loading={busy} onClick={() => void save()}>
          {t("coachZones.form.save")}
        </Button>
      </div>
    </Card>
  );
}
