// Najmniejsze teksty współdzielone z komponentami, które trafiają do paczki KAŻDEJ strony (np. Button).
// Osobny plik, żeby import przycisku nie ciągnął całego słownika `pl` do klienta (#962). `pl.common.loading` bierze stąd.
export const plShell = {
  loading: "Wczytywanie…",
} as const;
