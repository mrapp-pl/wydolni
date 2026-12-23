"use client";

import { useCallback, useState } from "react";
import { parseBlock, type StrengthBlock } from "@wydolni/core/strength-blocks";

const KEY = "wydolni.strength.blocks";

/** Blocks saved on this device (no account sync, no migration). Unreadable entries are dropped, never thrown. */
export function readBlocks(): StrengthBlock[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw === null) return [];
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return [];
    const out: StrengthBlock[] = [];
    for (const item of list) {
      const parsed = parseBlock(item);
      if (parsed.ok) out.push(parsed.block);
    }
    return out;
  } catch {
    return [];
  }
}

function writeBlocks(blocks: readonly StrengthBlock[]): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(blocks));
  } catch {
    // Storage blocked or full: the blocks stay in memory for this visit.
  }
}

export function useStrengthBlocks(): { blocks: StrengthBlock[]; save: (next: StrengthBlock[]) => void } {
  const [blocks, setBlocks] = useState<StrengthBlock[]>(() => (typeof window === "undefined" ? [] : readBlocks()));
  const save = useCallback((next: StrengthBlock[]) => {
    setBlocks(next);
    writeBlocks(next);
  }, []);
  return { blocks, save };
}
