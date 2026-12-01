import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/(public)/rejestracja/actions", () => ({ register: async () => ({ status: "idle" }) }));
vi.mock("react", async (orig) => {
  const actual = await orig<typeof import("react")>();
  return {
    ...actual,
    useActionState: () => [{ status: "error", errors: { password: true }, email: "ania@example.com" }, () => {}, false],
  };
});

import { RegisterForm } from "./RegisterForm";

describe("RegisterForm po błędzie", () => {
  it("zachowuje e-mail, a hasło i rok urodzenia zostają puste", () => {
    const html = renderToStaticMarkup(<RegisterForm />);
    expect(html).toContain('value="ania@example.com"');
    expect(html).not.toMatch(/name="password"[^>]*value=/);
    expect(html).not.toMatch(/name="birthYear"[^>]*value=/);
    expect(html).toContain('aria-invalid="true"');
  });
});
