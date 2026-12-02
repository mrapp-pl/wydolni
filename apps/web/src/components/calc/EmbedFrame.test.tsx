import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EmbedFrame } from "./EmbedFrame";

describe("EmbedFrame", () => {
  it("renders children unchanged and adds no markup of its own", () => {
    expect(renderToStaticMarkup(<EmbedFrame theme="dark"><p>x</p></EmbedFrame>)).toBe("<p>x</p>");
  });
});
