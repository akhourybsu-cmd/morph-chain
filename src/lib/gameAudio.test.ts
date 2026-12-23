import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { effectsVolume, isPreference, saveVolume } from "./preferences";

const wave = readFileSync(new URL("../assets/morph-effects.wav", import.meta.url));
beforeEach(() => { localStorage.clear(); vi.resetModules(); });
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

function device() {
  const sources: { start: ReturnType<typeof vi.fn>; stop: ReturnType<typeof vi.fn> }[] = [];
  const output = { value: 1, setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn() };
  const audio = {
    state: "running", currentTime: 1, destination: {}, decodeAudioData: vi.fn(async () => ({})),
    createGain: vi.fn(() => ({ gain: output, connect: vi.fn(), disconnect: vi.fn() })),
    createBufferSource: vi.fn(() => {
      const source = { start: vi.fn(), stop: vi.fn(), playbackRate: { value: 1 }, connect: vi.fn(), disconnect: vi.fn() };
      sources.push(source);
      return source;
    }),
  };
  const load = vi.fn(async () => new Response(new Uint8Array(wave)));
  vi.stubGlobal("window", { AudioContext: vi.fn(function () { return audio; }) });
  vi.stubGlobal("fetch", load);
  return { sources, output, audio, load };
}

describe("Shared sound bank", () => {
  it("keeps the clips within their mono PCM source, with faded ends and headroom", async () => {
    const { clips } = await import("./gameAudio");
    expect(wave.toString("ascii", 8, 12)).toBe("WAVE");
    expect(wave.readUInt16LE(22)).toBe(1);
    expect(wave.readUInt32LE(24)).toBe(24000);
    expect(wave.readUInt16LE(34)).toBe(16);
    let cursor = 44;
    for (const [start, length] of Object.values(clips)) {
      expect(cursor).toBe(44 + start * 48);
      const end = cursor + length * 48;
      expect(wave.readInt16LE(cursor)).toBe(0);
      let peak = 0;
      for (; cursor < end; cursor += 2) peak = Math.max(peak, Math.abs(wave.readInt16LE(cursor)));
      expect(wave.readInt16LE(end - 2)).toBe(0);
      expect(peak / 32768).toBeGreaterThan(.3);
      expect(peak / 32768).toBeLessThan(.5);
    }
    expect(cursor).toBe(wave.length);
  });

  it("decodes once and avoids a burst of sounds during a fast swipe", async () => {
    const { sources, audio, load } = device();
    const { effect } = await import("./gameAudio");
    const time = vi.spyOn(performance, "now").mockReturnValue(0);
    const tap = () => effect("glass", "touch", 1, .33);
    await Promise.all([tap(), tap(), tap()]);
    expect(sources).toHaveLength(1);
    time.mockReturnValue(45);
    await tap();
    expect(sources).toHaveLength(2);
    expect(sources[0].stop).toHaveBeenCalled();
    expect(sources[1].start).toHaveBeenCalledWith(1, .09, .13);
    expect(audio.decodeAudioData).toHaveBeenCalledOnce();
    expect(load).toHaveBeenCalledOnce();
  });

  it("does not replay a late tap after a move, a mute cycle or a long load", async () => {
    const { sources } = device();
    const { effect, setEffectsEnabled } = await import("./gameAudio");
    const time = vi.spyOn(performance, "now").mockReturnValue(0);
    const tap = () => effect("key", "touch", 1, .4);
    const stale = tap();
    time.mockReturnValue(400);
    await stale;
    expect(sources).toHaveLength(0);
    await Promise.all([tap(), effect("bloom", "move", 1, .7)]);
    expect(sources).toHaveLength(1);
    const waiting = effect("return", "move", 1, .5);
    setEffectsEnabled(false);
    setEffectsEnabled(true);
    await waiting;
    expect(sources[0].stop).toHaveBeenCalled();
    expect(sources).toHaveLength(1);
  });

  it("retains volume while muted and recovers after a failed download", async () => {
    const { sources, load, output } = device();
    const { effect, setEffectsEnabled, setEffectsVolume, preloadEffects } = await import("./gameAudio");
    expect(effectsVolume()).toBe(70);
    expect(isPreference("morph.volume")).toBe(true);
    setEffectsEnabled(false);
    setEffectsVolume(saveVolume(35));
    preloadEffects();
    expect(load).not.toHaveBeenCalled();
    expect(effectsVolume()).toBe(35);
    setEffectsEnabled(true);
    load.mockRejectedValueOnce(new Error("Offline"));
    const preview = () => effect("bloom", "move", 1, .7);
    await preview();
    expect(sources).toHaveLength(0);
    await preview();
    expect(sources).toHaveLength(1);
    setEffectsVolume(50);
    expect(output.setTargetAtTime).toHaveBeenCalledWith(.5, 1, .01);
    localStorage.setItem("morph.volume", "400");
    expect(effectsVolume()).toBe(70);
  });
});
