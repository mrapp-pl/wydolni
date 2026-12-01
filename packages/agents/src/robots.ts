// Minimalny parser robots.txt (RFC 9309): grupy User-agent, Allow/Disallow z * i $, najdłuższe dopasowanie wygrywa,
// przy remisie Allow. Do tego zasada redakcji: blokada botów AI = zastrzeżenie TDM (nie pobieramy).

export type RobotsRule = { allow: boolean; path: string };
export type RobotsGroup = { agents: string[]; rules: RobotsRule[] };

export function parseRobots(text: string): RobotsGroup[] {
  const groups: RobotsGroup[] = [];
  let current: RobotsGroup | null = null;
  let lastWasAgent = false;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    const match = /^([A-Za-z-]+)\s*:\s*(.*)$/.exec(line);
    if (!match) continue;
    const key = (match[1] ?? "").toLowerCase();
    const value = (match[2] ?? "").trim();
    if (key === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
    } else if ((key === "allow" || key === "disallow") && current) {
      lastWasAgent = false;
      if (value === "") continue; // „Disallow:” bez ścieżki = wszystko wolno
      current.rules.push({ allow: key === "allow", path: value });
    } else {
      lastWasAgent = false;
    }
  }
  return groups;
}

/** Reguły dla tokenu (dokładna nazwa produktu); `null`, gdy żadna grupa go nie wymienia. */
function rulesFor(groups: RobotsGroup[], token: string): RobotsRule[] | null {
  const lower = token.toLowerCase();
  const matching = groups.filter((g) => g.agents.includes(lower));
  return matching.length > 0 ? matching.flatMap((g) => g.rules) : null;
}

function patternToRegExp(path: string): RegExp {
  const anchored = path.endsWith("$");
  const body = (anchored ? path.slice(0, -1) : path)
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${body}${anchored ? "$" : ""}`);
}

/** Czy ścieżka (z zapytaniem) jest dozwolona przez reguły. */
export function isPathAllowed(rules: RobotsRule[], pathWithQuery: string): boolean {
  let best: RobotsRule | null = null;
  for (const rule of rules) {
    if (!patternToRegExp(rule.path).test(pathWithQuery)) continue;
    if (!best || rule.path.length > best.path.length || (rule.path.length === best.path.length && rule.allow)) {
      best = rule;
    }
  }
  return best ? best.allow : true;
}

export type RobotsVerdict = { allowed: boolean; reason?: string };

/**
 * Decyzja dla naszego bota: reguły dla `ourToken` (albo `*`) muszą pozwalać, a żaden z tokenów botów AI
 * wymienionych z nazwy nie może być zablokowany dla tej ścieżki (to traktujemy jako zastrzeżenie TDM).
 */
export function robotsVerdict(
  robotsText: string,
  pathWithQuery: string,
  ourToken: string,
  aiTokens: readonly string[],
): RobotsVerdict {
  const groups = parseRobots(robotsText);
  const own = rulesFor(groups, ourToken) ?? rulesFor(groups, "*") ?? [];
  if (!isPathAllowed(own, pathWithQuery)) return { allowed: false, reason: "robots.txt blokuje tę ścieżkę" };
  for (const token of aiTokens) {
    const rules = rulesFor(groups, token);
    if (rules && !isPathAllowed(rules, pathWithQuery)) {
      return { allowed: false, reason: `robots.txt blokuje boty AI (${token}) — traktujemy jako zastrzeżenie TDM` };
    }
  }
  return { allowed: true };
}
