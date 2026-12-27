import { breakWord, ellipsize, type Fits, wordsOf, wrapWords } from './wrap-text';

/** The width of `text` at a font size, both in pixels (or in any one unit the box is given in as well) */
export type TextMeasure = (text: string, size: number) => number;

/** The box a text has to fit, and how far it may shrink for it */
export interface TextBox {
  width: number;
  height: number;
  /** The font size to start from */
  maxSize: number;
  /** The smallest font size; a text that does not fit at it is cut */
  minSize: number;
  /** The height of a line as a multiple of the font size; 1.2 by default */
  lineHeight?: number;
  /** How much smaller each next font size to try is; 1 by default. `minSize` is always tried */
  step?: number;
}

/** A text broken into lines, at the font size that fits its box */
export interface FittedText {
  size: number;
  lines: readonly string[];
  /** The height of all lines together */
  height: number;
  /** Whether a part of the text is missing */
  truncated: boolean;
}

/** How many widths `balance` tries */
const BALANCE_STEPS = 20;
/** Keeps `33 / (10 * 1.1)` at 3 lines, which is a bit less in floating point */
const ROUNDING = 1e-9;

/** The first result that is not `undefined`; the items after it are not projected */
function firstResult<T, R>(items: readonly T[], project: (item: T) => R | undefined): R | undefined {
  return items.reduce<R | undefined>((found, item) => found ?? project(item), undefined);
}

function sizesOf({ maxSize, minSize, step = 1 }: TextBox): number[] {
  const count = Math.max(0, Math.ceil((maxSize - minSize) / step));

  return [...Array.from({ length: count }, (_, index) => maxSize - index * step), minSize];
}

/** The same number of lines in the narrowest width, so that the last one is not a single word */
function balance(words: readonly string[], rows: number, fitsIn: (width: number) => Fits, width: number): string[] | undefined {
  const widths = Array.from({ length: BALANCE_STEPS }, (_, index) => (width * (index + 1)) / BALANCE_STEPS);

  return firstResult(widths, narrower => {
    const lines = wrapWords(words, fitsIn(narrower));

    return lines.length <= rows && lines.every(fitsIn(narrower)) ? lines : undefined;
  });
}

/** As many lines as there is room for, with long words broken and an ellipsis where the text is cut */
function cut(words: readonly string[], rows: number, fits: Fits): Pick<FittedText, 'lines' | 'truncated'> {
  const lines = wrapWords(words.flatMap(word => breakWord(word, fits)), fits);
  const tooWide = lines.findIndex(line => !fits(line));
  const kept = Math.min(rows, tooWide < 0 ? lines.length : tooWide);
  const last = Math.max(0, kept - 1);
  // The line after the last one fills what is left of it; more than that never fits
  const ending = ellipsize(lines.slice(last, last + 2).join(' '), fits);

  return kept < lines.length
    ? { lines: [...lines.slice(0, last), ending].slice(0, rows).filter(Boolean), truncated: true }
    : { lines, truncated: false };
}

/**
 * Wraps a text at the largest font size at which it fits a box, for text you place yourself: on a canvas, in an SVG or
 * a PDF. HTML does not need it, CSS wraps and balances (`text-wrap: balance`) and cuts (`line-clamp`) there.
 *
 * The lines are balanced, so that the last one is not a single word. The text shrinks before a word is broken; only
 * when it is too long at `minSize` too are its long words broken and its end replaced with an ellipsis. The lines never
 * exceed the box: one that has no room for a single line (or for the ellipsis) gets none.
 *
 * Lines break at white space, a line break in the text counts as a space, and a no-break space keeps its words together.
 *
 * It needs no DOM, only a way to measure: `canvasTextMeasure` for a canvas, or e.g. the font of a PDF library in Node.
 *
 * ```ts
 * import { canvasTextMeasure, fitText } from '@telperion/dom-utils/canvas';
 *
 * const font = (size: number) => `700 ${size}px Inter`;
 * const box = { width: 900, height: 300, minSize: 32, maxSize: 96, lineHeight: 1.2 };
 * const { size, lines } = fitText('A long event title', box, canvasTextMeasure(context, font));
 *
 * context.font = font(size);
 * context.textBaseline = 'top';
 * lines.forEach((line, index) => context.fillText(line, 0, index * size * box.lineHeight));
 * ```
 *
 * @param text The text to wrap
 * @param box The box, and the font sizes to choose from
 * @param measure The width of a text at a font size
 */
export function fitText(text: string, box: TextBox, measure: TextMeasure): FittedText {
  const { width, height, minSize, lineHeight = 1.2 } = box;
  const words = wordsOf(text);
  const fitsAt = (size: number) => (limit: number): Fits => line => measure(line, size) <= limit;
  const rowsAt = (size: number) => Math.max(0, Math.floor(height / (size * lineHeight) + ROUNDING));
  const whole = firstResult(sizesOf(box), size => {
    const fits = fitsAt(size)(width);
    const lines = wrapWords(words, fits);

    return lines.length <= rowsAt(size) && lines.every(fits)
      ? { size, lines: balance(words, lines.length, fitsAt(size), width) ?? lines, truncated: false }
      : undefined;
  });
  const { size, lines, truncated } = whole ?? { size: minSize, ...cut(words, rowsAt(minSize), fitsAt(minSize)(width)) };

  return { size, lines, height: lines.length * size * lineHeight, truncated };
}
