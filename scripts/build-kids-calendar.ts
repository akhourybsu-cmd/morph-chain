// Run with vite-node scripts/build-kids-calendar.ts. The published order is
// part of local saves. Give future editions a new start date before rebuilding.
import { writeFileSync } from "node:fs";
import { buildTrails } from "../src/lib/kids/trails";
import { clues, stickerPages, type Word } from "../src/lib/kids/words";

// Cycle through the five themes. Each group of 60 includes every sticker.
const goals = stickerPages[0].words.flatMap((_, n) => stickerPages.map((page) => page.words[n]));
const pathsTo = buildTrails(Object.keys(clues) as Word[]);
const packs = goals.map((goal, offset) => {
  const nearby = new Set(
    goals.filter((_, i) => {
      const days = Math.abs(i - offset);
      return days > 0 && Math.min(days, goals.length - days) < 7;
    }),
  );
  const paths = pathsTo(goal).filter((path) => !path.some((word) => nearby.has(word)));
  return { offset, goal, paths };
});
// Place stickers with the fewest routes first. This keeps e.g. WEB from
// getting blocked by routes for other, much more connected stickers.
packs.sort((a, b) => a.paths.length - b.paths.length);
const used = new Set<string>();
const opener: Word[] = ["CAT", "HAT", "HOT", "DOT", "DOG"];

function build(cycles: number, daily: boolean) {
  const size = cycles * goals.length;
  const deck: Word[][] = Array(size);
  const answers = new Map<Word, number>();
  const at = (i: number) => deck[(size + i) % size];
  function place(i: number, path: Word[]) {
    deck[i] = path;
    used.add(path.join(""));
    used.add([...path].reverse().join(""));
    for (const word of path.slice(1)) answers.set(word, (answers.get(word) ?? 0) + 1);
  }
  if (daily) place(0, opener);
  for (const { offset, goal, paths } of packs) {
    const lastStart = new Map<Word, number>();
    for (let i = offset; i < size; i += goals.length) {
      if (deck[i]) {
        lastStart.set(deck[i][0], i);
        continue;
      }
      const recent = new Map<Word, number>();
      for (let d = 28; d > 0; d--) {
        for (const word of [...(at(i - d) ?? []), ...(at(i + d) ?? [])]) recent.set(word, d);
      }
      let best: Word[] | undefined;
      let low = Infinity;
      const length = (i + Math.floor(i / goals.length)) % 2 ? 4 : 5;
      for (const path of paths) {
        if (path.some((w) => (recent.get(w) ?? 30) < 7) || used.has(path.join(""))) continue;
        // Favor variety in starts, length and clue vocabulary. A short
        // route and a long one should both get a chance to appear.
        let cost = path.length === length ? 0 : 4;
        cost += 900 / (i - (lastStart.get(path[0]) ?? -size));
        for (let j = 0; j < path.length - 1; j++) {
          const word = path[j];
          cost += 35 / (recent.get(word) ?? 100);
          if (j > 0) {
            const n = answers.get(word) ?? 0;
            cost += Math.log(1 + n) - (n < 2 ? 60 : 0);
          }
        }
        cost /= path.length - 1;
        if (cost < low) {
          best = path;
          low = cost;
        }
      }
      if (!best) throw new Error(`No fresh path for ${goal} at ${i}`);
      place(i, best);
      lastStart.set(best[0], i);
    }
  }

  // Free play starts with the sticker after the daily. Rotate before
  // assigning clues so play begins at the first variant of each word.
  if (!daily) deck.push(deck.shift()!);

  // A lowercase answer means the second riddle. Alternate each time
  // the word is solved. The browser only needs to read one short line.
  const alternate = new Set<Word>();
  const lines = deck.map((path) =>
    path
      .map((word, j) => {
        if (!j) return word;
        if (alternate.delete(word)) return word.toLowerCase();
        alternate.add(word);
        return word;
      })
      .join(" "),
  );
  console.log(size, "puzzles with", answers.size, "different answers");
  return lines.join("\n") + "\n";
}

const calendar = build(168, true);
const practice = build(40, false);
writeFileSync("src/lib/kids/calendar.txt", calendar);
writeFileSync("src/lib/kids/practice.txt", practice);
