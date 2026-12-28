import { PaintRenderingContext2D, PaintSize } from '../paint.type';
import { registerPaintlet } from '../register';

/** An `x, y` position in px, or in grid cells before it is scaled. */
type MeshPoint = [x: number, y: number];

/**
 * Lightness, a and b of a colour in OKLab, each multiplied by the colour's
 * weight, and the weight itself. Mixing these four plainly and dividing by the
 * mixed weight gives the heavier colour more of the way.
 */
type WeightedColor = [l: number, a: number, b: number, weight: number];

/**
 * Configuration for the Mesh Gradient Paintlet
 */
interface MeshGradientConfig {
  colors: string[];
  weights: number[];
  columns: number;
  warp: number;
  seed: number;
  offset: number;
  step: number;
}

/**
 * Mesh Gradient Paintlet
 * A grid of colours whose points are pushed out of place, with the colours
 * flowing smoothly between them along the bent grid lines. Colours are mixed
 * in OKLab, so neighbours stay clean in between instead of turning grey.
 *
 * `--tp-mesh-gradient-colors` fills the grid row by row; the number of rows
 * follows from the number of colours and columns. The border points only slide
 * along their own edge, so the mesh always covers the whole element.
 *
 * `--tp-mesh-gradient-weights` makes single colours look larger or smaller: a
 * colour with a higher weight than its neighbours takes up more of the way
 * towards them, up to their points. The points themselves stay in place.
 *
 * The mesh is opaque: the alpha of a colour is ignored. Use `opacity` or
 * `mask-image` on the element to let something shine through.
 *
 * There is no built-in animation: every property is registered with a type,
 * so CSS animations and transitions interpolate it. Animating
 * `--tp-mesh-gradient-offset` from `0` to `1` with `linear` timing moves every
 * point once around its place and loops seamlessly.
 *
 * Custom Properties:
 * - `--tp-mesh-gradient-colors`: Comma-separated colours of the grid points, row by row (default: 3 × 3 colours)
 * - `--tp-mesh-gradient-weights`: Comma-separated weights of the colours in the same order, 0.1 to 10; missing ones are `1` (default: `1`)
 * - `--tp-mesh-gradient-columns`: Colours per row, at least 2 (default: `3`)
 * - `--tp-mesh-gradient-warp`: How far the points leave the regular grid, 0 to 1 (default: `0.6`)
 * - `--tp-mesh-gradient-seed`: Seed of the point positions (default: `1`)
 * - `--tp-mesh-gradient-offset`: Moves the points around their place; `1` is one full turn (default: `0`)
 * - `--tp-mesh-gradient-step`: Height in px of the strips the mesh is painted with; larger is cheaper but coarser (default: `4`)
 *
 * @example
 * ```css
 * @keyframes drift {
 *   to { --tp-mesh-gradient-offset: 1; }
 * }
 *
 * .hero {
 *   background-color: #8338ec;
 *   background-image: --tp-mesh-gradient();
 *   animation: drift 30s linear infinite;
 *   --tp-mesh-gradient-colors: #667eea, #764ba2, #f093fb, #4facfe, #ff9a9e, #fad0c4;
 *   --tp-mesh-gradient-columns: 3;
 * }
 * ```
 */
export class MeshGradientPaintlet {
  static MESH_GRADIENT_DEFAULTS: MeshGradientConfig = {
    colors: ['#667eea', '#764ba2', '#f093fb', '#4facfe', '#c77dff', '#ff9a9e', '#43e5d0', '#5b8def', '#fad0c4'],
    weights: [1],
    columns: 3,
    warp: 0.6,
    seed: 1,
    offset: 0,
    step: 4,
  };

  static PROPERTIES = [
    {
      name: '--tp-mesh-gradient-colors',
      syntax: '<color>#',
      inherits: true,
      initialValue: MeshGradientPaintlet.MESH_GRADIENT_DEFAULTS.colors.join(', '),
    },
    {
      name: '--tp-mesh-gradient-weights',
      syntax: '<number>#',
      inherits: true,
      initialValue: MeshGradientPaintlet.MESH_GRADIENT_DEFAULTS.weights.join(', '),
    },
    {
      name: '--tp-mesh-gradient-columns',
      syntax: '<integer>',
      inherits: true,
      initialValue: MeshGradientPaintlet.MESH_GRADIENT_DEFAULTS.columns,
    },
    ...(['warp', 'seed', 'offset', 'step'] as const).map(key => ({
      name: `--tp-mesh-gradient-${key}`,
      syntax: '<number>',
      inherits: true,
      initialValue: MeshGradientPaintlet.MESH_GRADIENT_DEFAULTS[key],
    })),
  ];

  static get inputProperties(): string[] {
    return this.PROPERTIES.map((prop) => prop.name);
  }

  /**
   * Farthest a point moves at `warp: 1`, in cells. Below half a cell, so two
   * neighbours never swap places and fold the mesh.
   */
  #MAX_SHIFT = 0.45;

  /** Lightest and heaviest a colour can be; beyond it the way to the next colour turns into a hard edge. */
  #WEIGHT_RANGE = [0.1, 10];

  /** Points sampled along a strip in each cell; even, as a strip is painted in two halves. */
  #SAMPLES = 8;

  /** Px a strip reaches under the next one, so no seam shows between them. */
  #OVERLAP = 2;

  /** Px the mesh reaches out of the element on every side. */
  #BLEED = 1;

  #getConfig(properties: StylePropertyMapReadOnly): MeshGradientConfig {
    const d = MeshGradientPaintlet.MESH_GRADIENT_DEFAULTS;
    const num = (key: string, fallback: number) => {
      const value = parseFloat(properties.get(`--tp-mesh-gradient-${key}`)?.toString() ?? '');

      return Number.isFinite(value) ? value : fallback;
    };
    // A list property comes back as one value per item.
    const list = (key: string) =>
      properties.getAll(`--tp-mesh-gradient-${key}`).map((item) => String(item).trim()).filter(Boolean);
    const colors = list('colors');

    return {
      colors: colors.length ? colors : d.colors,
      weights: list('weights').map(parseFloat),
      columns: Math.max(2, Math.round(num('columns', d.columns))),
      warp: Math.min(1, Math.max(0, num('warp', d.warp))),
      seed: num('seed', d.seed),
      offset: num('offset', d.offset),
      step: Math.max(1, num('step', d.step)),
    };
  }

  paint(
    ctx: PaintRenderingContext2D,
    { width, height }: PaintSize,
    properties: StylePropertyMapReadOnly
  ): void {
    if (width <= 0 || height <= 0) return;

    const config = this.#getConfig(properties);
    const rows = Math.max(2, Math.ceil(config.colors.length / config.columns));
    const colors = config.colors.map((color, i) => this.#toWeighted(ctx, color, config.weights[i]));
    const points = this.#gridPoints(config, rows, width, height);
    // The last colour fills up an incomplete last row.
    const colorAt = (column: number, row: number) =>
      colors[Math.min(colors.length - 1, row * config.columns + column)];

    // Smoothed strip edges let a trace of what is below through where cells meet.
    ctx.fillStyle = this.#toHex(colors[Math.floor(colors.length / 2)]);
    ctx.fillRect(0, 0, width, height);

    for (let row = 0; row < rows - 1; row++) {
      for (let column = 0; column < config.columns - 1; column++) {
        this.#paintCell(
          ctx,
          points.slice(row, row + 4).map((line) => line.slice(column, column + 4)),
          [colorAt(column, row), colorAt(column + 1, row), colorAt(column, row + 1), colorAt(column + 1, row + 1)],
          config.step
        );
      }
    }
  }

  /**
   * OKLab numbers of any CSS colour, multiplied by its weight: the canvas
   * parses the mix and gives it back as `oklab(l a b)`.
   */
  #toWeighted(ctx: PaintRenderingContext2D, color: string, weight = 1): WeightedColor {
    const [lightest, heaviest] = this.#WEIGHT_RANGE;
    const w = Math.min(heaviest, Math.max(lightest, weight));

    ctx.fillStyle = `color-mix(in oklab, ${color}, ${color})`;

    const [l = 0, a = 0, b = 0] = (String(ctx.fillStyle).match(/none|-?[\d.]+(?:e[-+]?\d+)?/g) ?? [])
      .map((value) => parseFloat(value) || 0);

    return [l * w, a * w, b * w, w];
  }

  /**
   * The colour as sRGB hex, clipped to that gamut. The browser parses hex
   * several times faster than `oklab()`, and a mesh has thousands of stops.
   */
  #toHex([weightedL, weightedA, weightedB, weight]: WeightedColor): string {
    const lightness = weightedL / weight;
    const a = weightedA / weight;
    const b = weightedB / weight;
    const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
    const channel = (linear: number) => {
      const value = Math.min(1, Math.max(0, linear));

      return Math.round(255 * (value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055));
    };
    const red = channel(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s);
    const green = channel(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s);
    const blue = channel(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s);

    return `#${((1 << 24) | (red << 16) | (green << 8) | blue).toString(16).slice(1)}`;
  }

  /**
   * Grid points in px, with one extra line around the grid that continues it
   * outwards, so the curves have a direction at the border too. The mesh
   * reaches `BLEED` px out of the element, which keeps its smoothed outer edge
   * out of sight.
   */
  #gridPoints({ columns, warp, seed, offset }: MeshGradientConfig, rows: number, width: number, height: number): MeshPoint[][] {
    const shift = warp * this.#MAX_SHIFT;
    const inside = (index: number, count: number) => (index > 0 && index < count - 1 ? 1 : 0);
    const extend = <T>(items: T[], outwards: (edge: T, inner: T) => T): T[] => [
      outwards(items[0], items[1]),
      ...items,
      outwards(items[items.length - 1], items[items.length - 2]),
    ];
    const mirror = (edge: MeshPoint, inner: MeshPoint): MeshPoint => [2 * edge[0] - inner[0], 2 * edge[1] - inner[1]];
    const grid = Array.from({ length: rows }, (_, row) =>
      extend(
        Array.from({ length: columns }, (_, column): MeshPoint => {
          const id = seed * 97 + row * 31 + column;
          const x = column + inside(column, columns) * shift * Math.cos((this.#random(id) + offset) * Math.PI * 2);
          const y = row + inside(row, rows) * shift * Math.sin((this.#random(id + 0.5) + offset) * Math.PI * 2);

          return [
            (x / (columns - 1)) * (width + 2 * this.#BLEED) - this.#BLEED,
            (y / (rows - 1)) * (height + 2 * this.#BLEED) - this.#BLEED,
          ];
        }),
        mirror
      )
    );

    return extend(grid, (edge, inner) => edge.map((point, i) => mirror(point, inner[i])));
  }

  /**
   * Paint one cell as thin curved strips from top to bottom. The paint worklet
   * has no access to pixels, so each strip is a path filled with a linear
   * gradient along it.
   */
  #paintCell(
    ctx: PaintRenderingContext2D,
    points: MeshPoint[][],
    [topLeft, topRight, bottomLeft, bottomRight]: WeightedColor[],
    step: number
  ): void {
    // Counted on the cell's own height, as warped cells differ in size.
    const corners = [points[1][1], points[1][2], points[2][1], points[2][2]].map(([, y]) => y);
    const strips = Math.max(4, Math.ceil((Math.max(...corners) - Math.min(...corners)) / step));
    const across = Array.from({ length: this.#SAMPLES + 1 }, (_, i) => this.#curveWeights(i / this.#SAMPLES));
    const lineAt = (v: number) => {
      const down = this.#curveWeights(v);
      const controls = [0, 1, 2, 3].map((column) => this.#weigh(down, points.map((line) => line[column])));

      return across.map((weights) => this.#weigh(weights, controls));
    };
    let top = lineAt(0);

    for (let strip = 0; strip < strips; strip++) {
      const bottom = lineAt((strip + 1) / strips);
      const v = this.#ease((strip + 0.5) / strips);

      this.#paintStrip(ctx, top, bottom, this.#mix(topLeft, bottomLeft, v), this.#mix(topRight, bottomRight, v));
      top = bottom;
    }
  }

  /**
   * Paint the area between two curves. It is split into two halves, each with
   * its own gradient direction, so the gradient follows a bent strip.
   */
  #paintStrip(ctx: PaintRenderingContext2D, top: MeshPoint[], bottom: MeshPoint[], left: WeightedColor, right: WeightedColor): void {
    const half = this.#SAMPLES / 2;

    for (const from of [0, half]) {
      const to = from + half;
      const centre = (i: number): MeshPoint => [(top[i][0] + bottom[i][0]) / 2, (top[i][1] + bottom[i][1]) / 2];
      const [x0, y0] = centre(from);
      const [x1, y1] = centre(to);
      const dx = x1 - x0;
      const dy = y1 - y0;
      const lengthSq = dx * dx + dy * dy || 1;
      const gradient = ctx.createLinearGradient(x0, y0, x1, y1);
      let position = 0;

      ctx.beginPath();

      for (let i = from; i <= to; i++) {
        const [x, y] = centre(i);
        const color = this.#mix(left, right, this.#ease(i / this.#SAMPLES));

        // Where the sample projects onto the gradient line, kept increasing.
        position = Math.min(1, Math.max(position, ((x - x0) * dx + (y - y0) * dy) / lengthSq));
        gradient.addColorStop(position, this.#toHex(color));
        ctx.lineTo(top[i][0] + (i === to ? this.#OVERLAP : 0), top[i][1]);
      }

      for (let i = to; i >= from; i--) {
        ctx.lineTo(bottom[i][0] + (i === to ? this.#OVERLAP : 0), bottom[i][1] + this.#OVERLAP);
      }

      ctx.fillStyle = gradient;
      ctx.fill();
    }
  }

  /**
   * Seeded random number in [0, 1)
   */
  #random(seed: number): number {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;

    return x - Math.floor(x);
  }

  /** Smooth 0 → 1 ramp that is flat at both ends, so no crease shows at the grid lines. */
  #ease(t: number): number {
    return t * t * (3 - 2 * t);
  }

  #mix(from: WeightedColor, to: WeightedColor, t: number): WeightedColor {
    return [
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t,
      from[2] + (to[2] - from[2]) * t,
      from[3] + (to[3] - from[3]) * t,
    ];
  }

  /** Weights of four neighbouring points on a Catmull-Rom curve, at `t` between the middle two. */
  #curveWeights(t: number): number[] {
    return [
      0.5 * (-t + 2 * t * t - t * t * t),
      0.5 * (2 - 5 * t * t + 3 * t * t * t),
      0.5 * (t + 4 * t * t - 3 * t * t * t),
      0.5 * (t * t * t - t * t),
    ];
  }

  #weigh(weights: number[], points: MeshPoint[]): MeshPoint {
    return [
      weights[0] * points[0][0] + weights[1] * points[1][0] + weights[2] * points[2][0] + weights[3] * points[3][0],
      weights[0] * points[0][1] + weights[1] * points[1][1] + weights[2] * points[2][1] + weights[3] * points[3][1],
    ];
  }
}

// Auto-register the paintlet when module loads
// No built-in animation: animate the typed properties with CSS instead.
registerPaintlet({
  name: 'tp-mesh-gradient',
  worklet: MeshGradientPaintlet,
});
