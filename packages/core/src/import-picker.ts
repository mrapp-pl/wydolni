// "Czym mierzysz?" on Połączenia (#2190): which import fits the user's device or app. One table for web and phone;
// each screen maps a source to its own card or link. Only imports that exist today — add a row when a new one lands.

export const IMPORT_DEVICES = ["garmin", "strava", "apple", "samsung", "ouraWithings", "fitbit", "scale", "foodApp", "otherWatch"] as const;
export type ImportDevice = (typeof IMPORT_DEVICES)[number];

/** `activityFiles`: workouts from FIT/GPX/TCX files or a whole Garmin/Strava archive, in the journal. */
export type ImportSource = "activityFiles" | "garminExport" | "appleExport" | "fitbitExport" | "bodyCsv" | "foodCsv";

/** Device → where its data comes in on the web panel, in the order of the steps shown to the user. */
export const DEVICE_SOURCES: Readonly<Record<ImportDevice, readonly ImportSource[]>> = {
  garmin: ["activityFiles", "garminExport"],
  strava: ["activityFiles"],
  apple: ["appleExport"],
  samsung: ["bodyCsv"],
  fitbit: ["fitbitExport"],
  ouraWithings: ["bodyCsv"],
  otherWatch: ["activityFiles", "bodyCsv"],
  scale: ["bodyCsv"],
  foodApp: ["foodCsv"],
};

/** Imports that only the web panel has; the phone explains that instead of showing a button. */
export const WEB_ONLY_SOURCES: readonly ImportSource[] = ["appleExport"];

export function phoneSources(device: ImportDevice): ImportSource[] {
  return DEVICE_SOURCES[device].filter((s) => !WEB_ONLY_SOURCES.includes(s));
}

/** Devices whose steps differ on the phone (no ZIP archives, no .fit files, no Apple Health import there). */
export const PHONE_STEPS = ["garmin", "strava", "apple", "fitbit", "otherWatch", "foodApp"] as const satisfies readonly ImportDevice[];
export type PhoneStepsDevice = (typeof PHONE_STEPS)[number];

export function hasPhoneSteps(device: ImportDevice): device is PhoneStepsDevice {
  return (PHONE_STEPS as readonly ImportDevice[]).includes(device);
}
