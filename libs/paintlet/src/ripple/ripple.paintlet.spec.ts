import { describe, expect, it } from 'vitest';
import { PaintRenderingContext2D } from '../paint.type';
import { RipplePaintlet } from './ripple.paintlet';

type Point = [x: number, y: number];

interface Shape {
  /** The outer outline, then the inner one of a ring. */
  outlines: Point[][];
  fill: string | { line: number[]; stops: [number, string][] };
  alpha: number;
}

type Values = Record<string, string | number | string[] | number[]>;

/** Records every filled shape. */
function render(values: Values = {}, width = 400, height = 300): Shape[] {
  const shapes: Shape[] = [];
  let outlines: Point[][] = [];
  const ctx = {
    fillStyle: '' as Shape['fill'],
    globalAlpha: 1,
    createLinearGradient: (...line: number[]) => {
      const stops: [number, string][] = [];

      return { line, stops, addColorStop: (position: number, color: string) => stops.push([position, color]) };
    },
    beginPath: () => (outlines = []),
    moveTo: (x: number, y: number) => outlines.push([[x, y]]),
    lineTo: (x: number, y: number) => outlines[outlines.length - 1].push([x, y]),
    closePath() {},
    fill() {
      shapes.push({ outlines, fill: this.fillStyle, alpha: this.globalAlpha });
    },
  };
  const valueOf = (name: string) =>
    values[name.replace('--tp-ripple-', '')] ??
    RipplePaintlet.PROPERTIES.find((property) => property.name === name)?.initialValue;
  const properties = {
    get: (name: string) => valueOf(name),
    getAll: (name: string) => [valueOf(name)].flat(),
  } as unknown as StylePropertyMapReadOnly;

  new RipplePaintlet().paint(ctx as unknown as PaintRenderingContext2D, { width, height }, properties);

  return shapes;
}

const bounds = (points: Point[]) => {
  const [xs, ys] = [0, 1].map((axis) => points.map((point) => point[axis]));

  return { left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
};
/** Radius in the middle of each ring, for a surface that is not tilted. */
const radii = (shapes: Shape[]) =>
  shapes
    .filter(({ outlines }) => outlines.length === 2)
    .map(({ outlines }) => outlines.map(bounds).reduce((sum, { left, right }) => sum + (right - left) / 4, 0));
const discs = (shapes: Shape[]) => shapes.filter(({ outlines }) => outlines.length === 1);
const rounded = (numbers: number[]) => numbers.map((value) => Math.round(value));

describe('RipplePaintlet', () => {
  it('draws evenly spaced rings around the middle by default', () => {
    const shapes = render();

    expect(rounded(radii(shapes))).toEqual([400, 320, 240, 160, 80]);
    expect(bounds(shapes[1].outlines[0])).toEqual({ left: -201, right: 601, top: -251, bottom: 551 });
  });

  it('draws nothing at progress 0 and no ring at density 0', () => {
    expect(render({ progress: 0 })).toEqual([]);
    expect(radii(render({ density: 0 }))).toEqual([]);
    expect(discs(render({ density: 0, fill: 'red' }))).toHaveLength(1);
  });

  it('starts at the given place, also with a calculated one', () => {
    const [disc] = render({ x: 'calc(25% - 10px)', y: '40px', radius: '50px' });
    const { left, right, top, bottom } = bounds(disc.outlines[0]);

    expect([(left + right) / 2, (top + bottom) / 2]).toEqual([90, 40]);
  });

  it('covers the element from every corner', () => {
    const [disc] = render({ x: '0%', y: '0%' });

    expect(bounds(disc.outlines[0]).right).toBeCloseTo(500);
  });

  describe('progress', () => {
    it('moves the front out and keeps the distance of the rings', () => {
      expect(rounded(radii(render({ radius: '100px', progress: 0.5 })))).toEqual([50, 30, 10]);
    });

    it('goes on above 1, with a new ring in the middle for each that leaves', () => {
      expect(rounded(radii(render({ radius: '100px', progress: 1.2 })))).toEqual([120, 100, 80, 60, 40, 20]);
    });
  });

  it('drops the rings behind the trail and fades them on the way', () => {
    const shapes = render({ radius: '100px', density: 10, trail: 0.4 });

    expect(rounded(radii(shapes))).toEqual([100, 90, 80, 70]);
    expect(shapes.slice(1).map(({ alpha }) => alpha)).toEqual([1, 0.75, 0.5, 0.25].map((value) => expect.closeTo(value)));
  });

  it('fades the whole wave until it has spread', () => {
    const alphas = (progress: number) => new Set(render({ fade: 1, progress }).map(({ alpha }) => alpha));

    expect([...alphas(0.25)]).toEqual([0.75]);
    expect([...alphas(1.5)]).toEqual([0]);
  });

  it('draws one wave per item of the longest list and repeats the shorter ones', () => {
    const waves = discs(render({ x: ['10%', '50%', '90%'], fill: ['red', 'blue'], radius: '10px' }));

    expect(waves.map(({ fill }) => fill)).toEqual(['red', 'blue', 'red']);
    expect(rounded(waves.map(({ outlines }) => bounds(outlines[0]).left + 10))).toEqual([40, 200, 360]);
  });

  describe('tilt', () => {
    const tilted = { radius: '100px', density: 0, 'rotate-x': '60deg' };

    it('squashes the circles', () => {
      const { left, right, top, bottom } = bounds(render(tilted)[0].outlines[0]);

      expect(right - left).toBeCloseTo(200);
      expect(bottom - top).toBeCloseTo(100);
    });

    it('makes the near side larger with a perspective', () => {
      const { top, bottom } = bounds(render({ ...tilted, perspective: '400px' })[0].outlines[0]);

      expect(bottom - 150).toBeGreaterThan(150 - top);
    });

    it('starts where it is asked to on the element, however the surface is tilted', () => {
      const [disc] = render({ ...tilted, 'rotate-y': '25deg', perspective: '500px', x: '20%', y: '70%', radius: '1px' });
      const { left, right, top, bottom } = bounds(disc.outlines[0]);

      expect((left + right) / 2).toBeCloseTo(80, 1);
      expect((top + bottom) / 2).toBeCloseTo(210, 1);
    });

    it('draws nothing above the horizon', () => {
      expect(render({ ...tilted, 'rotate-x': '80deg', perspective: '300px', y: '0%' })).toEqual([]);
      expect(render({ ...tilted, 'rotate-x': '90deg' })).toEqual([]);
    });

    it('stays finite where the surface passes the viewer', () => {
      const shapes = render({ 'rotate-x': '75deg', perspective: '200px', y: '90%', radius: '2000px', light: 1 });
      const numbers = shapes.flatMap(({ outlines }) => outlines.flat(2));

      expect(numbers.length).toBeGreaterThan(0);
      expect(numbers.every(Number.isFinite)).toBe(true);
    });
  });

  describe('light', () => {
    const gradients = (values: Values) =>
      render({ density: 1, radius: '100px', light: 1, ...values }).flatMap(({ fill }) => (typeof fill === 'string' ? [] : [fill]));

    it('adds nothing when it is off', () => {
      expect(gradients({ light: 0 })).toEqual([]);
    });

    it('brightens the slope that faces it, which is the outer one on its own side', () => {
      const [inner, outer] = gradients({ 'light-angle': '0deg' });

      expect(inner.line).toEqual([200, 250, 200, 50].map((value) => expect.closeTo(value)));
      expect(outer.line).toEqual([200, 50, 200, 250].map((value) => expect.closeTo(value)));
      expect(outer.stops[0]).toEqual([0, 'rgb(255 255 255)']);
    });

    it('shades wide rings in more steps', () => {
      expect(gradients({ 'wave-width': 4 })).toHaveLength(2);
      expect(gradients({ 'wave-width': 36 })).toHaveLength(6);
    });

    it('follows the squashed circle of a tilted surface', () => {
      expect(gradients({ 'light-angle': '0deg', 'rotate-x': '60deg' })[0].line)
        .toEqual([200, 200, 200, 100].map((value) => expect.closeTo(value)));
    });
  });
});
