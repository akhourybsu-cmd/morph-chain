import { localData } from "./localData";

export type AwardBook = Record<string, string | null>;
export type AwardGame = "chain" | "grid";
type Catalog = Record<string, { id: string }>;
const has = (object: object, id: string) => Object.prototype.hasOwnProperty.call(object, id);

export function validDay(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function read(key: string): unknown {
  try { return JSON.parse(localData.getItem(key) ?? "null"); }
  catch { return null; }
}

// Legacy saves only listed IDs. A missing date means earned before dates
// were recorded, never an invitation to invent today's date.
export function readBook(game: AwardGame, catalog: Catalog): AwardBook {
  const key = game + "_achievements";
  const ids = read(key);
  const dates = read(key + "_dates");
  const book: AwardBook = {};
  if (Array.isArray(ids)) {
    for (const id of ids) if (typeof id === "string" && has(catalog, id)) book[id] = null;
  }
  if (dates && typeof dates === "object" && !Array.isArray(dates)) {
    for (const [id, value] of Object.entries(dates)) {
      if (has(catalog, id) && (value === null || validDay(value))) book[id] = value;
    }
  }
  return book;
}

export function mergeBook(game: AwardGame, catalog: Catalog, incoming: AwardBook) {
  const book = readBook(game, catalog);
  let added = 0;
  let changed = false;
  for (const [id, day] of Object.entries(incoming)) {
    if (!has(catalog, id) || (day !== null && !validDay(day))) continue;
    if (!has(book, id)) {
      added++;
    } else if (!day || !book[id] || book[id] <= day) {
      continue;
    }
    book[id] = day;
    changed = true;
  }
  if (changed) {
    const key = game + "_achievements";
    localData.setItem(key + "_dates", JSON.stringify(book));
    localData.setItem(key, JSON.stringify(Object.keys(book)));
  }
  return added;
}

export function credit(game: AwardGame, catalog: Catalog, ids: string[], day: string | null) {
  return mergeBook(game, catalog, Object.fromEntries(ids.filter(id => typeof id === "string").map(id => [id, day])));
}
