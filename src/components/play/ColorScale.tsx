import { shades } from "@/lib/grid/colors";

export function ColorScale() {
  return <span className="color-scale" aria-label="Tile levels, from blank to peach. Colors repeat after level 6.">
    {shades.map((shade, i) => <i key={shade.name} style={{ backgroundColor: shade.fill }} title={shade.name}>{i + 1}</i>)}
  </span>;
}
