// "Recently used" calculators on the phone: ids only, kept on the device (AsyncStorage), never sent anywhere.
import AsyncStorage from "@react-native-async-storage/async-storage";
import { isMobileCalcId, type MobileCalcId } from "./registry";

const KEY = "wydolni.calc.recent";
const MAX = 4;

export function parseRecentIds(raw: string | null): MobileCalcId[] {
  if (!raw) return [];
  try {
    const value: unknown = JSON.parse(raw);
    return Array.isArray(value) ? value.filter(isMobileCalcId).slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function withRecent(current: readonly MobileCalcId[], id: MobileCalcId): MobileCalcId[] {
  return [id, ...current.filter((x) => x !== id)].slice(0, MAX);
}

export async function readRecent(): Promise<MobileCalcId[]> {
  try {
    return parseRecentIds(await AsyncStorage.getItem(KEY));
  } catch {
    return [];
  }
}

export async function recordRecent(id: MobileCalcId): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(withRecent(await readRecent(), id)));
  } catch {
    /* storage unavailable: nothing to remember */
  }
}
