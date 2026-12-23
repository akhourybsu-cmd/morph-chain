// Sample the straight segment between browser events in board coordinates.
// Coalesced touch events can jump 2–4 cells on a fast swipe. Only pass through
// the middle of a tile so diagonal traces cannot catch neighboring corners.
export type GridPoint = { x: number; y: number };
export function crossedTiles(from: GridPoint, to: GridPoint) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const count = Math.max(1, Math.ceil(Math.hypot(dx, dy) * 8));
  const cells: number[] = [];
  for (let i = 1; i <= count; i++) {
    const x = from.x + dx * i / count;
    const y = from.y + dy * i / count;
    const col = Math.floor(x), row = Math.floor(y);
    if (col < 0 || row < 0 || col >= 5 || row >= 5) continue;
    if (Math.hypot(x - col - .5, y - row - .5) > .43) continue;
    const cell = row * 5 + col;
    if (cells[cells.length - 1] !== cell) cells.push(cell);
  }
  return cells;
}

export function adjacent(a: number, b: number) {
  return a !== b && Math.abs(Math.floor(a / 5) - Math.floor(b / 5)) <= 1 && Math.abs(a % 5 - b % 5) <= 1;
}

export function traceTile(path: number[], p: number, dragging: boolean) {
  const at = path.indexOf(p);
  if (at >= 0) {
    if (dragging && at !== path.length - 2) return path;
    return path.slice(0, at === path.length - 1 ? at : at + 1);
  }
  if (path.length && !adjacent(path[path.length - 1], p)) return path;
  return [...path, p];
}
