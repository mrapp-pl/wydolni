"use client";

import { Button } from "@/components/ui/Button";

/**
 * Otwiera okno drukowania przeglądarki; sam się nie drukuje i ukrywa się w wydruku.
 * `prepare`: data the sheet needs but the screen has not loaded yet; the window opens when it is on the page.
 */
export function PrintButton({ label, prepare }: { label: string; prepare?: () => Promise<void> }) {
  async function print() {
    if (prepare) {
      await prepare().catch(() => undefined);
      await new Promise((resolve) => setTimeout(resolve, 0)); // let the loaded data reach the page
    }
    window.print();
  }
  return (
    <Button type="button" variant="secondary" className="print:hidden" onClick={() => void print()}>
      {label}
    </Button>
  );
}
