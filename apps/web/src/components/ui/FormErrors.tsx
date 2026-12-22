"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { tp } from "@wydolni/ui-tokens/i18n";

const INVALID = '[aria-invalid="true"],[data-invalid="true"]';

/** Przewija do pierwszego błędnego pola w kontenerze i ustawia na nim fokus. Zwraca to pole (albo null). */
export function focusFirstInvalid(root: ParentNode | null): HTMLElement | null {
  const el = root?.querySelector<HTMLElement>(INVALID) ?? null;
  if (!el) return null;
  // WCAG 2.3.3: płynne przewijanie tylko bez „ogranicz ruch” (CSS scroll-behavior nie obejmuje jawnego behavior w JS).
  const reduce = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  el.scrollIntoView?.({ block: "center", behavior: reduce ? "auto" : "smooth" });
  el.focus({ preventScroll: true });
  return el;
}

/**
 * For submit handlers of forms that show their errors only after a try to save: call it right after `setSubmitted(true)`.
 * The browser runs it after the render with the errors; when every field is valid it does nothing.
 */
export function focusInvalidSoon(root: ParentNode | null): void {
  requestAnimationFrame(() => focusFirstInvalid(root));
}

/**
 * Po nieudanej próbie wysłania formularza przenosi fokus na pierwsze błędne pole.
 * `ref` wskazuje kontener formularza; `attempt()` wołamy po ustawieniu błędów, gdy walidacja nie przeszła.
 */
export function useFocusFirstError<T extends HTMLElement = HTMLFormElement>(errorCount: number) {
  const ref = useRef<T>(null);
  const [attempts, setAttempts] = useState(0);
  useEffect(() => {
    if (attempts > 0 && errorCount > 0) focusFirstInvalid(ref.current);
    // Fokus tylko po próbie wysłania, nie przy każdej zmianie liczby błędów.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempts]);
  return { ref, attempt: () => setAttempts((n) => n + 1) };
}

/** Linia „Popraw N pól” ogłaszana czytnikowi ekranu; bez błędów nie renderuje nic. */
export function ErrorSummary({ count }: { count: number }) {
  if (count <= 0) return null;
  return (
    <p role="alert" className="text-md font-semibold text-bad">
      {tp("common.fixFields", count)}
    </p>
  );
}

/** Błąd stojący samodzielnie (poza polem z aria-describedby): ogłaszany czytnikowi ekranu, gdy się pojawi. */
export function InlineError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-sm text-bad">
      {children}
    </p>
  );
}
