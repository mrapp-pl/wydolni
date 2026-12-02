import { encodeCalcState } from "./calc-state";
import { resolveSiteUrl } from "./site";

/**
 * Gotowe wiadomości „Udostępnij” dla WhatsApp / SMS / e-mail. Wysyła użytkownik, nie my; tekst nie zawiera
 * danych identyfikujących osobę ani zdrowotnych — tylko własny podpis narzędzia i link.
 */
export type ShareChannel = "whatsapp" | "sms" | "email";

export type ShareMessage = {
  /** Treść wiadomości: zdanie + link (bez tematu). */
  readonly text: string;
  /** Temat — tylko dla e-maila, ale zwracamy zawsze. */
  readonly subject: string;
};

/** Zdanie wprowadzenia + link, np. „Mój wynik w kalkulatorze Wydolni: https://…”. */
export function shareMessage(intro: string, url: string): ShareMessage {
  const lead = intro.trim().replace(/[.:\s]+$/u, "");
  return { text: `${lead}: ${url}`, subject: lead };
}

/** Link otwierający aplikację wiadomości z gotowym tekstem; wszystko zakodowane (`encodeURIComponent`). */
export function shareChannelUrl(channel: ShareChannel, message: ShareMessage): string {
  switch (channel) {
    case "whatsapp":
      return `https://wa.me/?text=${encodeURIComponent(message.text)}`;
    case "sms":
      // `?&body=` działa na iOS i Androidzie.
      return `sms:?&body=${encodeURIComponent(message.text)}`;
    case "email":
      return `mailto:?subject=${encodeURIComponent(message.subject)}&body=${encodeURIComponent(message.text)}`;
  }
}

/**
 * Zdanie do udostępnienia strony „cel czasowy”, np. „Półmaraton w 1:50 = 5:13/km”. `goalName` to nazwa celu
 * (z treści strony), `pace` — średnie tempo z `raceTargetPlan` (już sformatowane przez `formatPace`). Bez danych osobowych.
 */
export function paceTargetShareIntro(goalName: string, pace: string): string {
  return `${goalName.trim()} = ${pace.trim()}/km`;
}

/** Kalkulatory, których wynik aplikacja mobilna może wysłać dalej. */
export const SHARE_CALC_SLUGS = {
  pace: "tempo-czas-dystans",
  predict: "prognoza-wyniku",
} as const;

export type MobileShareCalcId = keyof typeof SHARE_CALC_SLUGS;

/**
 * Adres kalkulatora na stronie z wpisanym stanem (`?unit=…&time=…`), do przycisku „Udostępnij” w aplikacji.
 * Pola domyślne i niepoprawne są pomijane (jak w `encodeCalcState`); bez pól → sam adres kalkulatora. Bez danych osobowych.
 */
export function calcShareUrl(
  id: MobileShareCalcId,
  state: Readonly<Record<string, string | undefined>>,
  siteOverride?: string | null,
): string {
  const query = encodeCalcState(id, state);
  return `${resolveSiteUrl(siteOverride)}/kalkulatory/${SHARE_CALC_SLUGS[id]}${query ? `?${query}` : ""}`;
}
export type SplitRowTable = "even" | "negative";

/**
 * Stały identyfikator wiersza tabeli podziału (kotwica `#…` w adresie), np. `km-10` albo `negatywny-km-21-1`.
 * Tylko `a-z`, cyfry i `-`; kropka dziesiętna → `-`. Dwie tabele na stronie mają różne prefiksy.
 */
export function splitRowAnchorId(table: SplitRowTable, distanceKm: number): string {
  const km = String(Math.round(distanceKm * 10000) / 10000).replace(".", "-");
  return table === "even" ? `km-${km}` : `negatywny-km-${km}`;
}

/** Adres strony z kotwicą wiersza; `pageUrl` bez ewentualnego `#…`. */
export function rowLinkUrl(pageUrl: string, anchorId: string): string {
  return `${pageUrl.split("#")[0]}#${anchorId}`;
}
