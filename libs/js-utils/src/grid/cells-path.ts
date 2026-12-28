/**
 * #### Cells Path
 *
 * One SVG path for the filled cells of a square grid, a unit per cell: a rectangle for each horizontal run of them,
 * from the top-left corner. For drawings made of cells, such as a QR code, a pixel icon or a game board.
 *
 * It needs no DOM, and the same path fits an `<svg>`, a canvas (`new Path2D(path)`) and PDF libraries that take SVG
 * paths. Scale and margin belong to what draws it, e.g. the `viewBox`; `shape-rendering="crispEdges"` keeps hairlines
 * from showing between the rows.
 *
 * * * *
 * Example:
 * ```typescript
 * import { cellsPath } from "@telperion/js-utils/grid";
 *
 * const rows = ['##.', '..#', '###'];
 * const path = cellsPath(3, (x, y) => rows[y][x] === '#');
 * // 'M0 0h2v1h-2zM2 1h1v1h-1zM0 2h3v1h-3z'
 *
 * // A margin of one cell around the drawing
 * const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 5 5"><path d="${path}"/></svg>`;
 * ```
 * * * *
 * @param size Cells on each side of the grid
 * @param filled Whether the cell in column `x` and row `y` is filled, both from 0
 * @returns The path, empty when no cell is filled
 */
export function cellsPath(size: number, filled: (x: number, y: number) => boolean): string {
  const places = Array.from({ length: size }, (_, index) => index);

  return places
    .map(y => places.map(x => (filled(x, y) ? '1' : '0')).join(''))
    .flatMap((row, y) => [...row.matchAll(/1+/g)].map(({ index, 0: { length } }) => `M${index} ${y}h${length}v1h-${length}z`))
    .join('');
}
