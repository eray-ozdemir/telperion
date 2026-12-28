import { PaintRenderingContext2D, PaintSize } from '../paint.type';
import { registerPaintlet } from '../register';

/**
 * Configuration for the PAL Gradient Paintlet
 */
interface PalGradientConfig {
  colors: string[];
  lines: number;
  seed: number;
  depth: number;
  spread: number;
  drift: number;
  offset: number;
  blend: GlobalCompositeOperation;
}

/**
 * PAL Gradient Paintlet (Points And Lines)
 * Sharp creases that catch the light, like folded paper or layered glass.
 * Points are scattered over the element and a line runs through each pair of
 * neighbours. Every line is a crease: on one side its colour starts sharply
 * and fades out, the other side is left as it was.
 *
 * The first colour is the sheet itself and the others take turns on the
 * creases. With a single colour nothing would show, so give at least two.
 *
 * There is no built-in animation: every property is registered with a type,
 * so CSS animations and transitions interpolate it. Animating
 * `--tp-pal-gradient-offset` from `0` to `1` with `linear` timing moves every
 * point once around its place and loops seamlessly.
 *
 * Custom Properties:
 * - `--tp-pal-gradient-colors`: Comma-separated colours, the sheet first and then the creases (default: `#667eea, #764ba2, #f093fb, #4facfe`)
 * - `--tp-pal-gradient-lines`: Number of creases, at most 60 (default: `6`)
 * - `--tp-pal-gradient-seed`: Seed of the point positions (default: `4`)
 * - `--tp-pal-gradient-depth`: Strength of the colour at the crease, 0 to 1 (default: `0.7`)
 * - `--tp-pal-gradient-spread`: How far the colour reaches, as a fraction of the element's diagonal (default: `0.6`)
 * - `--tp-pal-gradient-drift`: How far the points move around their place, as a fraction of the element (default: `0.12`)
 * - `--tp-pal-gradient-offset`: Moves the points around their place; `1` is one full turn (default: `0`)
 * - `--tp-pal-gradient-blend`: Composite operation of the creases (default: `source-over`)
 *
 * @example
 * ```css
 * @keyframes fold {
 *   to { --tp-pal-gradient-offset: 1; }
 * }
 *
 * .hero {
 *   background-color: #0b1a2e;
 *   background-image: --tp-pal-gradient();
 *   animation: fold 40s linear infinite;
 *   --tp-pal-gradient-colors: #0b1a2e, #1b6ca8, #420039, #d72638;
 *   --tp-pal-gradient-lines: 7;
 * }
 * ```
 */
export class PalGradientPaintlet {
  static BLEND_MODES = ['source-over', 'lighter', 'screen', 'multiply', 'overlay', 'soft-light', 'difference'];

  static PAL_GRADIENT_DEFAULTS: PalGradientConfig = {
    colors: ['#667eea', '#764ba2', '#f093fb', '#4facfe'],
    lines: 6,
    seed: 4,
    depth: 0.7,
    spread: 0.6,
    drift: 0.12,
    offset: 0,
    blend: 'source-over',
  };

  static PROPERTIES = [
    {
      name: '--tp-pal-gradient-colors',
      syntax: '<color>#',
      inherits: true,
      initialValue: PalGradientPaintlet.PAL_GRADIENT_DEFAULTS.colors.join(', '),
    },
    ...(['lines', 'seed', 'depth', 'spread', 'drift', 'offset'] as const).map(key => ({
      name: `--tp-pal-gradient-${key}`,
      syntax: '<number>',
      inherits: true,
      initialValue: PalGradientPaintlet.PAL_GRADIENT_DEFAULTS[key],
    })),
    {
      name: '--tp-pal-gradient-blend',
      syntax: PalGradientPaintlet.BLEND_MODES.join(' | '),
      inherits: true,
      initialValue: PalGradientPaintlet.PAL_GRADIENT_DEFAULTS.blend,
    },
  ];

  static get inputProperties(): string[] {
    return this.PROPERTIES.map((prop) => prop.name);
  }

  /** Upper bound on creases. */
  #MAX_LINES = 60;

  /** How the colour fades away from the crease: `[position, strength]`. */
  #FADE = [[0, 1], [0.25, 0.6], [0.55, 0.22], [1, 0]];

  #getConfig(properties: StylePropertyMapReadOnly): PalGradientConfig {
    const d = PalGradientPaintlet.PAL_GRADIENT_DEFAULTS;
    const num = (key: string, fallback: number) => {
      const value = parseFloat(properties.get(`--tp-pal-gradient-${key}`)?.toString() ?? '');

      return Number.isFinite(value) ? value : fallback;
    };
    // A list property comes back as one value per item.
    const colors = properties.getAll('--tp-pal-gradient-colors').map((color) => String(color).trim()).filter(Boolean);
    const blend = properties.get('--tp-pal-gradient-blend')?.toString().trim() ?? '';

    return {
      colors: colors.length ? colors : d.colors,
      lines: Math.min(this.#MAX_LINES, Math.max(0, Math.round(num('lines', d.lines)))),
      seed: num('seed', d.seed),
      depth: Math.min(1, Math.max(0, num('depth', d.depth))),
      spread: Math.max(0, num('spread', d.spread)),
      drift: num('drift', d.drift),
      offset: num('offset', d.offset),
      blend: (PalGradientPaintlet.BLEND_MODES.includes(blend) ? blend : d.blend) as GlobalCompositeOperation,
    };
  }

  paint(
    ctx: PaintRenderingContext2D,
    { width, height }: PaintSize,
    properties: StylePropertyMapReadOnly
  ): void {
    if (width <= 0 || height <= 0) return;

    const config = this.#getConfig(properties);
    const [sheet, ...creases] = config.colors;
    const points = Array.from({ length: config.lines + 1 }, (_, i) => this.#point(config, i, width, height));

    ctx.fillStyle = sheet;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = config.blend;

    for (let i = 0; i < config.lines && creases.length; i++) {
      this.#paintCrease(ctx, config, points[i], points[i + 1], creases[i % creases.length], Math.hypot(width, height));
    }

    ctx.globalCompositeOperation = 'source-over';
  }

  /**
   * Position of a point: its seeded place, moved around it by `drift` and `offset`.
   */
  #point({ seed, drift, offset }: PalGradientConfig, index: number, width: number, height: number): [number, number] {
    const id = seed * 53 + index * 7;
    const angle = (this.#random(id + 2) + offset) * Math.PI * 2;

    return [
      (this.#random(id) + Math.cos(angle) * drift) * width,
      (this.#random(id + 1) + Math.sin(angle) * drift) * height,
    ];
  }

  /**
   * Fill the strip on one side of the line through both points: sharp at the
   * line, transparent `spread` away from it.
   */
  #paintCrease(
    ctx: PaintRenderingContext2D,
    { depth, spread }: PalGradientConfig,
    [ax, ay]: [number, number],
    [bx, by]: [number, number],
    color: string,
    diagonal: number
  ): void {
    const length = Math.hypot(bx - ax, by - ay) || 1;
    // Along the line, long enough to leave the element on both sides.
    const alongX = ((bx - ax) / length) * diagonal * 2;
    const alongY = ((by - ay) / length) * diagonal * 2;
    // Away from the line, to where the colour is gone.
    const awayX = (-(by - ay) / length) * diagonal * spread;
    const awayY = ((bx - ax) / length) * diagonal * spread;
    const gradient = ctx.createLinearGradient(ax, ay, ax + awayX, ay + awayY);

    for (const [position, strength] of this.#FADE) {
      gradient.addColorStop(position, `rgb(from ${color} r g b / calc(alpha * ${(strength * depth).toFixed(3)}))`);
    }

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(ax - alongX, ay - alongY);
    ctx.lineTo(ax + alongX, ay + alongY);
    ctx.lineTo(ax + alongX + awayX, ay + alongY + awayY);
    ctx.lineTo(ax - alongX + awayX, ay - alongY + awayY);
    ctx.fill();
  }

  /**
   * Seeded random number in [0, 1)
   */
  #random(seed: number): number {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;

    return x - Math.floor(x);
  }
}

// Auto-register the paintlet when module loads
// No built-in animation: animate the typed properties with CSS instead.
registerPaintlet({
  name: 'tp-pal-gradient',
  worklet: PalGradientPaintlet,
});
