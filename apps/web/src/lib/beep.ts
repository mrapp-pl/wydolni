/** Wspólny sygnał dźwiękowy stoperów (Web Audio). Kontekst tworzymy dopiero po geście użytkownika. */

export interface AudioRef {
  current: AudioContext | null;
}

/** Tworzy (raz) i wznawia AudioContext; wołać z obsługi kliknięcia. Brak Web Audio = cicho nic. */
export function ensureAudio(ref: AudioRef): void {
  try {
    if (!ref.current && typeof AudioContext !== "undefined") ref.current = new AudioContext();
    void ref.current?.resume();
  } catch {
    /* dźwięk jest dodatkiem */
  }
}

/** Krótki sygnał o danej wysokości (Hz) i długości (ms); bez kontekstu nic nie robi. */
export function beep(ctx: AudioContext | null, freq: number, ms: number): void {
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.value = freq;
    gain.gain.value = 0.2;
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + ms / 1000);
  } catch {
    /* dźwięk jest dodatkiem */
  }
}
