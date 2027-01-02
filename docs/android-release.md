# Wersja testowa na Androida (Google Play)

Aplikację buduje GitHub (`.github/workflows/android.yml`), a plik do Google Play wgrywa właściciel.
Klucz do podpisywania leży wyłącznie w ustawieniach GitHuba — nigdy w repozytorium ani w rozmowie.

## Jednorazowo: klucz i ustawienia

1. Utwórz klucz w terminalu (Mac, Linux, [Google Cloud Shell](https://shell.cloud.google.com) albo Git Bash na Windows).
   Polecenie dwa razy zapyta o hasło: wymyśl długie i zapisz je w menedżerze haseł.

   ```bash
   mkdir -p ~/wydolni-klucz && cd ~/wydolni-klucz
   openssl req -x509 -newkey rsa:4096 -nodes -days 10950 -subj "/CN=Wydolni" -keyout key.pem -out cert.pem
   openssl pkcs12 -export -name upload -inkey key.pem -in cert.pem -out upload.p12 && rm key.pem
   openssl base64 -A -in upload.p12 -out upload.txt
   ```

2. Zachowaj kopię `upload.p12` w bezpiecznym miejscu (np. w menedżerze haseł).
3. GitHub → repozytorium → **Settings → Environments → New environment**, nazwa `android-release`:
   - **Required reviewers**: właściciel (każde wydanie wymaga wtedy kliknięcia zgody),
   - **Deployment branches**: tylko `main`,
   - **Environment secrets**: `ANDROID_KEYSTORE_BASE64` (cała treść `upload.txt`) i `ANDROID_KEYSTORE_PASSWORD` (hasło),
   - **Environment variables**: `EXPO_PUBLIC_SUPABASE_URL` i `EXPO_PUBLIC_SUPABASE_ANON_KEY` — te same wartości co
     `NEXT_PUBLIC_SUPABASE_URL` i klucz publiczny w Vercelu. Nigdy `service_role`.
4. Usuń `upload.txt` z komputera.
5. Supabase → **Authentication → URL Configuration → Redirect URLs**: dodaj `wydolni://auth/callback**`
   (link logowania i zmiana hasła wracają wtedy do aplikacji; logowanie hasłem działa bez tego).

## Każda wersja

1. GitHub → **Actions → Android → Run workflow** (gałąź `main`) i zatwierdź wydanie.
2. Po zielonym wyniku pobierz `wydolni-android-<numer>` i rozpakuj plik `.aab`.
3. Konsola Play → aplikacja → **Testowanie → Testy wewnętrzne → Utwórz nową wersję** → wgraj plik `.aab`.
   Przy pierwszej wersji zostaw włączone podpisywanie przez Google Play. Dzięki temu zgubiony klucz da się wymienić.
4. W zakładce **Testerzy** dodaj adresy Google osób testujących i wyślij im link z tej strony.

Nazwa pakietu to `app.wydolni`. Po pierwszym wgraniu nie da się jej zmienić.

## Co sprawdza automat

Zmiana w konfiguracji aplikacji buduje ją jednorazowym kluczem, instaluje na wirtualnym telefonie i otwiera główne
ekrany (`scripts/android-smoke.sh`). Wynik ze zrzutami: artefakt `android-smoke`. Bez kont i bez danych użytkowników.

## Przed publikacją dla wszystkich

Ostateczny regulamin i polityka prywatności, otwarcie rejestracji, formularze „Bezpieczeństwo danych”
i „Aplikacje zdrowotne” w Konsoli Play — każde z nich to decyzja właściciela.
