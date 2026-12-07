import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";

export interface PickedText {
  name: string;
  text: string;
  failed: boolean;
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
export async function pickGarminTexts(): Promise<PickedText[] | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: "*/*", multiple: true, copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const out: PickedText[] = [];
  for (const asset of picked.assets) {
    try {
      out.push({ name: asset.name, text: await readText(asset), failed: false });
    } catch {
      out.push({ name: asset.name, text: "", failed: true });
    }
  }
  return out;
}
