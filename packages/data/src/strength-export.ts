// Download of a strength program as .xlsx in the import layout (issue #2096). The file is built in the browser
// with the dependency-free writer in ./xlsx; nothing is sent anywhere.
import { strengthExportFileName, strengthProgramGrid, type ExportSession, type StrengthExportLabels } from "@wydolni/core/strength-export";
import type { LoadedProgram, LoadedSession } from "./strength";
import { buildXlsx, type Sheet } from "./xlsx";

const toExport = (s: LoadedSession): ExportSession => ({ week: s.session.week, label: s.session.label, items: s.items });

const WIDTHS = [28, 12, 7, 8, 8, 12, 12, 36, 16, 36, 30, 30];

/** Sheet of the program (first row = title; the grid below follows the import format). */
export function strengthExportSheet(loaded: LoadedProgram, labels: StrengthExportLabels): Sheet | null {
  const rows = strengthProgramGrid(loaded.sessions.map(toExport), loaded.accessory.map(toExport), labels);
  if (rows.length === 0) return null;
  const title = loaded.program.title.trim();
  return {
    name: "Plan",
    columns: WIDTHS.map((width, i) => ({ header: i === 0 ? title : "", width })),
    rows,
  };
}

/** File name and bytes, or null when the program has no exercises yet. */
export function buildStrengthExport(loaded: LoadedProgram, labels: StrengthExportLabels): { fileName: string; bytes: Uint8Array } | null {
  const sheet = strengthExportSheet(loaded, labels);
  if (sheet === null) return null;
  return { fileName: strengthExportFileName(loaded.program.title), bytes: buildXlsx([sheet]) };
}
