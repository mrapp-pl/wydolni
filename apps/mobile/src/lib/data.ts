import AsyncStorage from "@react-native-async-storage/async-storage";
import type { KeyValueStore } from "@wydolni/data";
import { withRemote } from "@wydolni/data/remote";
import { supabaseRemote } from "@wydolni/data/supabase";
import { supabase } from "./supabase";

/**
 * Magazyn danych na telefonie (AsyncStorage ma kształt KeyValueStore). Bez kont — tryb lokalny; z kontami —
 * po zalogowaniu kolekcje czytają i zapisują Supabase, wylogowany użytkownik pracuje na danych z telefonu.
 */
export const store: KeyValueStore = withRemote(AsyncStorage, supabase ? supabaseRemote(supabase) : null);
