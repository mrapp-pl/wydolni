"use client";

import { useState } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { carbsTarget, type FuelKind, type FuelPlan, type FuelProduct } from "@wydolni/core/fueling";
import { formatKm } from "@wydolni/core/plan-week";
import { formatDuration } from "@wydolni/core/time";
import { createFuelRepo, FUEL_KINDS, isValidFuelInput, type FuelProductInput, type FuelProductRow } from "@wydolni/data/fuel";
import { createRacesRepo, type RaceFuelSettings } from "@wydolni/data/races";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { InlineError } from "@/components/ui/FormErrors";
import { Card } from "@/components/ui/Card";
import { SaveError } from "@/components/ui/SaveError";
import { attemptSave } from "@/components/ui/useSave";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { Field } from "@/components/ui/Field";
import { getStore } from "@/lib/data";
import { parseDecimal, parseIntOrNull } from "@/components/plan/format";
import { Checkbox, SectionTitle, Select, Stat } from "@/components/plan/ui";
import { parseKmList, productName } from "./labels";
import { Notice } from "@/components/ui/Notice";

/** Planer fuelingu: ustawienia zapisują się od razu (tryb lokalny), plan liczy core (`raceStrategy` → `fuelPlan`). */
export function FuelCard({
  raceId,
  targetS,
  settings,
  plan,
  products,
  ownProducts,
  aidStationsKm,
  latestWeightKg,
  onChanged,
}: {
  raceId: string;
  targetS: number | null;
  settings: RaceFuelSettings | undefined;
  plan: FuelPlan | null;
  products: readonly FuelProduct[];
  ownProducts: readonly FuelProductRow[];
  aidStationsKm: readonly number[];
  latestWeightKg: number | null;
  onChanged: () => void;
}) {
  const target = targetS ? carbsTarget(targetS) : null;
  const [weight, setWeight] = useState(settings?.weightKg ? formatKm(settings.weightKg) : "");
  const [carbs, setCarbs] = useState(settings?.carbsPerHourG !== undefined ? String(settings.carbsPerHourG) : "");
  const [coffee, setCoffee] = useState(settings?.coffeeMg ? String(settings.coffeeMg) : "");
  const [aid, setAid] = useState(aidStationsKm.map((k) => formatKm(k)).join(", "));
  const [failed, setFailed] = useState(false);
  const selected = new Set(settings?.productIds ?? []);
  const aidList = parseKmList(aid);

  async function save(patch: Partial<RaceFuelSettings>) {
    const next: RaceFuelSettings = { productIds: settings?.productIds ?? [], ...settings, ...patch };
    for (const key of Object.keys(patch) as (keyof RaceFuelSettings)[]) if (patch[key] === undefined) delete next[key];
    // No busy guard: these fields save while typing and the last value has to win.
    const ok = await attemptSave(() => createRacesRepo(getStore()).setDetails(raceId, { fuel: next }));
    setFailed(!ok);
    if (ok) onChanged();
  }

  function toggleProduct(id: string, on: boolean) {
    // kolejność rotacji = kolejność na liście produktów
    const ids = products.map((p) => p.id).filter((pid) => (pid === id ? on : selected.has(pid)));
    void save({ productIds: ids });
  }

  const byId = new Map(products.map((p) => [p.id, p]));
  const hasCaffeineProduct = products.some((p) => p.caffeineMg > 0 && selected.has(p.id));

  return (
    <Card className="flex flex-col gap-4">
      <SectionTitle>{t("races.fuel.title")}</SectionTitle>
      <p className="max-w-prose text-md text-muted">{t("races.fuel.lead")}</p>
      <SaveError show={failed} />

      {target && target.cls === "none" ? <Notice tone="info">{t("races.fuel.none")}</Notice> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field
          label={t("races.fuel.weight")}
          hint={
            latestWeightKg && !settings?.weightKg
              ? t("races.fuel.weightFromWellness", { kg: formatKm(latestWeightKg) })
              : t("races.fuel.weightHint")
          }
          inputMode="decimal"
          numeric
          placeholder={latestWeightKg ? formatKm(latestWeightKg) : undefined}
          value={weight}
          onChange={(e) => {
            setWeight(e.target.value);
            const v = parseDecimal(e.target.value);
            if (e.target.value.trim() === "") void save({ weightKg: undefined });
            else if (v !== null && v >= 30 && v <= 200) void save({ weightKg: v });
          }}
        />
        {target && target.range ? (
          <Field
            label={t("races.fuel.carbs")}
            hint={t("races.fuel.carbsHint", { min: target.range.min, max: target.range.max })}
            inputMode="numeric"
            numeric
            placeholder={String(target.suggestedG)}
            value={carbs}
            onChange={(e) => {
              setCarbs(e.target.value);
              const v = parseIntOrNull(e.target.value);
              if (e.target.value.trim() === "") void save({ carbsPerHourG: undefined });
              else if (v !== null && v <= 120) void save({ carbsPerHourG: v });
            }}
          />
        ) : null}
        <Field
          label={t("races.fuel.coffee")}
          hint={t("races.fuel.coffeeHint")}
          inputMode="numeric"
          numeric
          value={coffee}
          onChange={(e) => {
            setCoffee(e.target.value);
            const v = parseIntOrNull(e.target.value);
            if (e.target.value.trim() === "") void save({ coffeeMg: undefined });
            else if (v !== null && v <= 600) void save({ coffeeMg: v });
          }}
        />
        {target && target.cls !== "none" ? (
          <Field
            label={t("races.fuel.aid")}
            hint={t("races.fuel.aidHint")}
            error={aidList === null ? t("races.fuel.aidError") : undefined}
            value={aid}
            onChange={(e) => {
              setAid(e.target.value);
              const list = parseKmList(e.target.value);
              if (list !== null) void save({ aidStationsKm: list });
            }}
          />
        ) : null}
      </div>

      {target && target.cls !== "none" ? (
        <fieldset className="flex flex-col gap-1">
          <legend className="text-sm font-medium text-ink">{t("races.fuel.products")}</legend>
          <p className="text-sm text-muted">{t("races.fuel.productsHint")}</p>
          <div className="grid gap-x-6 sm:grid-cols-2">
            {products.map((p) => (
              <Checkbox
                key={p.id}
                label={`${productName(p)} — ${t("races.fuel.own.values", { carbs: p.carbsG, sodium: p.sodiumMg, caffeine: p.caffeineMg })}`}
                checked={selected.has(p.id)}
                onChange={(e) => toggleProduct(p.id, e.target.checked)}
              />
            ))}
          </div>
          {hasCaffeineProduct ? (
            <Checkbox label={t("races.fuel.caffeine")} checked={settings?.caffeine ?? false} onChange={(e) => void save({ caffeine: e.target.checked })} />
          ) : null}
        </fieldset>
      ) : null}

      {plan && plan.cls !== "none" && plan.intakes.length > 0 ? <FuelSummary plan={plan} /> : null}

      {plan && plan.cls !== "none" ? (
        plan.intakes.length > 0 ? (
          <div role="region" tabIndex={0} aria-label={t("races.fuel.title")} className="overflow-x-auto rounded-control border border-line">
            <table className="w-full min-w-[30rem] border-collapse text-md">
              <caption className="sr-only">{t("races.fuel.title")}</caption>
              <thead className="bg-surface">
                <tr className="border-b border-line text-left text-sm text-muted">
                  <th scope="col" className="px-3 py-2 font-medium">{t("races.fuel.table.km")}</th>
                  <th scope="col" className="px-3 py-2 font-medium">{t("races.fuel.table.minute")}</th>
                  <th scope="col" className="px-3 py-2 font-medium">{t("races.fuel.table.product")}</th>
                  <th scope="col" className="px-3 py-2 font-medium">{t("races.fuel.table.carbs")}</th>
                  <th scope="col" className="px-3 py-2 font-medium">{t("races.fuel.table.note")}</th>
                </tr>
              </thead>
              <tbody>
                {plan.intakes.map((x, i) => (
                  <tr key={i} className="border-b border-line last:border-0 even:bg-zebra">
                    <th scope="row" className="px-3 py-1.5 text-left font-numeric font-semibold">{formatKm(x.km)}</th>
                    <td className="px-3 py-1.5 font-numeric">{formatDuration(x.minute * 60)}</td>
                    <td className="px-3 py-1.5">
                      {productName(byId.get(x.productId))}
                      {x.caffeineMg > 0 ? <span className="text-muted"> · {x.caffeineMg} mg</span> : null}
                    </td>
                    <td className="px-3 py-1.5 font-numeric">{x.carbsG} g</td>
                    <td className="px-3 py-1.5 text-sm text-muted">
                      {[
                        x.aidStationKm !== null ? t("races.fuel.atAid", { km: formatKm(x.aidStationKm) }) : null,
                        x.movedFromSteep ? t("races.fuel.moved") : null,
                        x.gradePct !== null && Math.abs(x.gradePct) >= 2 ? t("races.fuel.grade", { g: formatKm(x.gradePct) }) : null,
                      ]
                        .filter(Boolean)
                        .join(" · ")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : plan.warnings.includes("noProducts") || plan.warnings.includes("onlyCaffeinated") ? null : (
          <EmptyState icon="nutrition" text={t("races.fuel.empty")} />
        )
      ) : null}

      {plan && plan.warnings.length > 0 ? (
        <Notice tone="warn">
          <ul className="flex list-disc flex-col gap-1 pl-5">
            {plan.warnings.map((w) => (
              <li key={w}>{t(`races.fuel.warning.${w}`)}</li>
            ))}
          </ul>
        </Notice>
      ) : null}

      <Notice tone="info">
        <p>{t("races.fuel.caffeineDisclaimer")}</p>
        <p className="text-sm text-muted">{t("races.fuel.disclaimer")}</p>
      </Notice>

      <OwnProducts products={ownProducts} onChanged={onChanged} />
    </Card>
  );
}

function FuelSummary({ plan }: { plan: FuelPlan }) {
  const c = plan.caffeine;
  return (
    <div className="flex flex-col gap-3 rounded-control bg-zebra px-4 py-3">
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        {plan.range ? <Stat label={t("races.fuel.target")} value={t("races.fuel.perHour", { g: plan.targetPerHourG })} sub={`${plan.range.min}–${plan.range.max} g/h`} /> : null}
        <Stat
          label={t("races.fuel.planned")}
          value={t("races.fuel.perHour", { g: Math.round(plan.plannedPerHourG) })}
          sub={t("races.fuel.totalCarbs", { g: plan.totalCarbsG })}
        />
      </div>
      <ul className="flex flex-col gap-1 text-md text-ink">
        {plan.fluidsMl ? (
          <li>
            <span className="font-semibold">{t("races.fuel.fluids")}:</span> {t("races.fuel.fluidsValue", plan.fluidsMl)}
          </li>
        ) : null}
        {plan.sodiumMg ? (
          <li>
            <span className="font-semibold">{t("races.fuel.sodium")}:</span>{" "}
            {t("races.fuel.sodiumValue", { ...plan.sodiumMg, planned: plan.plannedSodiumMg })}
          </li>
        ) : null}
        <li>
          <span className="font-semibold">{t("races.fuel.caffeineTotal")}:</span>{" "}
          {c.rangeMg
            ? t("races.fuel.caffeineValue", { total: c.totalMg, before: c.beforeMg, during: c.duringMg, min: c.rangeMg.min, max: c.rangeMg.max })
            : t("races.fuel.caffeineValueNoWeight", { total: c.totalMg, before: c.beforeMg, during: c.duringMg, limit: Math.round(c.limitMg) })}
        </li>
      </ul>
    </div>
  );
}

export function OwnProducts({ products, onChanged }: { products: readonly FuelProductRow[]; onChanged: () => void }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<FuelKind>("gel");
  const [carbs, setCarbs] = useState("");
  const [sodium, setSodium] = useState("");
  const [caffeine, setCaffeine] = useState("");
  const [error, setError] = useState(false);
  const [removing, setRemoving] = useState<FuelProductRow | null>(null);
  const [removeError, setRemoveError] = useState(false);

  async function remove(product: FuelProductRow) {
    setRemoving(null);
    try {
      await createFuelRepo(getStore()).remove(product.id);
      setRemoveError(false);
      onChanged();
    } catch {
      setRemoveError(true);
    }
  }

  async function add() {
    const input: FuelProductInput = {
      name,
      kind,
      carbsG: parseDecimal(carbs) ?? NaN,
      sodiumMg: sodium.trim() === "" ? 0 : (parseIntOrNull(sodium) ?? NaN),
      caffeineMg: caffeine.trim() === "" ? 0 : (parseIntOrNull(caffeine) ?? NaN),
    };
    if (!isValidFuelInput(input)) {
      setError(true);
      return;
    }
    await createFuelRepo(getStore()).add(input);
    setName("");
    setCarbs("");
    setSodium("");
    setCaffeine("");
    setError(false);
    onChanged();
  }

  return (
    <details className="flex flex-col gap-3 border-t border-line pt-3">
      <summary className="flex min-h-10 cursor-pointer items-center pointer-coarse:min-h-11 text-md font-semibold text-ink">{t("races.fuel.own.title")}</summary>
      {products.length === 0 ? <EmptyState icon="nutrition" text={t("races.fuel.own.empty")} /> : null}
      <ul className="flex flex-col gap-1">
        {products.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-2">
            <span className="text-md text-ink">
              {p.name} <span className="text-sm text-muted">({t(`races.fuel.kind.${p.kind}`)})</span>
            </span>
            <span className="font-numeric text-sm text-muted">
              {t("races.fuel.own.values", { carbs: p.carbs_g, sodium: p.sodium_mg, caffeine: p.caffeine_mg })}
            </span>
            <Button
              variant="danger"
              aria-label={t("races.fuel.own.removeNamed", { name: p.name })}
              onClick={() => {
                setRemoveError(false);
                setRemoving(p);
              }}
            >
              {t("races.fuel.own.remove")}
            </Button>
          </li>
        ))}
      </ul>
      {removeError ? <InlineError>{t("races.fuel.own.removeError")}</InlineError> : null}
      <ConfirmDialog
        open={removing !== null}
        message={removing ? t("races.fuel.own.removeConfirm", { name: removing.name }) : ""}
        onConfirm={() => removing && void remove(removing)}
        onCancel={() => setRemoving(null)}
      />
      <div className="mt-2 grid gap-3 sm:grid-cols-3">
        <Field label={t("races.fuel.own.name")} value={name} onChange={(e) => setName(e.target.value)} />
        <Select label={t("races.fuel.own.kind")} value={kind} onChange={(e) => setKind(e.target.value as FuelKind)}>
          {FUEL_KINDS.map((k) => (
            <option key={k} value={k}>
              {t(`races.fuel.kind.${k}`)}
            </option>
          ))}
        </Select>
        <Field label={t("races.fuel.own.carbs")} inputMode="decimal" numeric value={carbs} onChange={(e) => setCarbs(e.target.value)} />
        <Field label={t("races.fuel.own.sodium")} inputMode="numeric" numeric value={sodium} onChange={(e) => setSodium(e.target.value)} />
        <Field label={t("races.fuel.own.caffeine")} inputMode="numeric" numeric value={caffeine} onChange={(e) => setCaffeine(e.target.value)} />
      </div>
      {error ? <InlineError>{t("races.fuel.own.error")}</InlineError> : null}
      <div>
        <Button variant="secondary" onClick={add}>
          {t("races.fuel.own.save")}
        </Button>
      </div>
    </details>
  );
}
