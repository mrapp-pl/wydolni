"use client";

import { useId } from "react";
import { CONTROL_SURFACE } from "@/components/ui/control";

// Local fields shared by the file builders: the shared `Field` imports the global dictionary, which would add ~77 KB gzip to these pages (#1347).
export const CONTROL = `${CONTROL_SURFACE} w-full`;

type FieldProps = {
  label: string;
  hint?: string;
  error?: string;
  marker?: string;
} & Omit<React.ComponentProps<"input">, "className">;

export function TextField({ label, hint, error, marker, ...props }: FieldProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
        {marker ? <span className="font-normal text-muted"> ({marker})</span> : null}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-required={props.required || undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        className={`${CONTROL} ${error ? "border-bad" : "border-line-strong"}`}
        {...props}
      />
      {hint ? <p id={hintId} className="text-sm text-muted">{hint}</p> : null}
      {error ? <p id={errorId} role="alert" className="text-sm text-bad">{error}</p> : null}
    </div>
  );
}

export function TextAreaField({ label, hint, error, marker, ...props }: Omit<FieldProps, "type" | "inputMode"> & { rows?: number }) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
        {marker ? <span className="font-normal text-muted"> ({marker})</span> : null}
      </label>
      <textarea
        id={id}
        rows={4}
        aria-invalid={error ? true : undefined}
        aria-required={props.required || undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        className={`${CONTROL} py-2 ${error ? "border-bad" : "border-line-strong"}`}
        {...(props as React.ComponentProps<"textarea">)}
      />
      {hint ? <p id={hintId} className="text-sm text-muted">{hint}</p> : null}
      {error ? <p id={errorId} role="alert" className="text-sm text-bad">{error}</p> : null}
    </div>
  );
}
