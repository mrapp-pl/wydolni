import { afterEach, describe, expect, it, vi } from "vitest";
import { ActivityParseError } from "@wydolni/core/activity-model";
import { ConnectionError, RateLimitedError } from "./batch-import";
import { parseFile } from "./parse-file";

const fit = { name: "dir/a.fit", bytes: Uint8Array.from([14, 16, 0, 0, 0, 0, 0, 0, 0x2e, 0x46, 0x49, 0x54, 0, 0, 0, 0]) };
const answer = (make: () => Response | Promise<Response>) => vi.stubGlobal("fetch", async () => make());
const failure = () => parseFile(fit).then(() => null, (e: unknown) => e);

afterEach(() => vi.unstubAllGlobals());

describe("parseFile: answers of the FIT route", () => {
  it("tells a busy server, a lost connection and a bad file apart", async () => {
    answer(() => new Response("{}", { status: 429, headers: { "Retry-After": "7" } }));
    expect(await failure()).toBeInstanceOf(RateLimitedError);
    answer(() => new Response("<html>", { status: 502 }));
    expect(await failure()).toBeInstanceOf(ConnectionError);
    answer(() => new Response("<html>not json", { status: 200 }));
    expect(await failure()).toBeInstanceOf(ConnectionError);
    answer(() => Promise.reject(new TypeError("Failed to fetch")));
    expect(await failure()).toBeInstanceOf(ConnectionError);
    answer(() => new Response(JSON.stringify({ error: "CORRUPT" }), { status: 422 }));
    expect(await failure()).toMatchObject({ name: "ActivityParseError", code: "CORRUPT" });
  });

  it("a workout too big for the server is named as such, not retried", async () => {
    answer(() => new Response("Request Entity Too Large", { status: 413 }));
    expect(await failure()).toMatchObject({ code: "SERVER_TOO_BIG" });
    answer(() => new Response("x", { status: 500, headers: { "x-vercel-error": "FUNCTION_RESPONSE_PAYLOAD_TOO_LARGE" } }));
    const error = await failure();
    expect(error).toBeInstanceOf(ActivityParseError);
    expect(error).toMatchObject({ code: "SERVER_TOO_BIG" });
  });
});
