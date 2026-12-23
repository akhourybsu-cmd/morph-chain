// Browser preferences stay on the device. Guest keys retain their original
// names. Each account has its own progress, clocks, practice and offline queue.
const temporary = new Map<string, string | null>();
let readBlocked = false;
let owner = "";
let scratch: Map<string, string> | undefined;
let onWrite: ((key: string, value: string) => void) | undefined;

export function playerKey(key: string) {
  const shared = ["morph.dark", "morph.sound", "morph.reduceMotion", "morph.tileCues", "morph.volume",
    "morphchain_settings", "morph-chain-settings"];
  return owner && !shared.includes(key) ? "morph.p." + owner + "." + key : key;
}

export function setPlayerScope(id: string, changed?: typeof onWrite) {
  owner = id;
  onWrite = changed;
}

// Rebuild a player's counters synchronously using exactly the gameplay
// functions. A failed import must never leave half-built totals on disk.
export function withProgress<T>(data: Map<string,string>, work: () => T) {
  const previous = scratch;
  scratch = data;
  try { return work(); }
  finally { scratch = previous; }
}

export const localData = {
  getItem(key: string) {
    if (scratch) return scratch.get(key) ?? null;
    const k = playerKey(key);
    if (temporary.has(k)) return temporary.get(k);
    try {
      const item = localStorage.getItem(k);
      readBlocked = false;
      return item;
    } catch { readBlocked = true; return null; }
  },
  setItem(key: string, value: string) {
    if (scratch) { scratch.set(key, value); return; }
    const k = playerKey(key);
    try {
      localStorage.setItem(k, value);
      temporary.delete(k);
    } catch { temporary.set(k, value); }
    onWrite?.(key, value);
  },
  removeItem(key: string) {
    if (scratch) { scratch.delete(key); return; }
    const k = playerKey(key);
    try {
      localStorage.removeItem(k);
      temporary.delete(k);
    } catch { temporary.set(k, null); }
  },
  isTemporary: () => readBlocked || temporary.size > 0,
};
