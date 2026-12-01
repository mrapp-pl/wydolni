"use client";

import { Button } from "@/components/ui/Button";

/** Otwiera okno drukowania przeglądarki; sam się nie drukuje i ukrywa się w wydruku. */
export function PrintButton({ label }: { label: string }) {
  return (
    <Button type="button" variant="secondary" className="print:hidden" onClick={() => window.print()}>
      {label}
    </Button>
  );
}
