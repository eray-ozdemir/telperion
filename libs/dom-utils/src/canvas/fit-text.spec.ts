import { describe, expect, it, vi } from 'vitest';

import { fitText, type TextBox } from './fit-text';

// Runs in Node, without a DOM: a backend can use it with the measure of its PDF library
describe('fitText', () => {
  const characters = (text: string) => Array.from(new Intl.Segmenter().segment(text)).length;
  /** Every character is half as wide as the font size */
  const measure = (text: string, size: number) => (characters(text) * size) / 2;
  const box: TextBox = { width: 200, height: 100, maxSize: 40, minSize: 10, lineHeight: 1 };

  it('keeps a short text on one line at the largest size', () => {
    expect(fitText('Picnic', box, measure)).toEqual({ size: 40, lines: ['Picnic'], height: 40, truncated: false });
  });

  it('wraps before it shrinks', () => {
    expect(fitText('Garden Party', { ...box, width: 160 }, measure)).toMatchObject({ size: 40, lines: ['Garden', 'Party'], height: 80 });
  });

  it('shrinks until every word fits, instead of breaking one', () => {
    expect(fitText('Housewarmingpart', box, measure)).toMatchObject({ size: 25, lines: ['Housewarmingpart'], truncated: false });
  });

  it('balances the lines', () => {
    expect(fitText('aa aa aa aa', { ...box, width: 170 }, measure).lines).toEqual(['aa aa', 'aa aa']);
  });

  it.each([1, 2, 7, 100])('tries the smallest size as well with steps of %d', step => {
    expect(fitText('a'.repeat(40), { ...box, step }, measure)).toMatchObject({ size: 10, lines: ['a'.repeat(40)], truncated: false });
  });

  it('measures no smaller sizes than the one that fits', () => {
    const spy = vi.fn(measure);

    fitText('Picnic in the park', box, spy);

    expect(new Set(spy.mock.calls.map(([, size]) => size))).toEqual(new Set([40]));
  });

  it('uses the whole height in spite of floating point', () => {
    expect(fitText('aaaa aaaa aaaa', { width: 20, height: 33, maxSize: 10, minSize: 10, lineHeight: 1.1 }, measure).lines).toHaveLength(3);
  });

  it('breaks endless words and ends with an ellipsis', () => {
    const { size, lines, height, truncated } = fitText(`${'a'.repeat(300)} and ${'b'.repeat(300)}`, box, measure);

    expect(size).toBe(10);
    expect(height).toBe(box.height);
    expect(lines).toHaveLength(10);
    expect(lines.every(line => measure(line, size) <= box.width)).toBe(true);
    expect(lines.at(-1)).toMatch(/b…$/);
    expect(truncated).toBe(true);
  });

  it('fills the last line up to the ellipsis', () => {
    expect(fitText('one two three', { ...box, width: 50, height: 10 }, measure)).toMatchObject({ lines: ['one two t…'], truncated: true });
  });

  it('breaks a long word without cutting the text when there is room', () => {
    expect(fitText('a'.repeat(50), box, measure)).toMatchObject({ lines: ['a'.repeat(40), 'a'.repeat(10)], truncated: false });
  });

  it('keeps characters of several code points whole', () => {
    const family = '👨‍👩‍👧';

    expect(fitText(family.repeat(5), { ...box, width: 10, height: 20 }, measure).lines).toEqual([family.repeat(2), `${family}…`]);
  });

  it('breaks at line breaks and not at no-break spaces', () => {
    expect(fitText('10\u00a0km\nrun', { ...box, width: 100 }, measure).lines).toEqual(['10\u00a0km', 'run']);
  });

  it.each([
    ['lower than a line', { ...box, height: 5 }],
    ['narrower than an ellipsis', { ...box, width: 2 }],
  ])('gives no lines for a box %s', (_, small) => {
    expect(fitText('Picnic', small, measure)).toEqual({ size: 10, lines: [], height: 0, truncated: true });
  });

  it('gives no lines for an empty text', () => {
    expect(fitText('  ', box, measure)).toMatchObject({ lines: [], height: 0, truncated: false });
  });
});
