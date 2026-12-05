// Udostępnienie obrazu PNG z przeglądarki: arkusz udostępniania systemu, a gdy go nie ma — pobranie pliku.
// Nic nie wychodzi z urządzenia bez świadomego kliknięcia użytkownika. Wspólne dla kart „Twój rok” i „Mój tydzień”.

import { downloadBlob } from "@/lib/download";

export type ShareOutcome = "shared" | "downloaded" | "cancelled" | "failed";

/** `download` = true pomija arkusz udostępniania. „failed” oznacza, że udostępnienie się nie udało, ale plik pobrano. */
export async function shareImageFile(blob: Blob, filename: string, title: string, download: boolean): Promise<ShareOutcome> {
  const file = new File([blob], filename, { type: "image/png" });
  if (!download && typeof navigator.canShare === "function" && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return "shared";
    } catch (e) {
      // anulowanie udostępniania — bez komunikatu; inny błąd — pobranie pliku jako zapas
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
      downloadBlob(blob, filename);
      return "failed";
    }
  }
  downloadBlob(blob, filename);
  return "downloaded";
}
