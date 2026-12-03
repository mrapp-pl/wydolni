import type { Cue } from "@wydolni/core/cue-schedule";

/** Queues signals on the Web Audio clock, which keeps running when the tab is hidden or the phone is locked
 *  (timers driven by setInterval are throttled there). Returns a function that silences every signal that has not started yet. */
export function scheduleBeeps<P extends string>(
  ctx: AudioContext | null,
  cues: readonly Cue<P>[],
  sound: (cue: Cue<P>) => { freq: number; ms: number },
): () => void {
  if (!ctx) return () => {};
  const nodes: { osc: OscillatorNode; gain: GainNode; at: number }[] = [];
  try {
    for (const cue of cues) {
      const { freq, ms } = sound(cue);
      const at = ctx.currentTime + cue.inS;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      gain.gain.value = 0.2;
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + ms / 1000);
      nodes.push({ osc, gain, at });
    }
  } catch {
    /* sound is an extra */
  }
  return () => {
    for (const { osc, gain, at } of nodes) {
      // A signal that has already started (e.g. the final one when the workout ends) is left to finish.
      if (at <= ctx.currentTime) continue;
      try {
        osc.stop();
        osc.disconnect();
        gain.disconnect();
      } catch {
        /* already finished */
      }
    }
  };
}
