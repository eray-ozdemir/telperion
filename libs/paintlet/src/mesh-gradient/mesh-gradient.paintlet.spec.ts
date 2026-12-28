import { describe, expect, it } from 'vitest';
import { PaintRenderingContext2D } from '../paint.type';
import { MeshGradientPaintlet } from './mesh-gradient.paintlet';

interface Strip {
  points: [number, number][];
  stops: [number, string][];
}

/** Records every filled strip. Colours are given as `L,a,b` and read back as the canvas reports an OKLab mix. */
function recordingContext(strips: Strip[]): PaintRenderingContext2D {
  let points: Strip['points'] = [];
  let fill: unknown;

  return {
    get fillStyle() {
      return fill;
    },
    set fillStyle(value: unknown) {
      const mix = /^color-mix\(in oklab, (.+), \1\)$/.exec(String(value));

      fill = mix ? `oklab(${mix[1].replace(/\//g, ' ')})` : value;
    },
    createLinearGradient: () => {
      const stops: Strip['stops'] = [];

      return { stops, addColorStop: (position: number, color: string) => stops.push([position, color]) };
    },
    fillRect() {},
    beginPath() {
      points = [];
    },
    lineTo(x: number, y: number) {
      points.push([x, y]);
    },
    fill() {
      strips.push({ points, stops: (fill as { stops: Strip['stops'] }).stops });
    },
  } as unknown as PaintRenderingContext2D;
}

function render(colors: string[], values: Record<string, number> = {}, weights: number[] = [], width = 400, height = 300): Strip[] {
  const strips: Strip[] = [];
  const properties = {
    get: (name: string) => values[name.replace('--tp-mesh-gradient-', '')],
    getAll: (name: string) => (name.endsWith('-weights') ? weights : colors),
  } as unknown as StylePropertyMapReadOnly;

  new MeshGradientPaintlet().paint(recordingContext(strips), { width, height }, properties);

  return strips;
}

const grid = (count: number) => Array.from({ length: count }, (_, i) => `${(i + 1) / 20}/0.1/-0.1`);
const flatten = (strips: Strip[]) => strips.flatMap(({ points }) => points.flat());

describe('MeshGradientPaintlet', () => {
  it('starts and ends with the colours of the corners', () => {
    const strips = render(['0.2/0/0', '0.4/0/0', '0.6/0/0', '0.8/0/0'], { columns: 2, step: 1 });
    // The sRGB value of an OKLab grey is the same in every channel.
    const grey = (color: string) => parseInt(color.slice(1, 3), 16);

    expect(grey(strips[0].stops[0][1])).toBeCloseTo(22, -1);
    expect(grey(strips[1].stops[4][1])).toBeCloseTo(72, -1);
    expect(grey(strips[strips.length - 2].stops[0][1])).toBeCloseTo(128, -1);
    expect(grey(strips[strips.length - 1].stops[4][1])).toBeCloseTo(190, -1);
  });

  it('reads colour components the canvas reports as none or with an exponent', () => {
    const [strip] = render(['0.5/none/1e-7', '0.5/none/1e-7', '0.5/none/1e-7', '0.5/none/1e-7'], { columns: 2 });

    expect(strip.stops[0][1]).toBe('#636363');
  });

  it('gives back the colours it was given', () => {
    // OKLab of #ff0000, and of a green outside sRGB.
    const first = (color: string) => render([color], {})[0].stops[0][1];

    expect(first('0.627955/0.224863/0.125846')).toBe('#ff0000');
    expect(first('0.85/-0.35/0.25')).toMatch(/^#00ff[0-9a-f]{2}$/);
  });

  describe('weights', () => {
    const corners = ['0.2/0/0', '0.8/0/0', '0.2/0/0', '0.8/0/0'];
    const row = (weights: number[]) => render(corners, { columns: 2 }, weights).slice(0, 2).flatMap(({ stops }) => stops.map(([, color]) => color));

    it('gives a heavier colour more of the way to its neighbours', () => {
      const [even, dark, light] = [[], [3, 1, 3, 1], [1, 3, 1, 3]].map(row);

      // The middle, where equal weights meet halfway.
      expect(dark[4] < even[4]).toBe(true);
      expect(light[4] > even[4]).toBe(true);
    });

    it('leaves the colours at the points as they are', () => {
      const [even, heavy] = [[], [5, 1, 5, 1]].map(row);

      expect([heavy[0], heavy[9]]).toEqual([even[0], even[9]]);
    });

    it('counts missing weights as 1 and compares weights only with each other', () => {
      expect(row([1])).toEqual(row([]));
      expect(row([1, 1, 1, 1])).toEqual(row([]));
      expect(row([2, 2, 2, 2])).toEqual(row([]));
    });

    it('limits extreme weights', () => {
      expect(row([0, 1, -4, 1])).toEqual(row([0.1, 1, 0.1, 1]));
      expect(row([99, 1, 99, 1])).toEqual(row([10, 1, 10, 1]));
    });
  });

  it('covers the element up to its edges, however far it is warped', () => {
    const points = render(grid(9), { warp: 1, seed: 8, offset: 0.3 }).flatMap((strip) => strip.points);
    const xs = points.map(([x]) => x);
    const ys = points.map(([, y]) => y);

    expect(Math.min(...xs)).toBeLessThan(0);
    expect(Math.max(...xs)).toBeGreaterThan(400);
    expect(Math.min(...ys)).toBeLessThan(0);
    expect(Math.max(...ys)).toBeGreaterThan(300);
  });

  it('keeps gradient stops in increasing order', () => {
    for (const { stops } of render(grid(16), { columns: 4, warp: 1, seed: 5 })) {
      const positions = stops.map(([position]) => position);

      expect(positions).toEqual([...positions].sort((a, b) => a - b));
      expect(positions.every((position) => position >= 0 && position <= 1)).toBe(true);
    }
  });

  it('loops seamlessly: offset 1 matches offset 0', () => {
    const start = flatten(render(grid(9), { offset: 0 }));
    const end = flatten(render(grid(9), { offset: 1 }));

    expect(end).toHaveLength(start.length);
    end.forEach((value, i) => expect(value).toBeCloseTo(start[i], 6));
    expect(flatten(render(grid(9), { offset: 0.4 }))).not.toEqual(start);
  });

  it('paints fewer strips with a larger step', () => {
    expect(render(grid(9), { step: 10 }).length).toBeLessThan(render(grid(9), { step: 5 }).length);
  });

  it('paints one colour and an incomplete last row', () => {
    expect(render(grid(1)).length).toBeGreaterThan(0);
    expect(render(grid(5), { columns: 3 }).length).toBeGreaterThan(0);
  });
});
