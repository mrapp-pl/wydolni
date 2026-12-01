// Konspekt zajęć jako wiadomość do grupy (#1273): zwykły tekst do wklejenia w WhatsApp / Messenger / SMS.
// Bez imion i danych osobowych; teksty (PL) podaje wywołujący z plików tłumaczeń, tu tylko składanie wierszy.

import type { OutlineTimeline } from "./outline-timeline";

export interface OutlineMessageLabels {
  /** pierwszy wiersz, np. „Trening 18:00” */
  header: string;
  /** nazwy części wg rodzaju bloku */
  parts: Record<"warmup" | "main" | "cooldown", string>;
  /** opis części głównej, np. „6 × 400 m w tempie 4:30 min/km, przerwa 1:30” */
  mainText: string;
  /** dopisek do godziny po północy, np. „(+1 d)” */
  nextDay: string;
  /** wiersz końcowy, np. „Koniec o 19:20, ok. 5,5 km” */
  summary: string;
}

/** Wiersze wiadomości: nagłówek, po jednym wierszu na część („18:00–18:15 Rozgrzewka”), podsumowanie i opcjonalny link. */
export function outlineMessage(timeline: OutlineTimeline, labels: OutlineMessageLabels, url?: string): string {
  const lines: string[] = [labels.header];
  for (const r of timeline.rows) {
    const end = `${r.end}${r.endDayOffset > 0 ? ` ${labels.nextDay}` : ""}`;
    const text = r.kind === "main" ? `${labels.parts.main}: ${labels.mainText}` : labels.parts[r.kind];
    lines.push(`${r.start}–${end} ${text}`);
  }
  lines.push(labels.summary);
  if (url) lines.push(url);
  return lines.join("\n");
}
