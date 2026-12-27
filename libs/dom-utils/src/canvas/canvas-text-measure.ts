import type { TextMeasure } from './fit-text';

/**
 * Measures text for `fitText` with a canvas' 2D context, in the font it will be drawn with.
 *
 * The context's own state (its `font` among it) is the same after each measurement. What else changes the width, e.g.
 * `letterSpacing`, is taken from the context as it is.
 *
 * Load the font first (`document.fonts.load(font, text)`): until then the browser measures a fallback font.
 *
 * ```ts
 * import { canvasTextMeasure, fitText } from '@telperion/dom-utils/canvas';
 *
 * const measure = canvasTextMeasure(context, size => `700 ${size}px Inter`);
 *
 * fitText('A long event title', { width: 900, height: 300, minSize: 32, maxSize: 96 }, measure);
 * ```
 *
 * @param context The context the text will be drawn on; one of an `OffscreenCanvas` works too
 * @param font The CSS font at a size in pixels
 */
export function canvasTextMeasure(
  context: CanvasState & CanvasText & CanvasTextDrawingStyles,
  font: (size: number) => string,
): TextMeasure {
  return (text, size) => {
    context.save();
    context.font = font(size);

    const { width } = context.measureText(text);

    context.restore();

    return width;
  };
}
