# Running tracks directory

One track = one file `content/bieznie/<city-slug>/<id>.json` (the folder is the city, the file name is the id).
The format is checked by `packages/core/src/track-directory.ts` (unknown fields are errors); the page `/bieznie`
and its sitemap entry appear automatically once the first valid file is added.

```json
{
  "name": "Municipal Stadium",
  "lapM": 400,
  "surface": "synthetic",
  "access": "public",
  "lit": true,
  "source": { "label": "Official site of the facility", "url": "https://www.example.pl/" },
  "verifiedAt": null
}
```

Rules: `lapM` is one of 200, 250, 300, 333, 400; `surface` is `synthetic`, `cinder`, `grass` or `asphalt`; `access` is
`public`, `booking` or `club`. Only facts you can check at the official source (an https homepage, no sub-pages).
No ratings, prices, opening hours, e-mails, phone numbers or personal data. `verifiedAt` is `null` or the day of a manual check.
