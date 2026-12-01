import Link from "next/link";
import type { ComponentProps } from "react";
import { plShell } from "@wydolni/ui-tokens/i18n/shell";

import { buttonClasses as classes, type Size, type Variant } from "./button-styles";

type ButtonProps = ComponentProps<"button"> & {
  variant?: Variant;
  size?: Size;
  /** Akcja trwa: przycisk wygląda jak wyłączony, ma aria-busy i nie przyjmie drugiego kliknięcia. */
  loading?: boolean;
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={classes(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {children}
      {loading ? <span className="sr-only">{plShell.loading}</span> : null}
    </button>
  );
}

type ButtonLinkProps = ComponentProps<typeof Link> & { variant?: Variant; size?: Size };

/** Link wyglądający jak przycisk — do nawigacji, nie do akcji. */
export function ButtonLink({ variant = "primary", size = "md", className, ...props }: ButtonLinkProps) {
  return <Link className={classes(variant, size, className)} {...props} />;
}
