import type { ReactNode } from "react";

/**
 * Block of code that can scroll sideways on a phone: a focusable, named region, so keyboard
 * and switch users can scroll it (arrow keys) and screen readers know what it is.
 */
export function CodeBlock({ label, className, children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <pre
      role="region"
      tabIndex={0}
      aria-label={label}
      className={["overflow-x-auto rounded-control p-3 text-sm text-ink", className].filter(Boolean).join(" ")}
    >
      <code>{children}</code>
    </pre>
  );
}
