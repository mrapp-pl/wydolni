import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { parseActivityFile } from "@wydolni/core/activity-import";
import { planFileMerge } from "@wydolni/core/activity-merge";
import { ActivityParseError, prepareImport, type ParsedActivity } from "@wydolni/core/activity-model";
import type { ActivitiesRepo } from "@wydolni/data/activities";
import { loadShoesForJournal, shoeName, suggestShoeId, type Shoe } from "@wydolni/data/shoes";
import { t, type MessageKey } from "@wydolni/ui-tokens/i18n";
import { store } from "@/lib/data";
import { activityTitle, durationText, kmText, shortDate } from "./format";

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
async function saveParsed(repo: ActivitiesRepo, parsed: ParsedActivity, shoes: Shoe[] | null): Promise<ImportResult> {
  try {
    const result = await repo.importActivity(prepareImport(parsed));
    if (result.status === "duplicate") return { kind: "duplicate", id: result.activity.id, date: shortDate(result.activity.local_date) };
    const added = result.activity;
    const shoeId = shoes ? suggestShoeId(shoes, await repo.list(), { sport: added.sport }, added.id) : null;
    if (shoeId) await repo.update(added.id, { shoe_id: shoeId });
    const shoe = shoes?.find((s) => s.id === shoeId);
    return { kind: "added", id: added.id, title: activityTitle(added), shoe: shoe ? shoeName(shoe) : null };
  } catch (error) {
    return errorResult(error);
  }
}

function errorResult(error: unknown): ImportResult {
  const code = error instanceof ActivityParseError ? error.code : "UNKNOWN";
  return { kind: "error", message: t(`journal.import.errors.${code}` as MessageKey) };
}

async function importAsset(repo: ActivitiesRepo, asset: DocumentPicker.DocumentPickerAsset, shoes: Shoe[] | null): Promise<ImportResult> {
  try {
    return await saveParsed(repo, parseActivityFile(asset.name, await readBytes(asset)), shoes);
  } catch (error) {
    return errorResult(error);
  }
}

/** Podgląd przed zapisem: dystans i czas po połączeniu. */
export interface MergePreview {
  distance: string;
  time: string;
}

/** Pyta użytkownika, czy dwa pliki to jeden trening; `true` = połącz. Nic nie jest zapisane przed odpowiedzią. */
export type ConfirmMerge = (preview: MergePreview) => Promise<boolean>;

/**
 * Dokładnie dwa pliki: gdy pasują do jednego treningu (ten sam dzień i sport, jeden po drugim), pytamy o połączenie.
 * Odmowa → import osobno; nakładanie się plików → zdanie błędu i nic nie zapisujemy. Inaczej null (zwykły import).
 */
async function tryMergePair(
  repo: ActivitiesRepo,
  assets: DocumentPicker.DocumentPickerAsset[],
  shoes: Shoe[] | null,
  confirmMerge: ConfirmMerge,
): Promise<ImportResult[] | null> {
  let parsed: ParsedActivity[];
  try {
    parsed = [parseActivityFile(assets[0]!.name, await readBytes(assets[0]!)), parseActivityFile(assets[1]!.name, await readBytes(assets[1]!))];
  } catch (error) {
    return [errorResult(error)];
  }
  const plan = planFileMerge(parsed[0]!, parsed[1]!);
  if (plan.kind === "error") return [errorResult(new ActivityParseError(plan.code))];
  if (plan.kind === "offer" && (await confirmMerge({ distance: kmText(plan.distanceM) ?? "—", time: durationText(plan.durationS) ?? "—" }))) {
    return [await saveParsed(repo, plan.merged, shoes)];
  }
  return [await saveParsed(repo, parsed[0]!, shoes), await saveParsed(repo, parsed[1]!, shoes)];
}

/** Wybór plików FIT/GPX i import. Typ MIME „*\/*”, bo telefony różnie opisują .fit i .gpx — rozpoznaje je core. */
export async function pickAndImport(repo: ActivitiesRepo, confirmMerge?: ConfirmMerge): Promise<ImportResult[] | null> {
  const picked = await DocumentPicker.getDocumentAsync({ type: "*/*", multiple: true, copyToCacheDirectory: true });
  if (picked.canceled) return null;
  const shoes = await loadShoesForJournal(store);
  if (confirmMerge && picked.assets.length === 2) return tryMergePair(repo, picked.assets, shoes, confirmMerge);
  const results: ImportResult[] = [];
  for (const asset of picked.assets) results.push(await importAsset(repo, asset, shoes));
  return results;
}
