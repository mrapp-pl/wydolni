"use client";

import { useId, useState, type ComponentProps } from "react";
import { tCalc as t } from "@wydolni/ui-tokens/i18n/calc-lite";

type FieldProps = ComponentProps<"input"> & {
  label: string;
  hint?: string;
  error?: string;
  /** Liczby (tempo, czas, dystans) — font numeryczny z cyframi tabelarycznymi; bez autouzupełniania i sprawdzania pisowni. */
  numeric?: boolean;
  /** Pole hasła: przycisk „Pokaż” przełącza type password ↔ text (domyślnie ukryte). */
  reveal?: boolean;
  /** Tekst przy etykiecie: „(wymagane)” albo „(opcjonalnie)” — słowo, nie sama gwiazdka (WCAG 3.3.2). */
  marker?: "required" | "optional";
};

/** Pole tekstowe z etykietą nad polem, podpowiedzią i błędem połączonymi przez aria-describedby. */
export function Field({
  label,
  hint,
  error,
  numeric,
  reveal,
  marker,
  className,
  onFocus,
  ...props
}: FieldProps) {
  const id = useId();
  const [shown, setShown] = useState(false);
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div
      className={["flex flex-col gap-1", className].filter(Boolean).join(" ")}
    >
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
        {marker ? <span className="font-normal text-muted"> ({t(marker === "required" ? "common.required" : "common.optional")})</span> : null}
      </label>
      <div className={reveal ? "relative" : undefined}>
        <input
          id={id}
          {...(numeric ? { autoComplete: "off", spellCheck: false, enterKeyHint: "next" as const } : {})}
          aria-invalid={error ? true : undefined}
          aria-required={marker === "required" || undefined}
          aria-describedby={
            [hintId, errorId].filter(Boolean).join(" ") || undefined
          }
          className={[
            "min-h-10 w-full rounded-control border bg-surface px-3 text-md text-ink placeholder:text-muted pointer-coarse:min-h-11",
            "focus-visible:border-accent focus-visible:outline-offset-0",
            error ? "border-bad" : "border-line-strong",
            numeric ? "font-numeric" : "",
            reveal ? "pr-16" : "",
          ].join(" ")}
          {...props}
          onFocus={(event) => {
            onFocus?.(event);
            // Liczby: dotknięcie wypełnionego pola zaznacza wartość, żeby od razu ją nadpisać (nie stawia kursora w środku).
            if (numeric) event.currentTarget.select();
          }}
          {...(reveal ? { type: shown ? "text" : "password" } : {})}
        />
        {reveal ? (
          <button
            type="button"
            onClick={() => setShown((v) => !v)}
            aria-label={shown ? t("auth.fields.passwordConceal") : t("auth.fields.passwordReveal")}
            className="absolute inset-y-0 right-0 flex min-h-11 min-w-11 items-center justify-center rounded-control px-2 text-sm font-medium text-accent"
          >
            {shown
              ? t("auth.fields.passwordHide")
              : t("auth.fields.passwordShow")}
          </button>
        ) : null}
      </div>
      {hint ? (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} role="alert" className="text-sm text-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}
