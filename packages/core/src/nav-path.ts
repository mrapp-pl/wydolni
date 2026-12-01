/** Czy `pathname` to adres `href` albo jego podstrona (po segmentach: „/blog” nie obejmuje „/blogi”). */
export function isCurrentPath(pathname: string, href: string, options: { exact?: boolean } = {}): boolean {
  const path = normalize(pathname);
  const target = normalize(href);
  if (path === target) return true;
  if (options.exact) return false;
  return path.startsWith(`${target}/`);
}

function normalize(value: string): string {
  const clean = value.split(/[?#]/)[0] ?? "";
  return clean.length > 1 && clean.endsWith("/") ? clean.slice(0, -1) : clean;
}
