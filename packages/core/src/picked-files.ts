// Which picked files to read on the phone (issue #2135 review): a Google Takeout ZIP can be over 1 GB, and reading a
// file means holding all of it in memory as text, so sizes are checked before anything is read. Pure.

export interface PickLimits {
  /** per-file limit in bytes; a file of unknown size is not read when a limit is set */
  maxFileBytes?: number;
  /** limit on all picked files together; files past it are not read */
  maxTotalBytes?: number;
  /** ZIP archives are not opened on the phone */
  refuseZip?: boolean;
}

export type PickDecision = "read" | "too_big" | "zip";

/** One decision per picked file, in order. */
export function planPickedFiles(files: ReadonlyArray<{ name: string; size: number | null }>, limits: PickLimits = {}): PickDecision[] {
  let total = 0;
  return files.map((f) => {
    if (limits.refuseZip && /\.zip$/i.test(f.name.trim())) return "zip";
    if (limits.maxFileBytes !== undefined && (f.size === null || f.size > limits.maxFileBytes)) return "too_big";
    if (limits.maxTotalBytes !== undefined && f.size !== null && total + f.size > limits.maxTotalBytes) return "too_big";
    total += f.size ?? 0;
    return "read";
  });
}
