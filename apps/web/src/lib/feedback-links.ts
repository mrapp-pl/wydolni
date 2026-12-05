// Zgłaszanie pomysłów i błędów przez GitHub Issues — bez zbierania danych po naszej stronie.
// Linki nie niosą żadnych parametrów identyfikujących użytkownika (tylko nazwa szablonu).

export const ISSUES_NEW_URL = "https://github.com/mrapp-pl/wydolni/issues/new";

export const feedbackLinks = [
  { template: "pomysl", label: "site.feedback.idea", href: `${ISSUES_NEW_URL}?template=pomysl.yml` },
  { template: "blad", label: "site.feedback.bug", href: `${ISSUES_NEW_URL}?template=blad.yml` },
] as const;

/** Szablon „Dodaj start biegowy” (katalog startów, #166) — tylko publiczne dane o zawodach ze źródłem. */
export const RACE_SUGGEST_URL = `${ISSUES_NEW_URL}?template=start.yml`;

/**
 * Link „Termin się zmienił? Zgłoś poprawkę” na stronie startu (#1255). Podstawia tylko publiczne dane startu
 * (nazwę i adres jego strony) — nigdy danych użytkownika; nic nie jest wysyłane po naszej stronie.
 */
export function raceCorrectionUrl(race: { id: string; name: string }, title: string): string {
  const id = /^[a-z0-9-]{1,80}$/.test(race.id) ? race.id : "";
  const url = new URL(ISSUES_NEW_URL);
  url.searchParams.set("template", "popraw-start.yml");
  url.searchParams.set("title", title.replace("{name}", () => race.name).replace(/\s+/g, " ").slice(0, 120));
  if (id) url.searchParams.set("start", `https://www.wydolni.pl/starty/${id}`);
  return url.toString();
}

/** Szablon „Pomysł na kalkulator” (#1116) — bez parametrów użytkownika. */
export const CALC_SUGGEST_URL = `${ISSUES_NEW_URL}?template=kalkulator.yml`;

/** „Zgłoś brakujące hasło” w słowniku — szablon „Pomysł” z tytułem „Hasło: ”; poza tym nic nie jest podstawiane. */
/** Zgłoszenie biegu cyklicznego (#74) przez ogólny szablon „pomysł” — osobny szablon wymaga decyzji właściciela. */
export const RECURRING_SUGGEST_URL = `${ISSUES_NEW_URL}?${new URLSearchParams({ template: "pomysl.yml", title: "Bieg cykliczny: " }).toString()}`;

export const GLOSSARY_SUGGEST_URL = `${ISSUES_NEW_URL}?${new URLSearchParams({ template: "pomysl.yml", title: "Hasło: " }).toString()}`;

/** Maks. długość treści wstępnie wypełnionej w zgłoszeniu (adres URL musi zostać krótki). */
export const REPORT_BODY_MAX = 1500;

/**
 * Link „Wynik wygląda źle? Zgłoś” przy kalkulatorze. Podstawia wyłącznie ścieżkę strony i jej tytuł —
 * nigdy wartości pól (masa ciała, wiek, tętno itd.), zapytań ani identyfikatorów.
 */
export function calcReportUrl(path: string, title: string): string {
  const safePath = path.startsWith("/") && !path.includes("?") && !path.includes("#") ? path : "/";
  const url = new URL(ISSUES_NEW_URL);
  url.searchParams.set("template", "blad.yml");
  url.searchParams.set("title", `Błąd: ${title}`.slice(0, 120));
  url.searchParams.set("kroki", `Strona: https://www.wydolni.pl${safePath}\n`.slice(0, REPORT_BODY_MAX));
  return url.toString();
}

/** Najdłuższa fraza z wyszukiwarki, jaka trafia do adresu zgłoszenia. */
export const IDEA_PHRASE_MAX = 80;

/**
 * Link do szablonu „Pomysł” z frazą, której nikt nie znalazł (puste wyniki wyszukiwarki kalkulatorów).
 * Fraza jest przycięta do 80 znaków i zakodowana; link powstaje tylko w przeglądarce i działa dopiero po kliknięciu —
 * nic nie jest zapisywane ani wysyłane po naszej stronie. Pusta fraza → zwykły szablon.
 */
export function ideaUrlForPhrase(phrase: string, text: { title: string; problem: string }): string {
  const clean = [...phrase.replace(/\s+/g, " ").trim()].slice(0, IDEA_PHRASE_MAX).join("");
  if (!clean) return `${ISSUES_NEW_URL}?template=pomysl.yml`;
  const params = new URLSearchParams({
    template: "pomysl.yml",
    title: text.title.replace("{phrase}", () => clean),
    problem: text.problem.replace("{phrase}", () => clean),
  });
  return `${ISSUES_NEW_URL}?${params.toString()}`;
}

/**
 * Link „Popraw ten tekst” — szablon `popraw-tresc.yml` z adresem bieżącej strony. Podstawia wyłącznie ścieżkę
 * (bez zapytania i fragmentu) i tytuł; nic nie jest zapisywane po naszej stronie.
 */
export function fixTextUrl(path: string, title: string): string {
  const safePath = path.startsWith("/") && !path.startsWith("//") && !/[?#\s]/.test(path) ? path : "/";
  const url = new URL(ISSUES_NEW_URL);
  url.searchParams.set("template", "popraw-tresc.yml");
  url.searchParams.set("title", `Popraw tekst: ${title}`.replace(/\s+/g, " ").slice(0, 120));
  url.searchParams.set("strona", `https://www.wydolni.pl${safePath}`.slice(0, REPORT_BODY_MAX));
  return url.toString();
}

/**
 * Link „Zgłoś błąd na tej stronie” w stopce każdej strony publicznej: szablon `blad.yml` z adresem strony i jej tytułem.
 * Podstawia wyłącznie ścieżkę (bez zapytania i fragmentu) i tytuł — nigdy wartości pól ani identyfikatorów;
 * nic nie jest zapisywane po naszej stronie.
 */
export function pageReportUrl(path: string, title: string): string {
  const safePath = path.startsWith("/") && !path.startsWith("//") && !/[?#\s]/.test(path) ? path : "/";
  const clean = title.replace(/\s+/g, " ").trim();
  const url = new URL(ISSUES_NEW_URL);
  url.searchParams.set("template", "blad.yml");
  url.searchParams.set("title", [...`Błąd na stronie: ${clean}`].slice(0, 120).join(""));
  url.searchParams.set("kroki", `Strona: https://www.wydolni.pl${safePath}\n`.slice(0, REPORT_BODY_MAX));
  return url.toString();
}

const ID_SEGMENT = /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\d{3,}|[0-9a-f]{16,})$/i;

/** Ścieżka ekranu panelu bez zapytania, fragmentu i identyfikatorów (`/app/dziennik/<uuid>` → `/app/dziennik/…`). */
export function maskScreenPath(path: string): string {
  const bare = path.split(/[?#]/)[0] ?? "";
  if (!bare.startsWith("/") || bare.startsWith("//")) return "/";
  return bare
    .split("/")
    .map((seg) => (ID_SEGMENT.test(seg) ? "…" : seg.slice(0, 60)))
    .join("/")
    .slice(0, 200);
}

/**
 * Link „Zgłoś błąd na tym ekranie” z panelu. Do szablonu `blad.yml` trafia tylko zamaskowana ścieżka ekranu —
 * nigdy dane treningowe, zdrowotne ani e-mail.
 */
export function appReportUrl(path: string): string {
  const screen = maskScreenPath(path);
  const url = new URL(ISSUES_NEW_URL);
  url.searchParams.set("template", "blad.yml");
  url.searchParams.set("title", `Błąd: ekran ${screen}`.slice(0, 120));
  url.searchParams.set("kroki", `Ekran: ${screen}\n`.slice(0, REPORT_BODY_MAX));
  return url.toString();
}

/** Sekcje ze stronami treści, na których pokazujemy „Popraw ten tekst” (#989). */
export const CONTENT_SECTIONS = ["/poradniki", "/plany", "/slownik", "/blog", "/starty", "/katalog", "/bieganie"] as const;

/** Czy ścieżka to strona treści (sekcja lub jej podstrona) — nie narzędzie, formularz ani strona prawna. */
export function isContentPath(path: string): boolean {
  return CONTENT_SECTIONS.some((s) => path === s || path.startsWith(`${s}/`));
}
