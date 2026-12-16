// "Czym mierzysz?" on Połączenia (#2190): which import fits the user's device. One table for web and phone; each
// screen maps a source to its own card or link. Add a row when a new importer lands (Fitbit, Polar, Samsung…).

export const IMPORT_DEVICES = ["garmin", "apple", "otherWatch", "scale", "foodApp"] as const;
export type ImportDevice = (typeof IMPORT_DEVICES)[number];

/** Import paths that exist today (web and phone). */
export type ImportSource = "garminExport" | "appleExport" | "activityFiles" | "bodyCsv" | "foodCsv";

/** Device → where its data comes in, most useful first. */
export const DEVICE_SOURCES: Readonly<Record<ImportDevice, readonly ImportSource[]>> = {
  garmin: ["garminExport", "activityFiles"],
  apple: ["appleExport"],
  otherWatch: ["activityFiles", "bodyCsv"],
  scale: ["bodyCsv"],
  foodApp: ["foodCsv"],
};

export function isImportDevice(value: unknown): value is ImportDevice {
  return typeof value === "string" && (IMPORT_DEVICES as readonly string[]).includes(value);
}
