import { beforeEach, describe, expect, it, vi } from "vitest";
import { backspace, chooseTile, clearInput, enterLetter, type ChainInput } from "./chain/input";
import { crossedTiles, traceTile } from "./grid/trace";
import { roundClock } from "./roundClock";
import { getAudioContext, connectEffect, setEffectsEnabled } from "./gameAudio";
import { shareUrl } from "./links";
import { changePreference, preferences } from "./preferences";
import { nextResetTime } from "./dateUtils";
import { loadSettings } from "./storage";
import { advanceChain, askForHelp, nextHint, openChain, undoChain } from "./chain/round";
import { puzzleForDay } from "./gameLogic";

describe("Chain editing", () => {
  function edit(input: ChainInput, pos: number, c: string, word = "COLD") {
    const ready = word.length === 5;
    return enterLetter(chooseTile(input, pos, word, ready), c, word, ready);
  }

  it("undoes the tapped tile while keyboard input erases its last letter", () => {
    const tapped = edit(clearInput, 2, "R");
    expect(tapped.draft).toBe("CORD");
    expect(backspace(tapped, "COLD")).toEqual(clearInput);
    const typed = [..."CORD"].reduce((d, c) => enterLetter(d, c, "COLD", false), clearInput);
    expect(backspace(typed, "COLD").draft).toBe("COR");
    expect(edit(tapped, 0, "B").draft).toBe("BOLD");
    expect(backspace(chooseTile(tapped, 1, "COLD", false), "COLD")).toEqual(tapped);
  });

  it("keeps both positions editable and undoes them in reverse order without spending a swap", () => {
    const first = edit(clearInput, 4, "R", "POSES");
    const second = edit(first, 2, "W", "POSES");
    expect(second.draft).toBe("POWER");
    expect(backspace(second, "POSES")).toEqual(first);
    expect(edit(second, 4, "S", "POSES").draft).toBe("POWES");
    expect(edit(second, 0, "B", "POSES").draft).toBe("BOWES");
    expect(edit(first, 4, "S", "POSES")).toEqual(clearInput);
  });
});

describe("Grid touch gestures", () => {
  const center = (index: number) => ({ x: index % 5 + .5, y: Math.floor(index / 5) + .5 });
  const swipe = (a: number, b: number) => crossedTiles(center(a), center(b));
  it("interpolates dropped touch samples, including long diagonals in either direction", () => {
    expect(swipe(0, 4)).toEqual([0, 1, 2, 3, 4]);
    expect(swipe(24, 0)).toEqual([24, 18, 12, 6, 0]);
    expect(swipe(4, 20)).toEqual([4, 8, 12, 16, 20]);
    expect(swipe(3, 23)).toEqual([3, 8, 13, 18, 23]);
    expect(crossedTiles({ x: .5, y: .5 }, { x: 4.59, y: 4.47 })).toEqual([0, 6, 12, 18, 24]);
  });
  it("allows swiping back and tapping to shorten, but never duplicates a tile or bridges a tap", () => {
    const path = swipe(0, 4).reduce<number[]>((p, i) => traceTile(p, i, true), []);
    expect(swipe(4, 1).reduce((p, i) => traceTile(p, i, true), path)).toEqual([0, 1]);
    expect(traceTile(path, 2, false)).toEqual([0, 1, 2]);
    expect(traceTile(path, 2, true)).toBe(path);
    expect(traceTile(path, 20, false)).toBe(path);
    expect(traceTile(path, 4, false)).toEqual([0, 1, 2, 3]);
  });
});

describe("Timing and sharing", () => {
  it("leaves time to read the lesson, then keeps the clock running after undo and resume", () => {
    const clock = roundClock({ startTime: 50 }, 0);
    expect(clock.stamp()).toEqual({});
    expect(clock.touch(5000)).toBe(5000);
    expect(clock.touch(8000)).toBe(5000);
    expect(roundClock(clock.stamp(), 0).touch(12000)).toBe(5000);
    expect(roundClock({ startTime: 100 }, 3).touch(5000)).toBe(100);
    expect(roundClock({ startTime: 100, hintsUsed: 1 }, 0).touch(5000)).toBe(100);
  });

  it("shares public addresses without a local app URL or any answer", () => {
    expect(shareUrl("chain", 5)).toBe("https://morph-games.lovable.app/chain?length=5");
    expect(shareUrl("chain", 4)).toBe("https://morph-games.lovable.app/chain");
    expect(shareUrl("grid")).toBe("https://morph-games.lovable.app/grid");
  });
});
describe("Daily play and preferences", () => {
  beforeEach(() => localStorage.clear());

  it("migrates accessibility and sound, persists explicit choices and ignores stale or corrupt settings", () => {
    expect(preferences()).toEqual({ dark: false, sound: true, cues: false, reduce: false });
    localStorage.setItem("morph-chain-settings", JSON.stringify({ soundEnabled: false }));
    localStorage.setItem("morphchain_settings", JSON.stringify({ hardMode: "false", colorblindMode: true }));
    expect(preferences()).toMatchObject({ sound: false, cues: true });
    expect(loadSettings().hardMode).toBe(false);
    changePreference("sound", true);
    changePreference("dark", true);
    changePreference("cues", false);
    changePreference("reduce", true);
    expect(preferences()).toEqual({ dark: true, sound: true, cues: false, reduce: true });
    localStorage.setItem("morph.dark", '"false"');
    localStorage.setItem("morph.sound", "{");
    expect(preferences()).toEqual({ dark: false, sound: false, cues: false, reduce: true });
  });

  it("remembers the start before the first submitted move without mixing boards or days", () => {
    const today = { day: "2026-12-22", board: "chain4" } as const;
    expect(roundClock({}, 0, today).stamp()).toEqual({});
    const otherTab = roundClock({}, 0, today);
    roundClock({}, 0, today).touch(500);
    expect(otherTab.touch(900)).toBe(500);
    expect(roundClock({}, 0, today).touch(1200)).toBe(500);
    expect(roundClock({}, 0, { ...today, board: "grid" }).touch(1300)).toBe(1300);
    expect(roundClock({}, 0).touch(1400)).toBe(1400);
    expect(roundClock({}, 0, { ...today, day: "2026-12-23" }).touch(1500)).toBe(1500);
  });

  it("keeps Hard mode locked after a nudge or undo, including a restored board with zero moves", () => {
    const puzzle = puzzleForDay(5, "2026-12-22");
    const start = openChain(puzzle, true);
    const nudge = askForHelp(puzzle, start, false);
    expect(openChain(puzzle, false, nudge)).toMatchObject({ modeLocked: true, hard: true, hintsUsed: 1 });
    const move = advanceChain(puzzle, start, nextHint(puzzle, start)!)!;
    expect(openChain(puzzle, false, undoChain(move))).toMatchObject({ moves: [], modeLocked: true, hard: true });
    expect(openChain(puzzle, false).modeLocked).toBeFalsy();
  });

  it("uses Eastern midnight through spring and fall clock changes", () => {
    expect(new Date(nextResetTime("2027-03-14")).toISOString()).toBe("2027-03-15T04:00:00.000Z");
    expect(new Date(nextResetTime("2027-11-07")).toISOString()).toBe("2027-11-08T05:00:00.000Z");
    expect(nextResetTime("2027-03-14") - nextResetTime("2027-03-13")).toBe(23 * 3600000);
    expect(nextResetTime("2027-11-07") - nextResetTime("2027-11-06")).toBe(25 * 3600000);
  });
});
describe("Sound effects", () => {
  it("respects mute on both new and already playing sounds and tolerates blocked audio", () => {
    const master = { gain: { value: 1 }, connect: vi.fn(), context: {} };
    const audio = { createGain: () => master, state: "running" };
    const effect = { context: master.context, connect: vi.fn() };
    const constructor = vi.fn(function () { return audio; });
    try {
      vi.stubGlobal("window", { AudioContext: class { constructor() { throw Error("Unavailable"); } } });
      expect(getAudioContext()).toBeNull();
      vi.stubGlobal("window", { AudioContext: constructor });
      setEffectsEnabled(false);
      expect(getAudioContext()).toBeNull();
      expect(constructor).not.toHaveBeenCalled();
      setEffectsEnabled(true);
      expect(getAudioContext()).toBe(audio);
      connectEffect(effect as unknown as GainNode);
      expect(effect.connect).toHaveBeenCalledWith(master);
      setEffectsEnabled(false);
      expect(master.gain.value).toBe(0);
      connectEffect(effect as unknown as GainNode);
      expect(effect.connect).toHaveBeenCalledTimes(1);
      setEffectsEnabled(true);
      expect(master.gain.value).toBe(1);
      expect(getAudioContext()).toBe(audio);
      expect(constructor).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
      setEffectsEnabled(true);
    }
  });
});
