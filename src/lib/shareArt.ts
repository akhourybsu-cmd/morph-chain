export type Art = {
  name: string;
  headline: string;
  detail: string;
  kicker: string;
  rows?: string[][];
  palette?: string[][];
  prompt?: string;
};
const ink = "#1d1c2b",
  mint = "#86e7bd",
  lilac = "#c5adff",
  cream = "#fffdf5",
  gold = "#ffda57";
type Context = CanvasRenderingContext2D;
function box(
  c: Context,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  depth = 0,
  stroke = 4,
) {
  const shape = (top: number, color: string) => {
    c.beginPath();
    c.roundRect(x, top, w, h, r);
    c.fillStyle = color;
    c.fill();
    if (stroke) {
      c.lineWidth = stroke;
      c.strokeStyle = ink;
      c.stroke();
    }
  };
  if (depth) shape(y + depth, ink);
  shape(y, fill);
}
function label(
  c: Context,
  t: string,
  x: number,
  y: number,
  size: number,
  width: number,
  color = ink,
  weight = 800,
  align: CanvasTextAlign = "center",
) {
  c.fillStyle = color;
  c.textAlign = align;
  c.textBaseline = "middle";
  do {
    c.font = weight + " " + size-- + "px Outfit, sans-serif";
  } while (c.measureText(t).width > width && size > 18);
  c.fillText(t, x, y, width);
}
function star(c: Context, x: number, y: number, r: number) {
  c.save();
  c.translate(x, y);
  c.rotate(0.2);
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4,
      d = i % 2 ? r * 0.33 : r;
    c.lineTo(d * Math.cos(angle), d * Math.sin(angle));
  }
  c.closePath();
  c.fillStyle = gold;
  c.strokeStyle = ink;
  c.lineWidth = 4;
  c.fill();
  c.stroke();
  c.restore();
}
function tiles(c: Context, card: Art, x: number, y: number, w: number, h: number) {
  let rows = card.rows;
  const grid = card.name.includes("Grid");
  if (!rows?.length)
    rows = grid
      ? ["SCORE", "TWIST", "LAYER", "TRACE", "WORDS"].map((r) => r.split(""))
      : card.name.includes("Chain")
        ? ["COLD", "CORD", "CARD", "WARD", "WARM"].map((r) => r.split(""))
        : ["GAME", "GATE", "DATE", "DATA"].map((r) => r.split(""));
  const cols = rows[0].length;
  const cell = Math.min(w / cols, h / rows.length, 147);
  const side = cell * 0.86;
  const left = x - (cols * cell) / 2,
    top = y - (rows.length * cell) / 2;
  c.save();
  c.translate(x, y);
  c.rotate(-0.05);
  c.translate(-x, -y);
  box(c, left - 20, top - 20, cell * cols + 40, cell * rows.length + 40, 30, cream, 10, 5);
  rows.forEach((row, i) =>
    row.forEach((v, j) => {
      const cx = left + cell * (j + 0.5),
        cy = top + cell * (i + 0.5);
      const filled =
        card.palette?.[i]?.[j] ??
        (grid
          ? [mint, "#8bcfff", lilac, "#ffa6cc", gold][(i + j * 2) % 5]
          : i === rows.length - 1
            ? mint
            : i > 0 && rows[i - 1][j] !== v
              ? lilac
              : "#f7f4e9");
      box(
        c,
        cx - side / 2,
        cy - side / 2,
        side,
        side,
        side * 0.21,
        filled,
        cell * 0.038,
        Math.min(4, side * 0.049),
      );
      if (v) label(c, v, cx, cy + cell * 0.04, Math.round(cell * 0.57), side * 0.91);
    }),
  );
  star(c, left - 18, top + 32, 39);
  star(c, left + cols * cell + 15, top + rows.length * cell - 12, 32);
  c.restore();
}
export function drawCard(c: Context, card: Art) {
  const { width: w, height: h } = c.canvas,
    wide = w > h,
    story = h > w;
  const accent = card.name.includes("Grid") ? lilac : mint;
  c.fillStyle = "#fbf8ef";
  c.fillRect(0, 0, w, h);
  for (let x = 14; x < w; x += 27)
    for (let y = 14; y < h; y += 27) {
      c.beginPath();
      c.arc(x, y, 1.8, 0, Math.PI * 2);
      c.fillStyle = "#ded9ce";
      c.fill();
    }
  c.beginPath();
  c.arc(w, 0, wide ? 410 : 390, 0, 7);
  c.fillStyle = accent;
  c.fill();
  c.beginPath();
  c.arc(0, h, wide ? 166 : story ? 510 : 260, 0, 7);
  c.fillStyle = accent === mint ? lilac : mint;
  c.fill();
  c.lineJoin = "round";
  if (wide) {
    box(c, 76, 70, 264, 54, 26, ink);
    label(c, "MORPH  GAMES", 208, 100, 27, 234, cream);
    label(c, card.name, 72, 230, 88, 535, ink, 800, "left");
    label(c, card.headline, 76, 335, 43, 548, ink, 700, "left");
    label(c, card.detail, 76, 398, 31, 548, ink, 500, "left");
    box(c, 76, 487, 407, 68, 34, gold, 6);
    label(c, "MorphChainGame.com", 280, 524, 32, 370);
    tiles(c, card, 900, 306, 407, 428);
    star(c, 592, 98, 34);
    return;
  }
  const mid = w / 2,
    base = story ? 220 : 0;
  box(c, mid - 214, base + 47, 428, 60, 30, ink);
  label(c, card.kicker, mid, base + 79, 29, 395, cream);
  label(c, card.name, mid, base + 181, 94, 948);
  tiles(c, card, mid, base + (story ? 628 : 507), story ? 720 : 645, story ? 625 : 404);
  const y = base + (story ? 1090 : 824);
  label(c, card.headline, mid, y, story ? 94 : 76, 927);
  label(c, card.detail, mid, y + (story ? 106 : 73), story ? 48 : 39, 937, ink, 600);
  box(c, mid - 370, y + (story ? 222 : 133), 740, 82, 41, gold, 7);
  label(
    c,
    card.prompt ?? (story ? "Play today’s puzzle" : "MorphChainGame.com"),
    mid,
    y + (story ? 267 : 178),
    42,
    680,
  );
  if (story) label(c, "MorphChainGame.com", mid, y + 375, 40, 788);
}
