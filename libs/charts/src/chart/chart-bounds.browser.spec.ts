import '../index';

import { page } from '@vitest/browser/context';
import { afterEach, describe, expect, it } from 'vitest';

import { until } from '../testing/until';
import type { AxisChartElement } from './axis-chart-element';

/** Sub-pixel layout differences between the engines */
const TOLERANCE = 0.5;
const range = (count: number) => Array.from({ length: count }, (_, index) => index);
const categories = (count: number) => range(count).map(index => `<tpc-category label="M${index + 1}" long-label="Category number ${index + 1}"></tpc-category>`).join('');
const series = (count: number, points: number) => range(count).map(index => `<tpc-series name="Series ${index + 1}" values="${range(points).map(point => 400000 + point * 150000).join(' ')}"></tpc-series>`).join('');
/** A chart that fills the page, `top` px from its start */
const mount = async (tag: string, { attributes = '', top = 0, count = 5, lines = 8 } = {}): Promise<ShadowRoot> => {
  document.body.style.margin = '0';
  document.body.innerHTML = `<${tag} currency="EUR" locale="en" ${attributes} style="margin-block-start: ${top}px">${categories(count)}${series(lines, count)}</${tag}>`;

  const root = (document.querySelector(tag) as AxisChartElement).shadowRoot!;

  await until(() => root.querySelectorAll('.target').length === count && root.querySelector('.plot')!.clientWidth > 0 && root.querySelector('svg.engine path, canvas.engine'));

  return root;
};
/** Every way a tooltip opens */
const OPEN = {
  hover: (target: HTMLElement) => target.dispatchEvent(new PointerEvent('pointerenter')),
  focus: (target: HTMLElement) => target.focus({ preventScroll: true }),
};
/** The box of the tooltip once it is open, filled and placed */
const tooltip = async (root: ShadowRoot): Promise<DOMRect> => {
  const popover = await until(() => root.querySelector<HTMLElement>('.tooltip:popover-open'));

  await until(() => popover.querySelector('.row'));
  // Engines without CSS anchor positioning place it on the next measurement
  await new Promise(resolve => setTimeout(resolve, 50));

  return popover.getBoundingClientRect();
};
const expectInside = (box: DOMRect, outer: { left: number; top: number; right: number; bottom: number }) => {
  expect(box.left).toBeGreaterThanOrEqual(outer.left - TOLERANCE);
  expect(box.top).toBeGreaterThanOrEqual(outer.top - TOLERANCE);
  expect(box.right).toBeLessThanOrEqual(outer.right + TOLERANCE);
  expect(box.bottom).toBeLessThanOrEqual(outer.bottom + TOLERANCE);
};
const viewport = () => ({ left: 0, top: 0, right: document.documentElement.clientWidth, bottom: document.documentElement.clientHeight });

describe('what a chart draws stays visible', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    document.body.removeAttribute('style');
  });

  describe.each(['svg', 'canvas'])('the tooltip, %s engine', engine => {
    describe.each(Object.entries(OPEN))('on %s', (_, open) => {
      it.each([
        ['tpc-columns', 1000, 340],
        ['tpc-columns', 375, 340],
        ['tpc-line', 375, 340],
        ['tpc-bars', 375, 340],
      ])('of <%s> stays inside a %i × %i viewport with no room above or below', async (tag, width, height) => {
        await page.viewport(width, height);

        const root = await mount(tag, { attributes: `engine="${engine}"` });

        for (const target of root.querySelectorAll<HTMLElement>('.target')) {
          open(target);
          expectInside(await tooltip(root), viewport());
        }
      });
    });
  });

  it.each([['above', 300], ['below', 0]] as const)('opens the tooltip %s every category, centred, where there is room', async (side, top) => {
    await page.viewport(1000, 800);

    const root = await mount('tpc-columns', { top, lines: 2 });

    for (const target of root.querySelectorAll<HTMLElement>('.target')) {
      OPEN.focus(target);

      const box = await tooltip(root);
      const anchor = target.getBoundingClientRect();

      expect(side === 'above' ? anchor.top - box.bottom : box.top - anchor.bottom).toBeCloseTo(8, 0);
      expect((box.left + box.right) / 2).toBeCloseTo((anchor.left + anchor.right) / 2, 0);
    }
  });

  it.each([1000, 375])('keeps the axis labels of <tpc-bars> inside the chart and apart at %i px', async width => {
    await page.viewport(width, 600);

    const root = await mount('tpc-bars', { lines: 1 });
    const values = [...root.querySelectorAll('.value-labels span')].map(label => label.getBoundingClientRect());

    [...root.querySelectorAll('.labels span')].forEach(label => expectInside(label.getBoundingClientRect(), root.host.getBoundingClientRect()));
    values.slice(1).forEach((box, index) => expect(box.left).toBeGreaterThan(values[index]!.right));
  });
});
