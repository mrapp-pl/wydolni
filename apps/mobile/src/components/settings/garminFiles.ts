import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { planPickedFiles, type PickLimits } from "@wydolni/core/picked-files";

export interface PickedText {
  name: string;
  text: string;
  failed: boolean;
  /** why the file was not read: too big for the phone, or an archive the phone does not open */
  skipped?: "too_big" | "zip";
}

/** Removes the picker's cache copy of a file we did not read. */
function dropCopy(asset: DocumentPicker.DocumentPickerAsset): void {
  if (asset.file) return;
  try {
    new File(asset.uri).delete();
  } catch {
    // nothing to clean up
  }
}

async function readText(asset: DocumentPicker.DocumentPickerAsset): Promise<string> {
  // Web: przeglądarka daje obiekt File; telefon: kopia w katalogu cache aplikacji.
  if (asset.file) return asset.file.text();
  const file = new File(asset.uri);
  try {
    return await file.text();
  } finally {
    // Plik źródłowy nie zostaje w urządzeniu — zapisujemy tylko wynik parsowania.
    try {
      file.delete();
    } catch {
      // brak kopii albo brak uprawnień — nic do sprzątania
    }
  }
}

/** Wybór wielu plików JSON z eksportu Garmin. Typ MIME „*\/*”, bo telefony różnie opisują .json; rozpoznaje je core. Anulowanie = null. */
export async function pickGarminTexts(limits: PickLimits = {}): Promise<PickedText[] | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: "*/*", multiple: true, copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const out: PickedText[] = [];
  // The size is checked before reading: the whole file would otherwise be held in memory as text.
  const plan = planPickedFiles(picked.assets.map((a) => ({ name: a.name, size: a.size ?? null })), limits);
  for (const [i, asset] of picked.assets.entries()) {
    const decision = plan[i] ?? "read";
    if (decision !== "read") {
      dropCopy(asset);
      out.push({ name: asset.name, text: "", failed: true, skipped: decision });
      continue;
    }
    try {
      out.push({ name: asset.name, text: await readText(asset), failed: false });
    } catch {
      out.push({ name: asset.name, text: "", failed: true });
    }
  }
  return out;
}

/** Wybór jednego pliku tekstowego (np. CSV). Typ MIME „*\/*”, bo telefony różnie opisują .csv. Anulowanie = null. */
export async function pickTextFile(): Promise<{ name: string; text: string; size: number | null } | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: "*/*", multiple: false, copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const asset = picked.assets[0];
  if (!asset) return null;
  const size = asset.size ?? null;
  // Przy zbyt dużym pliku nie czytamy zawartości; wywołujący pokaże komunikat.
  const text = size !== null && size > 2_000_000 ? "" : await readText(asset);
  return { name: asset.name, text, size };
}
