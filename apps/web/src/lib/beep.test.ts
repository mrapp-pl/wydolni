import { afterEach, describe, expect, it, vi } from "vitest";
import { beep, ensureAudio, type AudioRef } from "./beep";

function stubAudio() {
  const osc = { frequency: { value: 0 }, connect: vi.fn(), start: vi.fn(), stop: vi.fn() };
  const gain = { gain: { value: 0 }, connect: vi.fn() };
  osc.connect.mockReturnValue(gain);
  gain.connect.mockReturnValue(undefined);
  const created: unknown[] = [];
  class FakeCtx {
    currentTime = 0;
    destination = {};
    resume = vi.fn(() => Promise.resolve());
    createOscillator = vi.fn(() => osc);
    createGain = vi.fn(() => gain);
    constructor() {
      created.push(this);
    }
  }
  vi.stubGlobal("AudioContext", FakeCtx);
  return { created, osc };
}

afterEach(() => vi.unstubAllGlobals());

describe("beep helpers", () => {
  it("ensureAudio creates the context once and resumes it", () => {
    const { created } = stubAudio();
    const ref: AudioRef = { current: null };
    ensureAudio(ref);
    ensureAudio(ref);
    expect(created).toHaveLength(1);
    expect(ref.current?.resume).toHaveBeenCalledTimes(2);
  });

  it("beep after a late ensureAudio creates an oscillator; without a context it does nothing", () => {
    const { osc } = stubAudio();
    const ref: AudioRef = { current: null };
    beep(ref.current, 880, 250);
    expect(osc.start).not.toHaveBeenCalled();
    ensureAudio(ref);
    beep(ref.current, 880, 250);
    expect(osc.start).toHaveBeenCalledTimes(1);
    expect(osc.frequency.value).toBe(880);
  });

  it("ensureAudio is a no-op without Web Audio support", () => {
    vi.stubGlobal("AudioContext", undefined);
    const ref: AudioRef = { current: null };
    expect(() => ensureAudio(ref)).not.toThrow();
    expect(ref.current).toBeNull();
  });
});
