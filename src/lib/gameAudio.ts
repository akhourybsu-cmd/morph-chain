// Both games share a single output. Muting silences a celebration immediately,
// including notes that were already scheduled when the setting changed.
let enabled = true;
let context: AudioContext | undefined;
let output: GainNode | undefined;

export function setEffectsEnabled(on: boolean) {
  enabled = on;
  if (output) output.gain.value = on ? 1 : 0;
}

export function getAudioContext(): AudioContext | null {
  if (!enabled) return null;
  try {
    if (!context || context.state === "closed") {
      const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Audio) return null;
      const next = new Audio();
      const master = next.createGain();
      master.connect(next.destination);
      context = next;
      output = master;
    }
    if (context.state === "suspended") void context.resume().catch(() => {});
    return context;
  } catch {
    // Audio may be unavailable in restricted browsers. Keep the board playable.
    return null;
  }
}

export function connectEffect(gain: GainNode) {
  if (enabled && output && gain.context === output.context) gain.connect(output);
}
