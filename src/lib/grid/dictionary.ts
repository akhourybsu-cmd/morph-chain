// Grid needs long words. Keep the full list out of the home and Chain bundles.
let words: Set<string> | undefined;
let pending: Promise<void> | undefined;

export function installDictionary(text: string) {
  const list = text.toUpperCase().split(/\r?\n/).filter(word => /^[A-Z]{4,}$/.test(word));
  if (list.length < 150000 || !list.includes("PUZZLE") || !list.includes("LETTERS")) {
    throw new Error("Incomplete Grid word list");
  }
  words = new Set(list);
}

export async function loadDictionary() {
  if (words) return;
  if (!pending) {
    pending = fetch("/dict/twl06.txt").then(response => {
      if (!response.ok) throw new Error("Grid dictionary unavailable");
      return response.text();
    }).then(installDictionary).finally(() => { pending = undefined; });
  }
  return pending;
}

export const isDictionaryLoaded = () => !!words;
export const isValidWord = (word: string) => words?.has(word.toUpperCase()) ?? false;
