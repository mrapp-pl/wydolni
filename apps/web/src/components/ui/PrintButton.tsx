"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";

/**
 * Otwiera okno drukowania przeglądarki; sam się nie drukuje i ukrywa się w wydruku.
 * `prepare`: data the sheet needs but the screen has not loaded yet; resolves when it is on the page.
 */
export function PrintButton({ label, prepare }: { label: string; prepare?: () => Promise<void> }) {
  const [loading, setLoading] = useState(false);
  const busy = useRef(false); // a second tap may come before the button is drawn as loading
  async function print() {
    if (busy.current) return;
    if (prepare) {
      busy.current = true;
      setLoading(true);
      await prepare().catch(() => undefined);
      setLoading(false);
      busy.current = false;
    }
    window.print();
  }
  return (
    <Button type="button" variant="secondary" className="print:hidden" loading={loading} onClick={() => void print()}>
      {label}
    </Button>
  );
}
