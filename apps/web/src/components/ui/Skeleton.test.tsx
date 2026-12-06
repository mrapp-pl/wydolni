import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PanelSkeleton, SkeletonBlock, SkeletonCard } from "./Skeleton";

describe("Skeleton", () => {
  it("blocks are decorative and respect reduced motion", () => {
    const html = renderToStaticMarkup(<SkeletonBlock className="h-8" />);
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain("motion-reduce:animate-none");
  });
  it("card renders the requested number of row bars", () => {
    const html = renderToStaticMarkup(<SkeletonCard rows={3} />);
    expect(html.match(/h-4 /g)).toHaveLength(3);
  });
  it("panel skeleton is one busy live region with a single label", () => {
    for (const variant of ["cards", "list", "calendar", "form"] as const) {
      const html = renderToStaticMarkup(<PanelSkeleton variant={variant} />);
      expect(html.match(/role="status"/g)).toHaveLength(1);
      expect(html).toContain('aria-busy="true"');
      expect(html).toContain("sr-only");
      expect(html).toContain(`data-skeleton="${variant}"`);
    }
  });
  it("calendar variant draws two weeks of day cells", () => {
    const html = renderToStaticMarkup(<PanelSkeleton variant="calendar" />);
    expect(html.match(/h-14/g)).toHaveLength(14);
  });
});
