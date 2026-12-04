// CSV export of a pace band (split table) for spreadsheets and pacers.
// Polish Excel / LibreOffice: ";" separator, decimal comma, UTF-8 BOM (otherwise Polish letters break).

import { csvText } from "./activity-csv";
import { formatDistance, type PaceBandRow } from "./calculators";
import { formatDuration, formatPace } from "./time";

export const SPLITS_CSV_HEADER = ["dystans (km)", "międzyczas", "odcinek (km)", "tempo (min/km)"] as const;

const BOM = "﻿";

/**
 * CSV text for the rows of `paceBand`: one line per split point plus a header row.
 * Times and paces go through the shared helpers, so "4:60" never appears.
 * `header` lets callers pass translated column names (must have 4 entries).
 */
export function splitsToCsv(rows: readonly PaceBandRow[], header: readonly string[] = SPLITS_CSV_HEADER): string {
  const lines = [header.map(csvText).join(";")];
  for (const r of rows) {
    lines.push(
      [formatDistance(r.distanceKm, 2), formatDuration(r.elapsedSeconds), formatDistance(r.segmentKm, 2), formatPace(r.paceSecPerKm)].join(";"),
    );
  }
  return `${BOM}${lines.join("\r\n")}\r\n`;
}
