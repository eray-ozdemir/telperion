import { describe, expect, it } from 'vitest';

import { canvasTextMeasure } from './canvas-text-measure';
import { fitText } from './fit-text';

describe('canvasTextMeasure', () => {
  const font = (size: number) => `700 ${size}px monospace`;

  it.for([
    { name: 'a canvas', supported: true, contextOf: () => document.createElement('canvas').getContext('2d')! },
    // Playwright's WebKit on Windows has none
    { name: 'an offscreen canvas', supported: 'OffscreenCanvas' in globalThis, contextOf: () => new OffscreenCanvas(100, 100).getContext('2d')! },
  ])('measures in the given font on $name and leaves its state alone', ({ supported, contextOf }, { skip }) => {
    skip(!supported);

    const context = contextOf();

    context.font = '12px serif';

    const before = context.font;
    const measure = canvasTextMeasure(context, font);

    expect(measure('wide', 40)).toBeCloseTo(measure('wide', 20) * 2, 0);
    expect(context.font).toBe(before);

    context.font = font(40);
    expect(measure('wide', 40)).toBe(context.measureText('wide').width);
  });

  it('fits a text that then stays in the box as drawn', () => {
    const context = document.createElement('canvas').getContext('2d')!;
    const box = { width: 300, height: 120, minSize: 10, maxSize: 80 };
    const { size, lines, height, truncated } = fitText('An afternoon of board games in the park', box, canvasTextMeasure(context, font));

    context.font = font(size);

    expect(truncated).toBe(false);
    expect(size).toBeGreaterThan(box.minSize);
    expect(height).toBeLessThanOrEqual(box.height);
    expect(Math.max(...lines.map(line => context.measureText(line).width))).toBeLessThanOrEqual(box.width);
  });
});
