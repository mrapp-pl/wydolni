import AsyncStorage from "@react-native-async-storage/async-storage";
import type { KeyValueStore } from "@wydolni/data";
import { withRemote } from "@wydolni/data/remote";
import { supabaseRemote } from "@wydolni/data/supabase";
import { queuedRemote } from "@wydolni/data/sync-queue";
import { supabase } from "./supabase";
import { notifyDropped, notifyPending, registerSyncSource } from "./sync";

/**
 * Remote source with the offline write queue (#2154): a write made without signal is kept on the phone and sent
 * later (`flushSync` in ./sync). Without accounts the queue is never used.
 */
export const syncRemote = supabase
  ? queuedRemote(supabaseRemote(supabase), AsyncStorage, { onPendingChange: notifyPending, onDropped: (ops) => notifyDropped(ops.length) })
  : null;

registerSyncSource(async () => (syncRemote ? syncRemote.active() : null));

/**
 * Magazyn danych na telefonie (AsyncStorage ma kształt KeyValueStore). Bez kont — tryb lokalny; z kontami —
 * po zalogowaniu kolekcje czytają i zapisują Supabase, wylogowany użytkownik pracuje na danych z telefonu.
 */
export const store: KeyValueStore = withRemote(AsyncStorage, syncRemote);
