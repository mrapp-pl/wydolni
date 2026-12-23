// Sleep, resting heart rate, HRV and weight files from the whole Garmin export: the user picks the ZIP that came by
// e-mail, without unpacking it. Only those JSON files are read, slice by slice, in the browser.

import { decodeUtf8 } from "@wydolni/core/activity-import";
import { readZipEntries, readZipEntry } from "@wydolni/core/activity-zip";
import { classifyGarminFile } from "@wydolni/core/health-import-preview";
import { MAX_ARCHIVE_ENTRIES, browserInflateRaw, type PickedFile } from "../journal/batch-import";

const MAX_JSON_BYTES = 64 * 1024 * 1024;

export async function garminTextsFromZip(file: PickedFile, inflate = browserInflateRaw): Promise<{ name: string; text: string }[]> {
  const entries = (await readZipEntries(file, MAX_ARCHIVE_ENTRIES)).filter((e) => !e.isDirectory && classifyGarminFile(e.name) !== null);
  const texts: { name: string; text: string }[] = [];
  for (const entry of entries) texts.push({ name: entry.name, text: decodeUtf8(await readZipEntry(file, entry, inflate, MAX_JSON_BYTES)) });
  return texts;
}
