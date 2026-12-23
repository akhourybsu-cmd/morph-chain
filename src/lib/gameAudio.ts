import file from "@/assets/morph-effects.wav";

// A mono, 24 kHz recording with faded boundaries. Keep offsets in milliseconds
// so every gesture can use the same decoded buffer, even without a network.
export const clips = {
  key: [0, 90],
  glass: [90, 130],
  return: [220, 370],
  bloom: [590, 410],
} as const;
type Clip = keyof typeof clips;
type Group = "touch" | "move" | "result";

let enabled = true;
let volume = 1;
let context: AudioContext | undefined;
let output: GainNode | undefined;
let recording: Promise<ArrayBuffer> | undefined;
let decoded: Promise<AudioBuffer> | undefined;
let generation = 0;
let lastTouch = -Infinity;
const voices = new Map<Group, { source: AudioBufferSourceNode; level: GainNode }>();

function loadRecording() {
  recording ??= fetch(file).then(response => {
    if (!response.ok) throw new Error("Effects unavailable");
    return response.arrayBuffer();
  }).catch(error => {
    recording = undefined;
    throw error;
  });
  return recording;
}

// Warm the asset without creating an AudioContext until a player interacts.
export function preloadEffects() {
  if (enabled) void loadRecording().catch(() => {});
}

export function setEffectsEnabled(on: boolean) {
  enabled = on;
  if (output) {
    output.gain.cancelScheduledValues?.(context!.currentTime);
    output.gain.value = on ? volume : 0;
  }
  if (!on) {
    generation++;
    voices.forEach(({ source }) => {
      try { source.stop(); } catch { /* Device closed while muting. */ }
    });
    voices.clear();
    lastTouch = -Infinity;
  }
}

export function setEffectsVolume(percent: number) {
  if (!Number.isFinite(percent)) return;
  volume = Math.min(100, Math.max(0, percent)) / 100;
  if (output && enabled) output.gain.setTargetAtTime(volume, context!.currentTime, .01);
}

export function getAudioContext(): AudioContext | null {
  if (!enabled) return null;
  try {
    if (!context || context.state === "closed") {
      const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!Audio) return null;
      const next = new Audio({ latencyHint: "interactive" });
      const master = next.createGain();
      master.gain.value = volume;
      master.connect(next.destination);
      context = next;
      output = master;
      lastTouch = -Infinity;
      voices.clear();
    }
    if (context.state === "suspended" || String(context.state) === "interrupted") void context.resume().catch(() => {});
    return context;
  } catch {
    // A blocked audio device must never interrupt a move.
    return null;
  }
}

export function connectEffect(gain: GainNode) {
  if (enabled && output && gain.context === output.context) gain.connect(output);
}

// Keep only the latest request per group during initial decode. If a player
// muted, left the tab or completed a word, never play a backlog of tile taps.
const latest = new Map<Group, number>();
let serial = 0;
export async function effect(clip: Clip, group: Group, rate: number, gain: number) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const tick = performance.now();
  if (group === "touch") {
    if (tick - lastTouch < 28) return;
    lastTouch = tick;
  } else latest.delete("touch");
  const ticket = ++serial;
  latest.set(group, ticket);
  const epoch = generation;
  try {
    decoded ??= loadRecording().then(bytes => ctx.decodeAudioData(bytes.slice(0))).catch(error => {
      decoded = undefined;
      throw error;
    });
    const buffer = await decoded;
    if (ctx.state === "suspended") await ctx.resume();
    if (!enabled || ctx !== context || epoch !== generation || latest.get(group) !== ticket ||
        (typeof document !== "undefined" && document.hidden) || performance.now() - tick > 300 || ctx.state !== "running") return;
    const now = ctx.currentTime;
    const prior = voices.get(group);
    if (prior) {
      prior.level.gain.setTargetAtTime(0, now, .003);
      prior.source.stop(now + .015);
    }
    const source = ctx.createBufferSource();
    const level = ctx.createGain();
    source.buffer = buffer;
    source.playbackRate.value = rate;
    level.gain.value = gain;
    source.connect(level);
    connectEffect(level);
    const [offset, duration] = clips[clip];
    source.onended = () => {
      source.disconnect();
      level.disconnect();
      if (voices.get(group)?.source === source) voices.delete(group);
    };
    source.start(now, offset / 1000, duration / 1000);
    voices.set(group, { source, level });
  } catch {
    // If the clip or audio hardware is unavailable, gameplay still proceeds.
  }
}

export const hintSound = () => void effect("glass", "move", 1.23, .42);
export const previewSound = () => void effect("bloom", "move", 1, .75);
export const undoSound = () => void effect("key", "touch", .71, .58);
