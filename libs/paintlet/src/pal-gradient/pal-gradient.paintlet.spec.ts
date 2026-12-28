import { describe, expect, it } from 'vitest';
import { PaintRenderingContext2D } from '../paint.type';
import { PalGradientPaintlet } from './pal-gradient.paintlet';

interface Recording {
  sheets: unknown[];
  creases: { blend: string; points: [number, number][]; stops: string[] }[];
}

/** Records the sheet and every crease painted on it. */
function recordingContext(recording: Recording): PaintRenderingContext2D {
  let points: [number, number][] = [];
  const addPoint = (x: number, y: number) => points.push([x, y]);

  return {
    fillStyle: '',
    globalCompositeOperation: 'source-over',
    createLinearGradient: () => {
      const stops: string[] = [];

      return { stops, addColorStop: (_: number, color: string) => stops.push(color) };
    },
    fillRect() {
      recording.sheets.push(this.fillStyle);
    },
    beginPath() {
      points = [];
    },
    moveTo: addPoint,
    lineTo: addPoint,
    fill() {
      recording.creases.push({ blend: this.globalCompositeOperation, points, stops: this.fillStyle.stops });
    },
  } as unknown as PaintRenderingContext2D;
}

function render(colors: string[], values: Record<string, string | number> = {}): Recording {
  const recording: Recording = { sheets: [], creases: [] };
  const properties = {
    get: (name: string) => values[name.replace('--tp-pal-gradient-', '')],
    getAll: () => colors,
  } as unknown as StylePropertyMapReadOnly;

  new PalGradientPaintlet().paint(recordingContext(recording), { width: 400, height: 300 }, properties);

  return recording;
}

describe('PalGradientPaintlet', () => {
  it('paints the sheet in the first colour and lets the others take turns on the creases', () => {
    const { sheets, creases } = render(['white', 'red', 'blue'], { lines: 3 });

    expect(sheets).toEqual(['white']);
    expect(creases.map(({ stops }) => /from (\w+)/.exec(stops[0])?.[1])).toEqual(['red', 'blue', 'red']);
  });

  it('starts a crease at `depth` and fades it out completely', () => {
    const { stops } = render(['white', 'red'], { lines: 1, depth: 0.5 }).creases[0];

    expect(stops[0]).toContain('alpha * 0.500');
    expect(stops[stops.length - 1]).toContain('alpha * 0.000');
  });

  it('paints only the sheet with a single colour or no lines', () => {
    expect(render(['white']).creases).toHaveLength(0);
    expect(render(['white', 'red'], { lines: 0 }).creases).toHaveLength(0);
  });

  it('caps the number of creases', () => {
    expect(render(['white', 'red'], { lines: 1000 }).creases).toHaveLength(60);
  });

  it('falls back to source-over for an unknown blend', () => {
    expect(render(['white', 'red'], { blend: 'difference' }).creases[0].blend).toBe('difference');
    expect(render(['white', 'red'], { blend: 'nope' }).creases[0].blend).toBe('source-over');
  });

  it('loops seamlessly: offset 1 matches offset 0', () => {
    const positions = (offset: number) => render(['white', 'red'], { offset }).creases.flatMap(({ points }) => points.flat());
    const start = positions(0);

    positions(1).forEach((value, i) => expect(value).toBeCloseTo(start[i], 6));
    expect(positions(0.4)).not.toEqual(start);
  });
});
