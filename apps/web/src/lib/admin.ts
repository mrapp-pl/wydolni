// Panel redakcji (faza 1): działa wyłącznie lokalnie — w `next dev` albo z ADMIN_LOCAL=true.
// Fail-closed: w zwykłym buildzie produkcyjnym trasy /admin zwracają 404, a akcje odmawiają.

import sourcesJson from "@wydolni/agents/sources.json";
import { checkDraft, type CheckReport } from "@wydolni/agents/check";
import { parsePost } from "@wydolni/agents/content";
import type { Fingerprint } from "@wydolni/agents/fingerprint";
import { inboxTitles, loadFingerprint } from "@wydolni/agents/repo";
import { parseSources, portalHosts } from "@wydolni/agents/sources";

export function isAdminEnabled(): boolean {
  return process.env.NODE_ENV === "development" || process.env.ADMIN_LOCAL === "true";
}

const portals = portalHosts(parseSources(sourcesJson));

/** Kontrola szkicu jak w CLI, ale offline: odciski źródeł tylko z content/.cache (bez pobierania). */
export function runCheck(text: string): CheckReport {
  const parsed = parsePost(text);
  const fingerprints = parsed.ok
    ? parsed.post.frontmatter.sources.flatMap((s): Fingerprint[] => {
        const fp = loadFingerprint(s.url);
        return fp ? [fp] : [];
      })
    : [];
  return checkDraft(text, { fingerprints, sourceTitles: inboxTitles(), portalHosts: portals });
}
