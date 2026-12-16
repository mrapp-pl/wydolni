// Coach replies the athlete has already seen — device only (not synced). The rule is in @wydolni/core (strength-reply.ts).
import AsyncStorage from "@react-native-async-storage/async-storage";
import { parseSeenReplies, type SeenReplies } from "@wydolni/core";

// `wydolni:` prefix: "Usuń wszystkie dane" removes every key with it (packages/data/src/account.ts).
const KEY = "wydolni:strengthSeenReplies";

export async function readSeenReplies(): Promise<SeenReplies> {
  try {
    return parseSeenReplies(await AsyncStorage.getItem(KEY));
  } catch {
    return {};
  }
}

export async function writeSeenReplies(seen: SeenReplies): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(seen));
  } catch {
    // The marker simply shows again next time.
  }
}
