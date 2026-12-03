import { describe, expect, it, vi } from "vitest";
import { scheduleBeeps } from "./schedule-beeps";

function fakeCtx(now: number) {
  const oscs: { frequency: { value: number }; start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn>; connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }[] = [];
  const ctx = {
    currentTime: now,
    destination: {},
    createGain: () => ({ gain: { value: 0 }, connect: vi.fn(), disconnect: vi.fn() }),
    createOscillator: () => {
      const o = { frequency: { value: 0 }, start: vi.fn(), stop: vi.fn(), connect: vi.fn(), disconnect: vi.fn() };
      o.connect.mockImplementation((g: unknown) => ({ connect: vi.fn(), g }));
      oscs.push(o);
      return o;
    },
  };
  return { ctx: ctx as unknown as AudioContext, oscs };
}

const cues = [
  { inS: 5, phase: "run" as const, rep: 1, done: false },
  { inS: 20, phase: null, rep: 0, done: true },
];
const sound = (c: { done: boolean }) => (c.done ? { freq: 440, ms: 600 } : { freq: 880, ms: 250 });

describe("scheduleBeeps", () => {
  it("schedules every cue at currentTime + offset on the audio clock", () => {
    const { ctx, oscs } = fakeCtx(100);
    scheduleBeeps(ctx, cues, sound);
    expect(oscs).toHaveLength(2);
    expect(oscs[0]!.start).toHaveBeenCalledWith(105);
    expect(oscs[0]!.stop).toHaveBeenCalledWith(105.25);
    expect(oscs[0]!.frequency.value).toBe(880);
    expect(oscs[1]!.start).toHaveBeenCalledWith(120);
    expect(oscs[1]!.stop).toHaveBeenCalledWith(120.6);
  });

  it("cancel stops every queued signal and tolerates errors", () => {
    const { ctx, oscs } = fakeCtx(0);
    const cancel = scheduleBeeps(ctx, cues, sound);
    oscs[1]!.stop.mockImplementationOnce(() => {
      throw new Error("InvalidStateError");
    });
    expect(() => cancel()).not.toThrow();
    expect(oscs[0]!.stop).toHaveBeenLastCalledWith();
    expect(oscs[1]!.disconnect).not.toHaveBeenCalled();
  });

  it("cancel leaves a signal that already started to finish", () => {
    const { ctx, oscs } = fakeCtx(0);
    const cancel = scheduleBeeps(ctx, cues, sound);
    (ctx as unknown as { currentTime: number }).currentTime = 6;
    cancel();
    expect(oscs[0]!.stop).toHaveBeenCalledTimes(1);
    expect(oscs[1]!.stop).toHaveBeenCalledTimes(2);
  });

  it("without a context it does nothing", () => {
    expect(() => scheduleBeeps(null, cues, sound)()).not.toThrow();
  });
});
