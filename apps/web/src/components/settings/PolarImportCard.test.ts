import { describe, expect, it } from "vitest";
import { parsePolarSessions } from "@wydolni/core/polar-flow";
import { zipStored } from "@wydolni/data/xlsx";
import { sessionFiles } from "./PolarImportCard";

const enc = new TextEncoder();
const session = (day: string) => enc.encode(JSON.stringify({ sport: "RUNNING", startTime: `${day}T07:00:00.000`, timeZoneOffset: 60, duration: "PT30M", distance: 5000 }));

/** An archive with three sessions; one byte of the middle one is changed, so its checksum no longer fits. */
function damagedZip(): Uint8Array<ArrayBuffer> {
  const zip = new Uint8Array(zipStored([
    ["export/training-session-1.json", session("2026-12-01")],
    ["export/training-session-2.json", session("2026-12-02")],
    ["export/training-session-3.json", session("2026-12-03")],
  ]));
  const at = new TextDecoder("latin1").decode(zip).indexOf("2026-12-02T07");
  zip[at] = "3".charCodeAt(0);
  return zip;
}

describe("Polar Flow archive (#2150)", () => {
  it("one damaged session is skipped and counted, the others are read", async () => {
    const { sessions, skipped } = parsePolarSessions(await sessionFiles([new File([damagedZip()], "polar.zip")]));
    expect(sessions.map((s) => s.day)).toEqual(["2026-12-01", "2026-12-03"]);
    expect(skipped).toEqual([{ name: "export/training-session-2.json", reason: "bad_json" }]);
  });

  it("a file that is not an archive at all is still refused", async () => {
    await expect(sessionFiles([new File([enc.encode("not a zip, only some text here")], "polar.zip")])).rejects.toThrow();
  });
});
