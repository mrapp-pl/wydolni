import type { WydolniClient } from "@wydolni/data/supabase";

// Wspólna pamięć klienta Supabase dla `client.ts` (synchroniczny) i `client-lazy.ts` (doładowywany) —
// w przeglądarce ma być jeden klient, bo dwa współdzielą sesję i ostrzegają o podwójnym GoTrue.
let shared: WydolniClient | null = null;

export const sharedClient = (): WydolniClient | null => shared;
export const rememberClient = (client: WydolniClient): WydolniClient => (shared = client);
