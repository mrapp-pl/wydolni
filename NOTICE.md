# Notice

Copyright (C) 2026 mrAPP s.c. and Wydolni contributors.

Wydolni is free software: you can redistribute it and/or modify it under the terms of the GNU Affero General Public
License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later
version, with the additional permissions below. It is distributed in the hope that it will be useful, but WITHOUT
ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
[GNU Affero General Public License](LICENSE) for more details.

If you run a modified version of Wydolni as a network service, you must offer its users the complete source code of
your version (AGPL-3.0, section 13).

## Additional permissions (AGPL-3.0, section 7)

> **Draft for the owners' approval and a lawyer's review.**

1. **Proprietary device SDKs.** As a special exception, you may combine Wydolni with the Garmin FIT SDK
   (`@garmin/fitsdk`) and with other software development kits provided by device or platform vendors for reading
   training files or health data (for example Apple HealthKit and Google Health Connect libraries), and convey the
   combination, without the terms of this License applying to those SDKs. You must still follow the SDK vendor's own
   licence, and this License still applies to all other parts of the combination.
2. **App stores.** As a special exception, you may convey Wydolni in object code form through app stores (such as the
   Apple App Store and Google Play) whose terms of use add restrictions, provided that the Corresponding Source is
   available to the recipients under this License.

You may remove these additional permissions from your own modified version (section 7). Contributions to this
repository are accepted under the same licence and the same additional permissions (see CONTRIBUTING.md).

## Name and logo

The licence covers the code, not the brand. The name **Wydolni**, the Wydolni logo, mark, badges and app icons
(`docs/design/logo/`, `apps/web/public/`, `apps/mobile/assets/images/`) are not licensed for use in other products,
forks or services, or in any way that suggests a product is made or endorsed by Wydolni. A fork must use a different
name and logo.

## Third-party components

These parts are not ours and keep their own licences.

| Component | Used for | Licence |
|---|---|---|
| npm dependencies (`pnpm-lock.yaml`) | web, mobile, tooling | each package's own licence (`pnpm licenses list`) |
| Garmin FIT SDK (`@garmin/fitsdk`) | reading `.fit` files on the server | Garmin FIT Protocol License Agreement — installed from npm, not included in this repository |
| USDA FoodData Central, SR Legacy (2018-04) | generic food values in `packages/core/src/generic-foods.data.ts` | public domain (CC0 1.0) |
| Open Food Facts | product search at runtime (no data stored in this repository) | Open Database License (ODbL); attribution shown in the app |
| Figtree font | web and mobile UI | SIL Open Font License 1.1 |
| Material Symbols | mobile icons | Apache License 2.0 |
| libvips (via `sharp`) | image processing during the web build | LGPL-3.0 (dynamically linked, installed from npm) |
| Routes contributed by runners (`content/trasy/`) | route catalogue | CC BY 4.0, as stated in each file |

Third-party APIs (Garmin Connect, Strava and others) are used under their developer terms. API keys and secrets are
never stored in this repository.
