// Service worker Wydolni: aplikacja otwiera się bez internetu (dane trybu lokalnego są w przeglądarce).
// Zasady (ostrożnie — żadnych odpowiedzi API ani danych z serwera w pamięci):
// - strony (nawigacja): najpierw sieć, kopia w pamięci na wypadek braku internetu lub zawieszonej sieci (> 4 s); bez kopii — strona /offline;
// - /_next/static (pliki z hashem w nazwie): z pamięci, a gdy ich nie ma — z sieci;
// - ikony i manifest: z pamięci z odświeżeniem w tle;
// - /api, /auth, /admin, zapytania RSC i inne domeny (Supabase, Open Food Facts): zawsze sieć, nigdy pamięć.
// Wylogowanie czyści pamięć (wiadomość "clear" albo caches.delete po stronie strony).

const VERSION = "wydolni-v2"; // v2: stare kopie mogły zawierać przekierowaną odpowiedź /app
const PAGES = `${VERSION}-pages`;
const STATIC = `${VERSION}-static`;
const OFFLINE_URL = "/offline";
const NEVER = /^\/(api|auth|admin)(\/|$)/;
const PRECACHE = [OFFLINE_URL, "/app", "/icon-192.png", "/manifest.webmanifest"];
// Limit kopii stron w pamięci telefonu: najstarsze wypadają (kolejność wpisów = kolejność zapisu); strony z PRECACHE zostają.
const MAX_PAGES = 50;
// Pliki /_next/static z poprzednich wdrożeń też nie mogą rosnąć bez końca: najstarsze wypadają po przekroczeniu limitu.
const MAX_STATIC = 150;
// Po tylu ms bez odpowiedzi sieci pokazujemy kopię strony z pamięci (jeśli jest).
const NETWORK_TIMEOUT_MS = 4000;

async function trimPages(cache) {
  const keys = await cache.keys();
  const keep = new Set(PRECACHE.map((p) => new URL(p, self.location.origin).href));
  const removable = keys.filter((k) => !keep.has(k.url));
  const excess = keys.length - MAX_PAGES;
  for (const k of removable.slice(0, Math.max(0, excess))) await cache.delete(k);
}

async function trimStatic(cache) {
  const keys = await cache.keys();
  const hashed = keys.filter((k) => new URL(k.url).pathname.startsWith("/_next/static/"));
  for (const k of hashed.slice(0, Math.max(0, hashed.length - MAX_STATIC))) await cache.delete(k);
}

// Zamiast cache.addAll: odpowiedź z przekierowaniem (np. /app → /logowanie przy braku sesji) nie trafia do pamięci —
// pokazywałaby logowanie pod adresem panelu, a Safari/iOS odrzuca takie odpowiedzi podane przez service worker.
async function precache(cache) {
  await Promise.all(
    PRECACHE.map(async (path) => {
      try {
        const response = await fetch(path);
        if (response.ok && !response.redirected) await cache.put(path, response);
      } catch {
        // brak sieci przy instalacji — strona dopisze się do pamięci przy pierwszej wizycie
      }
    }),
  );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(PAGES)
      .then((cache) => precache(cache))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Pierwsza wizyta: pliki strony ładują się, zanim service worker przejmie kontrolę, więc nie trafiły do pamięci.
// Strona podaje listę swoich plików i adres — dopisujemy brakujące (tylko ten sam adres, /_next/static, bez tras NEVER).
async function precacheVisit(data) {
  const origin = self.location.origin;
  const statics = await caches.open(STATIC);
  const assets = (Array.isArray(data.urls) ? data.urls : []).slice(0, 60).filter((raw) => {
    try {
      const u = new URL(raw);
      return u.origin === origin && u.pathname.startsWith("/_next/static/");
    } catch {
      return false;
    }
  });
  await Promise.all(
    assets.map(async (raw) => {
      try {
        if (await statics.match(raw)) return;
        const response = await fetch(raw);
        if (response.ok) await statics.put(raw, response);
      } catch {
        // sieć zniknęła — plik dopisze się przy następnej wizycie
      }
    }),
  );
  await trimStatic(statics);
  try {
    const page = new URL(data.page);
    if (page.origin !== origin || NEVER.test(page.pathname)) return;
    const pages = await caches.open(PAGES);
    if (await pages.match(page.href)) return;
    const response = await fetch(page.href);
    if (response.ok && response.type === "basic" && !response.redirected) await pages.put(page.href, response);
    await trimPages(pages);
  } catch {
    // brak sieci albo zły adres — pomijamy
  }
}

self.addEventListener("message", (event) => {
  if (event.data && typeof event.data === "object" && event.data.type === "precache-visit") event.waitUntil(precacheVisit(event.data));
  if (event.data === "clear") event.waitUntil(caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))));
});

function isRsc(request, url) {
  return request.headers.get("RSC") === "1" || request.headers.has("Next-Router-Prefetch") || url.searchParams.has("_rsc");
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || NEVER.test(url.pathname) || isRsc(request, url)) return;

  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.open(STATIC).then(async (cache) => {
        const hit = await cache.match(request);
        if (hit) return hit;
        const response = await fetch(request);
        if (response.ok) event.waitUntil(cache.put(request, response.clone()).then(() => trimStatic(cache)));
        return response;
      }),
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        const cache = await caches.open(PAGES);
        const network = fetch(request).then((response) => {
          if (response.ok && response.type === "basic" && !response.redirected) {
            const copy = response.clone();
            event.waitUntil(cache.put(request, copy).then(() => trimPages(cache)));
          }
          return response;
        });
        // Słabe łącze: gdy sieć milczy dłużej niż NETWORK_TIMEOUT_MS, a kopia strony jest w pamięci — pokaż kopię.
        // Odpowiedź z sieci nadal trafia do pamięci (kolejne wejście będzie świeże). Bez kopii czekamy na sieć.
        const cached = await cache.match(request, { ignoreSearch: true });
        try {
          if (!cached) return await network;
          const slow = new Promise((resolve) => setTimeout(() => resolve(cached), NETWORK_TIMEOUT_MS));
          network.catch(() => undefined);
          return await Promise.race([network, slow]);
        } catch {
          return cached ?? (await cache.match(OFFLINE_URL)) ?? Response.error();
        }
      })(),
    );
    return;
  }

  if (/\.(png|svg|ico|webmanifest)$/.test(url.pathname)) {
    event.respondWith(
      caches.open(STATIC).then(async (cache) => {
        const hit = await cache.match(request);
        const fresh = fetch(request)
          .then((response) => {
            if (response.ok) cache.put(request, response.clone());
            return response;
          })
          .catch(() => hit);
        return hit ?? fresh;
      }),
    );
  }
});
