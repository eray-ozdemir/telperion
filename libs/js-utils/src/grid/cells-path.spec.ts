import { cellsPath } from './cells-path';

const drawing = (...rows: string[]) => cellsPath(rows.length, (x, y) => rows[y][x] === '#');

describe('Cells Path Function', () => {
  it('should draw one rectangle for each run in a row', () => {
    expect(drawing('##.', '..#', '###')).toBe('M0 0h2v1h-2zM2 1h1v1h-1zM0 2h3v1h-3z');
  });

  it('should draw the runs of a row apart', () => {
    expect(drawing('#.#', '...', '...')).toBe('M0 0h1v1h-1zM2 0h1v1h-1z');
  });

  it('should be empty without filled cells', () => {
    expect(drawing('..', '..')).toBe('');
    expect(cellsPath(0, () => true)).toBe('');
  });

  it('should ask for the column first, then the row', () => {
    expect(cellsPath(4, (x, y) => x === 3 && y === 1)).toBe('M3 1h1v1h-1z');
  });
});
