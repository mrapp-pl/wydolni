/**
 * Fallback `<Suspense>` rezerwujący miejsce na narzędzie czytające parametry z adresu (`useSearchParams`).
 * Serwer wysyła tylko pustą kartę; bez rezerwacji całość pod narzędziem „skacze” po hydratacji (CLS 0,3–0,5).
 * Wysokość = zmierzona wysokość narzędzia w stanie domyślnym (telefon / od `sm`); dłuższy wynik rośnie poniżej
 * linii widoku, więc nie przesuwa widocznych elementów.
 */
export const TOOL_SPACE = {
  runWalkDay: "min-h-[931px] sm:min-h-[811px]",
  runWalkTimer: "min-h-[374px] sm:min-h-[322px]",
  intervalTimer: "min-h-[436px] sm:min-h-[362px]",
  metronome: "min-h-[300px] sm:min-h-[260px]",
  groupSession: "min-h-[2130px] sm:min-h-[1332px]",
  outline: "min-h-[1100px] sm:min-h-[700px]",
  startCard: "min-h-[436px] sm:min-h-[262px]",
  challenge: "min-h-[2310px] sm:min-h-[986px]",
  progression: "min-h-[451px] sm:min-h-[336px]",
  goalPlan: "min-h-[736px] sm:min-h-[712px]",
} as const;

export function ToolSpace({ size }: { size: keyof typeof TOOL_SPACE }) {
  return <div aria-hidden="true" className={TOOL_SPACE[size]} />;
}
