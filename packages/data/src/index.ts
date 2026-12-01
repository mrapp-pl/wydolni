// @wydolni/data — warstwa danych dla web i mobile.
// Teraz: tryb lokalny (dane w urządzeniu). Po założeniu projektu Supabase każda kolekcja
// dostanie adapter supabase-js o tym samym interfejsie (Collection<T>) — ekrany się nie zmienią.
export * from "./store";
export * from "./collection";

/** Id użytkownika w trybie lokalnym (bez konta). Zastąpi go auth.uid() z Supabase. */
export const LOCAL_USER_ID = "00000000-0000-4000-8000-000000000001";
