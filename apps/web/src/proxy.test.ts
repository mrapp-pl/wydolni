import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const supabaseConfig = vi.fn();
const panelRequiresLogin = vi.fn();
const getClaims = vi.fn();
vi.mock("@/lib/supabase/config", () => ({
  supabaseConfig: () => supabaseConfig(),
  panelRequiresLogin: () => panelRequiresLogin(),
}));
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getClaims: () => getClaims() } }),
}));

import { config, proxy } from "./proxy";

const request = (path: string) => new NextRequest(`https://wydolni.test${path}`);
const project = { url: "https://x.supabase.co", anonKey: "anon" };

describe("proxy (panel only for signed-in users)", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    supabaseConfig.mockReturnValue(project);
    panelRequiresLogin.mockReturnValue(true);
  });

  it("lets everything through when Supabase is not configured", async () => {
    supabaseConfig.mockReturnValue(null);
    const response = await proxy(request("/app/plan"));
    expect(response.headers.get("location")).toBeNull();
    expect(getClaims).not.toHaveBeenCalled();
  });

  it("lets everything through when the panel does not require login", async () => {
    panelRequiresLogin.mockReturnValue(false);
    const response = await proxy(request("/app/plan"));
    expect(response.headers.get("location")).toBeNull();
    expect(getClaims).not.toHaveBeenCalled();
  });

  it("lets a signed-in user through", async () => {
    getClaims.mockResolvedValue({ data: { claims: { sub: "user-1" } } });
    const response = await proxy(request("/app/plan"));
    expect(response.headers.get("location")).toBeNull();
  });

  it("redirects an anonymous visitor to /logowanie with the requested path", async () => {
    getClaims.mockResolvedValue({ data: null });
    const response = await proxy(request("/app/plan"));
    expect(response.status).toBe(307);
    const target = new URL(response.headers.get("location")!);
    expect(target.pathname).toBe("/logowanie");
    expect(target.searchParams.get("dalej")).toBe("/app/plan");
  });

  it("lets an anonymous visitor open a coach invite page (account is created there), but nothing below it", async () => {
    getClaims.mockResolvedValue({ data: null });
    expect((await proxy(request(`/app/zaproszenie/${"a".repeat(64)}`))).headers.get("location")).toBeNull();
    expect((await proxy(request("/app/zaproszenie/x/y"))).headers.get("location")).toContain("/logowanie");
    expect((await proxy(request("/app/zaproszenie"))).headers.get("location")).toContain("/logowanie");
  });

  it("treats claims without a subject, or a failing token check, as signed out (fail-closed)", async () => {
    getClaims.mockResolvedValue({ data: { claims: {} } });
    expect((await proxy(request("/app"))).headers.get("location")).toContain("/logowanie");
    getClaims.mockRejectedValue(new Error("network"));
    expect((await proxy(request("/app"))).headers.get("location")).toContain("/logowanie");
  });

  it("matches only /app and its subpaths", () => {
    expect(config.matcher).toEqual(["/app", "/app/:path*"]);
  });
});
