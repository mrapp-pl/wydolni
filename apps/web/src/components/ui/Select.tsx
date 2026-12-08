import { useId, type ComponentProps } from "react";
import { controlClass } from "./control";

type SelectProps = ComponentProps<"select"> & {
  label: string;
  hint?: string;
  error?: string;
};

/** Lista wyboru z etykietą nad polem, podpowiedzią i błędem połączonymi przez aria-describedby (ten sam wygląd co `Field`). */
export function Select({ label, hint, error, className, children, ...props }: SelectProps) {
  const id = useId();
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  return (
    <div className={["flex flex-col gap-1", className].filter(Boolean).join(" ")}>
      <label htmlFor={id} className="text-sm font-medium text-ink">
        {label}
      </label>
      <select
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, errorId].filter(Boolean).join(" ") || undefined}
        {...props}
        className={controlClass({ error: Boolean(error), className: "w-full" })}
      >
        {children}
      </select>
      {hintId ? (
        <p id={hintId} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {errorId ? (
        <p id={errorId} role="alert" className="text-sm text-bad">
          {error}
        </p>
      ) : null}
    </div>
  );
}
