import { fixTextUrl } from "@/lib/feedback-links";

/**
 * Link „Popraw ten tekst” — otwiera szablon zgłoszenia z adresem strony. Bez danych użytkownika.
 * Teksty przychodzą z propsów (z serwera): plik jest importowany z komponentu klienckiego w układzie, więc nie może
 * ciągnąć słownika tłumaczeń do paczki każdej strony publicznej (#962).
 */
export function FixTextLink({
  path,
  title,
  label,
  newTab,
  className = "",
}: {
  path: string;
  title: string;
  label: string;
  newTab: string;
  className?: string;
}) {
  return (
    <a
      href={fixTextUrl(path, title)}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex min-h-11 items-center text-sm text-muted hover:text-ink hover:underline ${className}`.trim()}
    >
      {label}
      <span className="sr-only"> {newTab}</span>
    </a>
  );
}
