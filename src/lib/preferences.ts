import { readLocal, saveLocal } from "./records";
import { loadSettings } from "./storage";

const keys = {
  dark: "morph.dark",
  sound: "morph.sound",
  reduce: "morph.reduceMotion",
  cues: "morph.tileCues",
};

export type Preference = keyof typeof keys;
export type Preferences = Record<Preference, boolean>;
const volumeKey = "morph.volume";
export const isPreference = (key: string | null) => !key || key === volumeKey || Object.values(keys).includes(key);

export function effectsVolume() {
  const value = readLocal<number>(volumeKey);
  return Number.isInteger(value) && value >= 5 && value <= 100 ? value : 70;
}

export function saveVolume(value: number) {
  if (Number.isFinite(value)) saveLocal(volumeKey, Math.min(100, Math.max(5, Math.round(value))));
  return effectsVolume();
}

function flag(value: unknown, fallback: boolean) {
  return typeof value === "boolean" ? value : fallback;
}

export function preferences(): Preferences {
  const legacy = readLocal<{ soundEnabled?: unknown }>("morph-chain-settings");
  return {
    dark: flag(readLocal(keys.dark), false),
    sound: flag(readLocal(keys.sound), flag(legacy?.soundEnabled, true)),
    reduce: flag(readLocal(keys.reduce), false),
    cues: flag(readLocal(keys.cues), loadSettings().colorblindMode === true),
  };
}

// Write only the changed setting so a second tab can't overwrite newer choices.
export function changePreference(key: Preference, value: boolean) {
  saveLocal(keys[key], value);
  return preferences();
}
