import { describe, expect, it } from "vitest";
import {
  dismissInstallNudge,
  installMode,
  isIosDevice,
  parseInstallNudge,
  recordInstallNudgeUse,
  shouldShowInstallNudge,
} from "./pwa-install";

describe("isIosDevice", () => {
  it("rozpoznaje iPhone i iPad", () => {
    expect(isIosDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBe(true);
    expect(isIosDevice("Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X)")).toBe(true);
  });
  it("iPadOS jako Mac wymaga ekranu dotykowego", () => {
    const mac = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)";
    expect(isIosDevice(mac, 5)).toBe(true);
    expect(isIosDevice(mac, 0)).toBe(false);
  });
  it("Android i Windows to nie iOS", () => {
    expect(isIosDevice("Mozilla/5.0 (Linux; Android 14; Pixel 8)")).toBe(false);
    expect(isIosDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe(false);
  });
});

describe("installMode", () => {
  it("w trybie standalone karta jest ukryta", () => {
    expect(installMode({ standalone: true, hasPrompt: true, ios: true })).toBe("hidden");
  });
  it("natywne okno ma pierwszeństwo", () => {
    expect(installMode({ standalone: false, hasPrompt: true, ios: false })).toBe("prompt");
  });
  it("iOS dostaje instrukcję, reszta nic", () => {
    expect(installMode({ standalone: false, hasPrompt: false, ios: true })).toBe("ios");
    expect(installMode({ standalone: false, hasPrompt: false, ios: false })).toBe("hidden");
  });
});

describe("zachęta do instalacji", () => {
  it("pojawia się dopiero po drugim użyciu", () => {
    let state = parseInstallNudge(null);
    expect(shouldShowInstallNudge(state)).toBe(false);
    state = recordInstallNudgeUse(state);
    expect(shouldShowInstallNudge(state)).toBe(false);
    state = recordInstallNudgeUse(state);
    expect(shouldShowInstallNudge(state)).toBe(true);
  });
  it("po odrzuceniu nie wraca, także po kolejnych użyciach i odczycie z zapisu", () => {
    let state = dismissInstallNudge(recordInstallNudgeUse(recordInstallNudgeUse(parseInstallNudge(null))));
    expect(shouldShowInstallNudge(state)).toBe(false);
    state = recordInstallNudgeUse(parseInstallNudge(JSON.stringify(state)));
    expect(shouldShowInstallNudge(state)).toBe(false);
  });
  it("zepsuty zapis daje stan początkowy", () => {
    for (const raw of ["{", "null", "[]", '{"uses":"x","dismissed":1}', '{"uses":-4}']) {
      expect(parseInstallNudge(raw)).toEqual({ uses: 0, dismissed: false });
    }
  });
});
