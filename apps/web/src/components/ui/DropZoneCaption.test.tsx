import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Caption } from "./Caption";
import { DropZone } from "./DropZone";

describe("DropZone", () => {
  it("is a dashed control-radius box, accent while dragging", () => {
    const idle = renderToStaticMarkup(<DropZone dragging={false} onDragActive={() => {}} onFiles={() => {}}>x</DropZone>);
    expect(idle).toContain("border-dashed");
    expect(idle).toContain("border-line");
    expect(idle).not.toContain("bg-accent-soft");
    const over = renderToStaticMarkup(<DropZone dragging onDragActive={() => {}} onFiles={() => {}}>x</DropZone>);
    expect(over).toContain("border-accent bg-accent-soft");
  });
  it("supports a stronger resting border and extra classes", () => {
    const html = renderToStaticMarkup(
      <DropZone dragging={false} emphasis="muted" className="justify-between" onDragActive={() => {}} onFiles={() => {}}>x</DropZone>,
    );
    expect(html).toContain("border-muted/50");
    expect(html).toContain("justify-between");
    expect(html).toContain("px-4 py-3");
  });
  it("compact tightens padding without conflicting classes", () => {
    const html = renderToStaticMarkup(<DropZone dragging={false} compact onDragActive={() => {}} onFiles={() => {}}>x</DropZone>);
    expect(html).toContain("px-3 py-2");
    expect(html).not.toContain("px-4");
  });
});

describe("Caption", () => {
  it("renders the muted 12 px label role on the chosen element", () => {
    expect(renderToStaticMarkup(<Caption>Tempo</Caption>)).toBe('<span class="text-xs font-medium text-muted">Tempo</span>');
    expect(renderToStaticMarkup(<Caption as="dt" className="truncate">Tempo</Caption>)).toContain('<dt class="text-xs font-medium text-muted truncate">');
  });
});
