"use client";

// Wspólne kawałki zaproszeń trener ↔ sportowiec: wybór zakresu, zakres do odczytu, tekst z wymaganym polem
// (zgoda albo warunki) i link do skopiowania. Teksty prawne przychodzą z @wydolni/core/coach-invite.

import { useEffect, useId, useRef } from "react";
import { isOptInGroup, scopeGroupSelectable, toggleScopeGroup, type CoachScopeGroup } from "@wydolni/core/coach-invite";
import { t } from "@wydolni/ui-tokens/i18n";
import { Button } from "@/components/ui/Button";
import { CopyCodeButton } from "@/components/ui/CopyCodeButton";
import { Notice } from "@/components/ui/Notice";

export const scopeLabel = (group: CoachScopeGroup): string => t(`coachInvite.scope.${group}`);

/** Zakres jednym zdaniem („Treningi i analizy z tętnem, Strefy”). */
export const scopeSummary = (groups: readonly CoachScopeGroup[]): string => groups.map(scopeLabel).join(", ");

/**
 * Pola wyboru grup zakresu (fieldset z legendą). Grupy wymagające osobnej decyzji (wpisywanie stref) są pod kreską,
 * z własnym opisem; zaznaczyć je można dopiero, gdy wybrano grupę, od której zależą.
 */
export function ScopeChecklist({
  legend,
  hint,
  groups,
  selected,
  onChange,
  error,
}: {
  legend: string;
  hint?: string;
  groups: readonly CoachScopeGroup[];
  selected: readonly CoachScopeGroup[];
  onChange: (next: CoachScopeGroup[]) => void;
  error?: string;
}) {
  const baseId = useId();
  const errorId = `${baseId}-error`;
  return (
    <fieldset className="flex flex-col gap-1" aria-describedby={error ? errorId : undefined}>
      <legend className="text-md font-semibold text-ink">{legend}</legend>
      {hint ? <p className="mb-1 text-sm text-muted">{hint}</p> : null}
      <ul className="flex flex-col">
        {groups.map((group) => {
          const id = `${baseId}-${group}`;
          const checked = selected.includes(group);
          const optIn = isOptInGroup(group);
          const selectable = scopeGroupSelectable(group, selected);
          const hintId = optIn ? `${id}-hint` : undefined;
          return (
            <li key={group} className={optIn ? "mt-2 border-t border-line pt-2" : undefined}>
              <label htmlFor={id} className="flex min-h-10 pointer-coarse:min-h-11 items-center gap-3 text-md text-ink">
                <input
                  id={id}
                  type="checkbox"
                  className="size-5 shrink-0 accent-[var(--accent)]"
                  checked={checked}
                  disabled={!selectable}
                  aria-invalid={error ? true : undefined}
                  aria-describedby={hintId}
                  onChange={(e) => onChange(toggleScopeGroup(selected, group, e.target.checked))}
                />
                <span>{scopeLabel(group)}</span>
              </label>
              {optIn ? (
                <p id={hintId} className="pl-8 text-sm text-muted">
                  {selectable ? t("coachInvite.zonesWriteHint") : t("coachInvite.zonesWriteNeeds")}
                </p>
              ) : null}
            </li>
          );
        })}
      </ul>
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-bad">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

/** Zakres tylko do odczytu (lista z kropkami). */
export function ScopeList({ groups, label }: { groups: readonly CoachScopeGroup[]; label: string }) {
  return (
    <ul aria-label={label} className="flex list-disc flex-col gap-1 pl-6 text-md text-ink">
      {groups.map((group) => (
        <li key={group}>{scopeLabel(group)}</li>
      ))}
    </ul>
  );
}

/** Tekst (zgoda albo warunki) w ramce + wymagane pole wyboru; `draftVersion` dokleja notkę o wersji roboczej. */
export function ConfirmText({
  title,
  text,
  checkbox,
  checked,
  onChange,
  error,
  draftVersion,
}: {
  title: string;
  text: string;
  checkbox: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  error?: string;
  draftVersion?: string;
}) {
  const boxId = useId();
  const errorId = useId();
  return (
    <div className="flex flex-col gap-2 rounded-md border border-line bg-zebra p-3">
      <p className="text-sm font-medium text-ink">{title}</p>
      <p className="text-md text-ink">{text}</p>
      {draftVersion ? <p className="text-sm text-muted">{t("coachInvite.draftNote", { version: draftVersion })}</p> : null}
      <label htmlFor={boxId} className="flex min-h-10 pointer-coarse:min-h-11 items-start gap-3 text-md font-medium text-ink">
        <input
          id={boxId}
          type="checkbox"
          className="mt-0.5 size-5 shrink-0 accent-[var(--accent)]"
          checked={checked}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          onChange={(e) => onChange(e.target.checked)}
        />
        <span>{checkbox}</span>
      </label>
      {error ? (
        <p id={errorId} role="alert" className="pl-8 text-sm text-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Gotowy link: pole tylko do odczytu (fokus po utworzeniu), kopiowanie i „kolejne zaproszenie”. */
export function InviteLinkBox({ title, link, another, onAnother }: { title: string; link: string; another: string; onAnother: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.focus();
  }, [link]);
  return (
    <div className="flex flex-col gap-3">
      <Notice tone="ok" title={title}>
        {t("coachInvite.noMail")}
      </Notice>
      <input
        ref={ref}
        readOnly
        aria-label={title}
        value={link}
        onFocus={(e) => e.currentTarget.select()}
        className="min-h-11 w-full rounded-md border border-line bg-surface px-3 font-mono text-sm text-ink"
      />
      <div className="flex flex-wrap items-center gap-3">
        <CopyCodeButton code={link} label={t("coachInvite.copy")} copied={t("coachInvite.copied")} failed={t("coachInvite.copyFailed")} />
        <Button variant="ghost" onClick={onAnother}>
          {another}
        </Button>
      </div>
    </div>
  );
}
