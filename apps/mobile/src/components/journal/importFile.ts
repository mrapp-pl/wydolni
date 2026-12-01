import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { parseActivityFile } from "@wydolni/core/activity-import";
import { ActivityParseError, prepareImport } from "@wydolni/core/activity-model";
import type { ActivitiesRepo } from "@wydolni/data/activities";
import { loadShoesForJournal, shoeName, suggestShoeId, type Shoe } from "@wydolni/data/shoes";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { store } from "@/lib/data";
import { activityTitle, shortDate } from "./format";

export type ImportResult =
  | { kind: "added"; id: string; title: string; shoe: string | null }
  | { kind: "duplicate"; id: string; date: string }
  | { kind: "error"; message: string };

async function readBytes(asset: DocumentPicker.DocumentPickerAsset): Promise<Uint8Array> {
  // Web: przeglądarka daje obiekt File; telefon: kopia w katalogu cache aplikacji.
  if (asset.file) return new Uint8Array(await asset.file.arrayBuffer());
  const file = new File(asset.uri);
  try {
    return new Uint8Array(await file.arrayBuffer());
  } finally {
    // Plik źródłowy nie zostaje w urządzeniu — zapisujemy tylko wynik parsowania.
    try {
      file.delete();
    } catch {
      // brak kopii albo brak uprawnień — nic do sprzątania
    }
  }
}

/** Nowy trening dostaje od razu parę ostatnio używaną w tym sporcie (zmiana w szczegółach treningu). */
async function importAsset(repo: ActivitiesRepo, asset: DocumentPicker.DocumentPickerAsset, shoes: Shoe[] | null): Promise<ImportResult> {
  try {
    const parsed = parseActivityFile(asset.name, await readBytes(asset));
    const result = await repo.importActivity(prepareImport(parsed));
    if (result.status === "duplicate") return { kind: "duplicate", id: result.activity.id, date: shortDate(result.activity.local_date) };
    const added = result.activity;
    const shoeId = shoes ? suggestShoeId(shoes, await repo.list(), { sport: added.sport }, added.id) : null;
    if (shoeId) await repo.update(added.id, { shoe_id: shoeId });
    const shoe = shoes?.find((s) => s.id === shoeId);
    return { kind: "added", id: added.id, title: activityTitle(added), shoe: shoe ? shoeName(shoe) : null };
  } catch (error) {
    const code = error instanceof ActivityParseError ? error.code : "UNKNOWN";
    return { kind: "error", message: t(`journal.import.errors.${code}` as MessageKey) };
  }
}

/** Wybór plików FIT/GPX i import. Typ MIME „*\/*”, bo telefony różnie opisują .fit i .gpx — rozpoznaje je core. */
export async function pickAndImport(repo: ActivitiesRepo): Promise<ImportResult[] | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: "*/*", multiple: true, copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const shoes = await loadShoesForJournal(store);
  const results: ImportResult[] = [];
  for (const asset of picked.assets) results.push(await importAsset(repo, asset, shoes));
  return results;
}
