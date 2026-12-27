"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { SHOE_COMPARE, compareShoes } from "@wydolni/core/shoe-compare";
import { formatPace } from "@wydolni/core/time";
import { type ShoeSummary, type ShoeWear, summarizeShoes } from "@wydolni/core/shoes";
import { createShoesRepo, DEFAULT_SHOE_LIMIT_M, SHOE_ROLES, shoeName, type Shoe, type ShoeRole } from "@wydolni/data/shoes";
import { t } from "@wydolni/ui-tokens/i18n";
import { StorageNote } from "@/components/auth/StorageNote";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { SaveError } from "@/components/ui/SaveError";
import { useSave } from "@/components/ui/useSave";
import { Card } from "@/components/ui/Card";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { focusInvalidSoon } from "@/components/ui/FormErrors";
import { getStore } from "@/lib/data";
import { checkNumber, dayLabel, editedValue, fmt, toField, type NumberCheck } from "@/components/nutrition/format";
import { Loading } from "@/components/plan/ui";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { SectionTitle, Select, useToday } from "@/components/nutrition/ui";
import { Notice } from "@/components/ui/Notice";
import { ScrollRegion } from "@/components/ui/ScrollRegion";

const ROLES = SHOE_ROLES;

type Loaded = { shoes: (Shoe & { summary: ShoeSummary })[]; fromJournal: boolean; compare: ReturnType<typeof compareShoes> };

const km = (m: number) => fmt(m / 1000, m < 100_000 ? 1 : 0);

const errorText = (c: NumberCheck, min: number, max: number) =>
  c.error === "range"
    ? t("shoes.errors.range", { min, max })
    : c.error === "required"
      ? t("shoes.errors.required")
      : c.error === "number"
        ? t("shoes.errors.number")
        : undefined;

const wearTone: Record<ShoeWear, BadgeTone> = { ok: "ok", soon: "warn", replace: "bad", retired: "muted" };

function useShoes() {
  const repo = useMemo(() => createShoesRepo(getStore()), []);
  const [state, setState] = useState<{ data: Loaded | null; version: number; error: boolean }>({ data: null, version: 0, error: false });
  const { version } = state;
  useEffect(() => {
    let cancelled = false;
    Promise.all([repo.list(), repo.activities()])
      .then(([shoes, activities]) => {
        if (cancelled) return;
        setState((s) => ({ ...s, error: false, data: { shoes: summarizeShoes(shoes, activities ?? []), fromJournal: activities !== null, compare: compareShoes((activities ?? []).map((a) => ({ shoeId: a.shoe_id, sport: a.sport, distanceKm: (a.distance_m ?? 0) / 1000, durationS: a.duration_s ?? 0, avgHr: a.avg_hr, source: a.source }))) } }));
      })
      .catch(() => {
        if (!cancelled) setState((s) => ({ ...s, error: true }));
      });
    return () => {
      cancelled = true;
    };
  }, [repo, version]);
  return { repo, data: state.data, error: state.error, reload: () => setState((s) => ({ ...s, error: false, version: s.version + 1 })) };
}

type Repo = ReturnType<typeof useShoes>["repo"];

function AddShoeForm({ repo, onDone }: { repo: Repo; onDone: (saved: boolean) => void }) {
  const [v, setV] = useState({ brand: "", model: "", nickname: "", role: "daily" as ShoeRole, initial: "0", limit: String(DEFAULT_SHOE_LIMIT_M / 1000), purchased: "" });
  const [submitted, setSubmitted] = useState(false);
  const save = useSave();
  const initial = checkNumber(v.initial, 0, 5000);
  const limit = checkNumber(v.limit, 50, 5000, true);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    focusInvalidSoon(e.currentTarget as HTMLFormElement);
    if (!v.brand.trim() || !v.model.trim() || initial.error || limit.error) return;
    const ok = await save.run(() =>
      repo.add({
        brand: v.brand,
        model: v.model,
        nickname: v.nickname,
        role: v.role,
        initial_distance_m: Math.round((initial.value ?? 0) * 1000),
        limit_distance_m: Math.round(limit.value! * 1000),
        purchased_on: v.purchased || null,
      }),
    );
    if (ok) onDone(true);
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4 rounded-control border border-line p-4" noValidate aria-label={t("shoes.add.title")}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label={t("shoes.add.brand")} value={v.brand} onChange={(e) => setV({ ...v, brand: e.target.value })} error={submitted && !v.brand.trim() ? t("shoes.errors.required") : undefined} />
        <Field label={t("shoes.add.model")} value={v.model} onChange={(e) => setV({ ...v, model: e.target.value })} error={submitted && !v.model.trim() ? t("shoes.errors.required") : undefined} />
        <Field label={t("shoes.add.nickname")} value={v.nickname} onChange={(e) => setV({ ...v, nickname: e.target.value })} hint={t("common.optional")} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Select label={t("shoes.add.role")} value={v.role} onChange={(e) => setV({ ...v, role: e.target.value as ShoeRole })}>
          {ROLES.map((r) => (
            <option key={r} value={r}>
              {t(`shoes.roles.${r}`)}
            </option>
          ))}
        </Select>
        <Field label={t("shoes.add.purchasedOn")} type="date" value={v.purchased} onChange={(e) => setV({ ...v, purchased: e.target.value })} hint={t("common.optional")} />
        <Field
          label={t("shoes.add.initialKm")}
          inputMode="decimal"
          numeric
          value={v.initial}
          onChange={(e) => setV({ ...v, initial: e.target.value })}
          hint={t("shoes.add.initialHint")}
          error={submitted ? errorText(initial, 0, 5000) : undefined}
        />
        <Field
          label={t("shoes.add.limitKm")}
          inputMode="decimal"
          numeric
          value={v.limit}
          onChange={(e) => setV({ ...v, limit: e.target.value })}
          hint={t("shoes.add.limitHint")}
          error={submitted ? errorText(limit, 50, 5000) : undefined}
        />
      </div>
      {save.error ? (
        <p role="alert" className="text-md text-bad">
          {t("common.saveError")}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={save.busy}>
          {t("shoes.add.submit")}
        </Button>
        <Button variant="secondary" onClick={() => onDone(false)}>
          {t("shoes.cancel")}
        </Button>
      </div>
    </form>
  );
}

function EditShoeForm({ shoe, repo, fromJournal, onDone }: { shoe: Shoe; repo: Repo; fromJournal: boolean; onDone: (saved: boolean) => void }) {
  const [initialText, setInitialText] = useState(toField(shoe.initial_distance_m / 1000));
  const [addText, setAddText] = useState("");
  const [limitText, setLimitText] = useState(toField(shoe.limit_distance_m / 1000, 0));
  const [submitted, setSubmitted] = useState(false);
  const save = useSave();
  const initial = checkNumber(initialText, 0, 5000, true);
  const add = checkNumber(addText, 0, 500);
  const limit = checkNumber(limitText, 50, 5000, true);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    focusInvalidSoon(e.currentTarget as HTMLFormElement);
    if (initial.error || add.error || limit.error) return;
    // The fields show rounded kilometres; one that was not changed keeps the exact stored distance.
    const initialKm = editedValue(initialText, initial.value, shoe.initial_distance_m / 1000)!;
    const limitKm = editedValue(limitText, limit.value, shoe.limit_distance_m / 1000, 0)!;
    const ok = await save.run(() =>
      repo.update(shoe.id, {
        initial_distance_m: Math.round((initialKm + (add.value ?? 0)) * 1000),
        limit_distance_m: Math.round(limitKm * 1000),
      }),
    );
    if (ok) onDone(true);
  }

  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4 rounded-control border border-line p-4" noValidate aria-label={t("shoes.editTitle")}>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field
          label={t("shoes.add.initialKm")}
          inputMode="decimal"
          numeric
          value={initialText}
          onChange={(e) => setInitialText(e.target.value)}
          error={submitted ? errorText(initial, 0, 5000) : undefined}
        />
        {!fromJournal ? (
          <Field
            label={t("shoes.addKm")}
            inputMode="decimal"
            numeric
            value={addText}
            onChange={(e) => setAddText(e.target.value)}
            hint={t("shoes.addKmHint")}
            error={submitted ? errorText(add, 0, 500) : undefined}
          />
        ) : null}
        <Field
          label={t("shoes.add.limitKm")}
          inputMode="decimal"
          numeric
          value={limitText}
          onChange={(e) => setLimitText(e.target.value)}
          error={submitted ? errorText(limit, 50, 5000) : undefined}
        />
      </div>
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={save.busy}>
          {t("shoes.save")}
        </Button>
        <Button variant="secondary" onClick={() => onDone(false)}>
          {t("shoes.cancel")}
        </Button>
      </div>
    </form>
  );
}

function ShoeItem({ shoe, repo, fromJournal, today, onSaved }: { shoe: Shoe & { summary: ShoeSummary }; repo: Repo; fromJournal: boolean; today: string | null; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const { summary } = shoe;
  const name = shoeName(shoe);
  const retired = shoe.status === "retired";

  const write = useSave();
  async function act(fn: () => Promise<unknown>) {
    if (await write.run(fn)) onSaved();
  }

  return (
    <li className="flex flex-col gap-3 border-b border-line py-4 first:pt-0 last:border-b-0 last:pb-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 flex-col">
          <h3 className="text-md font-semibold text-ink">{name}</h3>
          <p className="text-sm text-muted">
            {[shoe.nickname ? `${shoe.brand} ${shoe.model}` : null, t(`shoes.roles.${shoe.role}`)].filter(Boolean).join(" · ")}
          </p>
        </div>
        <Badge tone={wearTone[summary.wear]}>{t(`shoes.wear.${summary.wear}`)}</Badge>
      </div>

      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <span className="font-numeric text-lg font-semibold text-ink">
            {t("shoes.progress", { distance: km(summary.distanceM), limit: fmt(shoe.limit_distance_m / 1000, 0) })}
          </span>
          {!retired ? (
            <span className="font-numeric text-sm text-muted">
              {summary.remainingM > 0 ? t("shoes.remaining", { value: km(summary.remainingM) }) : t("shoes.overLimit")}
            </span>
          ) : null}
        </div>
        <ProgressBar
          fraction={summary.progress}
          domain="move"
          status={summary.wear === "replace" ? "bad" : summary.wear === "soon" ? "warn" : undefined}
          label={name}
        />
        <p className="text-sm text-muted">
          {[
            summary.activityDistanceM > 0 ? t("shoes.fromJournal", { value: km(summary.activityDistanceM) }) : null,
            summary.climbPerKm !== null ? t("shoes.climbPerKm", { value: fmt(summary.climbPerKm, 0) }) : null,
            shoe.purchased_on ? t("shoes.purchased", { date: dayLabel(shoe.purchased_on, { day: "numeric", month: "short", year: "numeric" }) }) : null,
            shoe.retired_on ? t("shoes.retiredOn", { date: dayLabel(shoe.retired_on, { day: "numeric", month: "short", year: "numeric" }) }) : null,
          ]
            .filter(Boolean)
            .join(" · ")}
        </p>
      </div>

      {editing ? (
        <EditShoeForm
          shoe={shoe}
          repo={repo}
          fromJournal={fromJournal}
          onDone={(saved) => {
            setEditing(false);
            if (saved) onSaved();
          }}
        />
      ) : (
        <div className="flex flex-wrap gap-2">
          {!retired ? (
            <Button variant="secondary" onClick={() => setEditing(true)}>
              {t("shoes.edit")}
            </Button>
          ) : null}
          {retired ? (
            <Button variant="secondary" onClick={() => void act(() => repo.reactivate(shoe.id))}>
              {t("shoes.reactivate")}
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => today && void act(() => repo.retire(shoe.id, today))} disabled={!today}>
              {t("shoes.retire")}
            </Button>
          )}
          <Button
            variant="danger"
            onClick={() => setConfirmingRemove(true)}
          >
            {t("shoes.remove")}
          </Button>
          <ConfirmDialog
            open={confirmingRemove}
            message={t("shoes.confirmRemove", { name })}
            onConfirm={() => {
              setConfirmingRemove(false);
              void act(() => repo.remove(shoe.id));
            }}
            onCancel={() => setConfirmingRemove(false)}
          />
        </div>
      )}
      <SaveError show={write.error} />
    </li>
  );
}

/** Per-pair comparison of comparable runs; shown only with two or more pairs that have runs. An observation, not proof. */
function CompareShoes({ rows, names }: { rows: Loaded["compare"]; names: Map<string, string> }) {
  const shown = rows.filter((r) => names.has(r.shoeId));
  if (shown.length < 2) return null;
  const none = t("shoes.compare.none");
  return (
    <Card className="flex flex-col gap-3" aria-labelledby="shoes-compare" data-testid="shoe-compare">
      <SectionTitle id="shoes-compare">{t("shoes.compare.title")}</SectionTitle>
      <ScrollRegion label={t("shoes.compare.title")}>
        <table className="w-full text-left text-sm text-ink">
          <caption className="pb-2 text-left text-sm text-muted">{t("shoes.compare.caption")}</caption>
          <thead>
            <tr className="border-b border-line">
              <th scope="col" className="py-1 pr-3 font-semibold">{t("shoes.compare.shoe")}</th>
              <th scope="col" className="py-1 pr-3 font-semibold">{t("shoes.compare.runs")}</th>
              <th scope="col" className="py-1 pr-3 font-semibold">{t("shoes.compare.pace")}</th>
              <th scope="col" className="py-1 pr-3 font-semibold">{t("shoes.compare.hr")}</th>
              <th scope="col" className="py-1 font-semibold">{t("shoes.compare.ef")}</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={r.shoeId} className="border-b border-line last:border-b-0">
                <th scope="row" className="py-1 pr-3 font-normal">{names.get(r.shoeId)}</th>
                <td className="py-1 pr-3 font-numeric">{r.runs}</td>
                {r.enough ? (
                  <>
                    <td className="py-1 pr-3 font-numeric">{r.medianPaceSPerKm === null ? none : `${formatPace(r.medianPaceSPerKm)} /km`}</td>
                    <td className="py-1 pr-3 font-numeric">{r.medianHr === null ? none : fmt(r.medianHr, 0)}</td>
                    <td className="py-1 font-numeric">{r.efficiency === null ? none : fmt(r.efficiency, 2)}</td>
                  </>
                ) : (
                  <td colSpan={3} className="py-1 text-muted">{t("shoes.compare.notEnough", { min: SHOE_COMPARE.minRuns })}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollRegion>
      <p className="text-sm text-muted">{t("shoes.compare.note")}</p>
    </Card>
  );
}

/** Ekran „Buty”: lista z przebiegiem, rolą, limitem i stanem; ostrzeżenia przy 600–700 km. */
export function ShoesScreen() {
  const { repo, data, error, reload } = useShoes();
  const today = useToday();
  const [adding, setAdding] = useState(false);

  if (!data) {
    return (
      <Card>
        <Loading text={t("common.loading")} error={error} onRetry={reload} />
      </Card>
    );
  }

  const active = data.shoes.filter((s) => s.status === "active");
  const retired = data.shoes.filter((s) => s.status !== "active");
  const warnings = active.filter((s) => s.summary.wear === "soon" || s.summary.wear === "replace");

  return (
    <>
      {warnings.length > 0 ? (
        <div className="flex flex-col gap-2">
          {warnings.map((s) => (
            <Notice key={s.id} tone={s.summary.wear === "replace" ? "bad" : "warn"}>
              {s.summary.wear === "replace"
                ? t("shoes.warnReplace", { name: shoeName(s) })
                : t("shoes.warnSoon", { name: shoeName(s), value: km(s.summary.remainingM) })}
            </Notice>
          ))}
        </div>
      ) : null}

      <Card className="flex flex-col gap-4" aria-labelledby="shoes-active">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionTitle id="shoes-active">{t("shoes.active")}</SectionTitle>
          {!adding ? <Button onClick={() => setAdding(true)}>{t("shoes.add.open")}</Button> : null}
        </div>
        {adding ? (
          <AddShoeForm
            repo={repo}
            onDone={(saved) => {
              setAdding(false);
              if (saved) reload();
            }}
          />
        ) : null}
        {active.length === 0 ? (
          <EmptyState variant="page" title={t("shoes.emptyTitle")} icon="shoes" text={t("shoes.empty")} action={!adding ? <Button size="sm" onClick={() => setAdding(true)}>{t("shoes.add.open")}</Button> : undefined} />
        ) : (
          <ul className="flex flex-col">
            {active.map((s) => (
              <ShoeItem key={s.id} shoe={s} repo={repo} fromJournal={data.fromJournal} today={today} onSaved={reload} />
            ))}
          </ul>
        )}
        <p className="text-sm text-muted">{data.fromJournal ? t("shoes.journalMode") : t("shoes.manualMode")}</p>
      </Card>

      <CompareShoes rows={data.compare} names={new Map(data.shoes.map((s) => [s.id, shoeName(s)]))} />

      {retired.length > 0 ? (
        <Card className="flex flex-col gap-4" aria-labelledby="shoes-retired">
          <SectionTitle id="shoes-retired">{t("shoes.retiredList")}</SectionTitle>
          <ul className="flex flex-col">
            {retired.map((s) => (
              <ShoeItem key={s.id} shoe={s} repo={repo} fromJournal={data.fromJournal} today={today} onSaved={reload} />
            ))}
          </ul>
        </Card>
      ) : null}

      <StorageNote className="text-sm text-muted" />
    </>
  );
}
