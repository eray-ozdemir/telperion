import { PaintRenderingContext2D, PaintSize } from '../paint.type';
import { registerPaintlet } from '../register';

/** An `x, y` position in px, on the element or on the surface. */
type RipplePoint = [x: number, y: number];

/** A point of the surface before the division by its depth `q`, which gives its place on the element. */
type RippleVertex = [x: number, y: number, q: number];

/** One wave: where it starts, how far it has come and what it looks like. */
interface RippleWave {
  origin: RipplePoint;
  /** Radius at `progress: 1`; not finite for `auto`. */
  radius: number;
  progress: number;
  color: string;
  fill: string;
}

/** What the waves share. Angles are in radians. */
interface RippleConfig {
  density: number;
  waveWidth: number;
  trail: number;
  fade: number;
  rotateX: number;
  rotateY: number;
  /** `1 / perspective`; `0` without one. */
  depth: number;
  light: number;
  lightAngle: number;
}

/** The tilted surface: from the surface to the element and back. */
interface RippleSurface {
  project(point: RipplePoint): RippleVertex;
  /** Where a projected point is on the element. */
  place(vertex: RippleVertex): RipplePoint;
  /** `undefined` where the surface does not reach, above its horizon. */
  locate(point: RipplePoint): RipplePoint | undefined;
}

/**
 * Ripple Paintlet
 * Circular waves that spread over a surface. Each wave has a place, a progress
 * and rings; the surface can lie flat in front of the viewer or be tilted away
 * like water, and a light can raise the rings.
 *
 * The properties marked as a list take one comma-separated item per wave. The
 * longest list gives the number of waves, and shorter ones start again from
 * their first item. `var()` works as an item, so every wave can have an
 * animated progress of its own.
 *
 * With `transparent` rings only the light draws them, which gives them soft
 * edges like water.
 *
 * With the defaults there is one wave in the middle that has already spread
 * over the whole element.
 *
 * Custom Properties:
 * - `--tp-ripple-color`: Colour of the rings, list (default: `#3498db`)
 * - `--tp-ripple-fill`: Colour of the disc inside the wave, list (default: `transparent`)
 * - `--tp-ripple-x`, `--tp-ripple-y`: Where the wave starts on the element, list (default: `50%`)
 * - `--tp-ripple-progress`: How far the wave has spread, 0 to 1; above 1 it goes on, list (default: `1`)
 * - `--tp-ripple-radius`: Radius in px at progress 1, or `auto` to cover the element, list (default: `auto`)
 * - `--tp-ripple-density`: Number of rings from the start of the wave to its radius, at most 200; `0` for none (default: `5`)
 * - `--tp-ripple-wave-width`: Width of a ring in px (default: `2`)
 * - `--tp-ripple-trail`: How far the rings follow the front before they fade out, as a fraction of the radius, or `none` to keep them all (default: `none`)
 * - `--tp-ripple-fade`: How much the wave fades on its way to progress 1, 0 to 1 (default: `0`)
 * - `--tp-ripple-rotate-x`, `--tp-ripple-rotate-y`: Tilt of the surface around the element's axes (default: `0deg`)
 * - `--tp-ripple-perspective`: Distance of the viewer in px, or `none` (default: `none`)
 * - `--tp-ripple-light`: Strength of the light on the rings, 0 to 1 (default: `0`)
 * - `--tp-ripple-light-angle`: Where the light comes from; `0deg` is the top, clockwise (default: `-45deg`)
 *
 * @example
 * ```css
 * @keyframes drop {
 *   from { --tp-ripple-progress: 0; }
 * }
 *
 * .pond {
 *   background-color: #0b4f6c;
 *   background-image: --tp-ripple();
 *   animation: drop 4s ease-out infinite;
 *   --tp-ripple-color: transparent;
 *   --tp-ripple-density: 12;
 *   --tp-ripple-wave-width: 14;
 *   --tp-ripple-trail: 0.4;
 *   --tp-ripple-fade: 1;
 *   --tp-ripple-light: 0.6;
 *   --tp-ripple-rotate-x: 55deg;
 *   --tp-ripple-perspective: 600px;
 * }
 * ```
 */
export class RipplePaintlet {
  static PROPERTIES = [
    { name: '--tp-ripple-color', syntax: '<color>#', inherits: true, initialValue: '#3498db' },
    { name: '--tp-ripple-fill', syntax: '<color>#', inherits: true, initialValue: 'transparent' },
    { name: '--tp-ripple-x', syntax: '<length-percentage>#', inherits: true, initialValue: '50%' },
    { name: '--tp-ripple-y', syntax: '<length-percentage>#', inherits: true, initialValue: '50%' },
    { name: '--tp-ripple-progress', syntax: '<number>#', inherits: true, initialValue: 1 },
    { name: '--tp-ripple-radius', syntax: 'auto | <length>#', inherits: true, initialValue: 'auto' },
    { name: '--tp-ripple-density', syntax: '<number>', inherits: true, initialValue: 5 },
    { name: '--tp-ripple-wave-width', syntax: '<number>', inherits: true, initialValue: 2 },
    { name: '--tp-ripple-trail', syntax: 'none | <number>', inherits: true, initialValue: 'none' },
    { name: '--tp-ripple-fade', syntax: '<number>', inherits: true, initialValue: 0 },
    { name: '--tp-ripple-rotate-x', syntax: '<angle>', inherits: true, initialValue: '0deg' },
    { name: '--tp-ripple-rotate-y', syntax: '<angle>', inherits: true, initialValue: '0deg' },
    { name: '--tp-ripple-perspective', syntax: 'none | <length>', inherits: true, initialValue: 'none' },
    { name: '--tp-ripple-light', syntax: '<number>', inherits: true, initialValue: 0 },
    { name: '--tp-ripple-light-angle', syntax: '<angle>', inherits: true, initialValue: '-45deg' },
  ];

  static get inputProperties(): string[] {
    return this.PROPERTIES.map((prop) => prop.name);
  }

  /** Most rings a wave can have. */
  #MAX_DENSITY = 200;

  /** Depth below which the surface is cut off: at 0 it passes through the viewer. */
  #NEAR = 0.05;

  /** Most strengths the light of a ring is drawn in. */
  #MAX_SHADES = 4;

  /** Px of a ring that one strength may cover; more shows as steps. A strength is used in four bands. */
  #SHADE_WIDTH = 12;

  paint(
    ctx: PaintRenderingContext2D,
    { width, height }: PaintSize,
    properties: StylePropertyMapReadOnly
  ): void {
    if (width <= 0 || height <= 0) return;

    const config = this.#getConfig(properties);
    const surface = this.#tilt(config, width, height);

    for (const wave of this.#getWaves(properties, width, height)) {
      const centre = surface.locate(wave.origin);

      if (centre && wave.progress > 0) this.#paintWave(ctx, surface, config, wave, centre, { width, height });
    }
  }

  #getConfig(properties: StylePropertyMapReadOnly): RippleConfig {
    const num = (key: string, fallback: number) => {
      const value = parseFloat(properties.get(`--tp-ripple-${key}`)?.toString() ?? '');

      return Number.isFinite(value) ? value : fallback;
    };
    const unit = (key: string) => Math.min(1, Math.max(0, num(key, 0)));
    const radians = (key: string, fallback: number) => (num(key, fallback) * Math.PI) / 180;
    // As in CSS transforms, the viewer is never closer than 1px.
    const perspective = Math.max(1, num('perspective', Infinity));

    return {
      density: Math.min(this.#MAX_DENSITY, Math.max(0, num('density', 5))),
      waveWidth: Math.max(0, num('wave-width', 2)),
      trail: Math.max(0, num('trail', Infinity)),
      fade: unit('fade'),
      rotateX: radians('rotate-x', 0),
      rotateY: radians('rotate-y', 0),
      depth: 1 / perspective,
      light: unit('light'),
      lightAngle: radians('light-angle', -45),
    };
  }

  /** One wave per item of the longest list; shorter lists start again. */
  #getWaves(properties: StylePropertyMapReadOnly, width: number, height: number): RippleWave[] {
    // A list property comes back as one value per item.
    const list = (key: string, fallback: string) => {
      const items = properties.getAll(`--tp-ripple-${key}`).map((item) => String(item).trim()).filter(Boolean);

      return items.length ? items : [fallback];
    };
    const lists = {
      color: list('color', '#3498db'),
      fill: list('fill', 'transparent'),
      x: list('x', '50%'),
      y: list('y', '50%'),
      progress: list('progress', '1'),
      radius: list('radius', 'auto'),
    };
    const count = Math.max(...Object.values(lists).map(({ length }) => length));

    return Array.from({ length: count }, (_, i) => {
      const item = (key: keyof typeof lists) => lists[key][i % lists[key].length];

      return {
        origin: [this.#toPx(item('x'), width), this.#toPx(item('y'), height)],
        radius: parseFloat(item('radius')),
        progress: parseFloat(item('progress')),
        color: item('color'),
        fill: item('fill'),
      };
    });
  }

  /** Px of a computed length-percentage: `20%`, `12px` or `calc(20% - 12px)`. */
  #toPx(value: string, size: number): number {
    return [...value.matchAll(/([-+]?)\s*([\d.]+(?:e[-+]?\d+)?)(px|%)/g)].reduce(
      (sum, [, sign, amount, unit]) => sum + Number(`${sign}1`) * parseFloat(amount) * (unit === '%' ? size / 100 : 1),
      0
    );
  }

  /** The surface through the middle of the element, turned like `perspective() rotateX() rotateY()`. */
  #tilt({ rotateX, rotateY, depth }: RippleConfig, width: number, height: number): RippleSurface {
    const [cx, cy] = [width / 2, height / 2];
    const [sinX, cosX, sinY, cosY] = [Math.sin(rotateX), Math.cos(rotateX), Math.sin(rotateY), Math.cos(rotateY)];
    const depthAt = (u: number, v: number) => 1 - depth * (v * sinX - u * sinY * cosX);

    return {
      project: ([x, y]) => {
        const [u, v] = [x - cx, y - cy];

        return [u * cosY, v * cosX + u * sinY * sinX, depthAt(u, v)];
      },
      place: ([x, y, q]) => [cx + x / Math.max(this.#NEAR, q), cy + y / Math.max(this.#NEAR, q)],
      locate: ([x, y]) => {
        const [sx, sy] = [x - cx, y - cy];
        // The projection solved for u and v.
        const a = cosY - sx * depth * sinY * cosX;
        const b = sx * depth * sinX;
        const c = sinY * sinX - sy * depth * sinY * cosX;
        const d = cosX + sy * depth * sinX;
        const determinant = a * d - b * c;
        const [u, v] = [(sx * d - b * sy) / determinant, (a * sy - c * sx) / determinant];

        return Math.abs(determinant) > 1e-6 && depthAt(u, v) > this.#NEAR ? [u + cx, v + cy] : undefined;
      },
    };
  }

  #paintWave(
    ctx: PaintRenderingContext2D,
    surface: RippleSurface,
    { density, waveWidth, trail, fade, light, lightAngle }: RippleConfig,
    { radius, progress, color, fill }: RippleWave,
    centre: RipplePoint,
    { width, height }: PaintSize
  ): void {
    const reach = Number.isFinite(radius) ? Math.max(0, radius) : this.#coveringRadius(centre, width, height);
    const alpha = 1 - fade * Math.min(1, progress);
    const outline = (r: number) => this.#outline(surface, centre, r);

    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    this.#fillBetween(ctx, outline(reach * progress));

    const spacing = reach / density;
    const rings = Math.floor(density);
    const shades = Math.min(this.#MAX_SHADES, Math.max(1, Math.round(waveWidth / this.#SHADE_WIDTH)));
    const bands = light > 0 ? 4 * shades : 1;

    for (let ring = rings; ring > rings - this.#MAX_DENSITY; ring--) {
      const middle = reach * (progress - 1) + ring * spacing;
      const visible = 1 - ((rings - ring) * spacing) / (reach * trail);

      if (!(middle > 0 && visible > 0)) break;

      // The edges of the bands from the inner to the outer edge of the ring.
      const edges = Array.from({ length: bands + 1 }, (_, i) =>
        outline(Math.max(0, middle + (i / bands - 0.5) * waveWidth))
      );

      ctx.globalAlpha = alpha * visible;
      ctx.fillStyle = color;
      this.#fillBetween(ctx, edges[bands], edges[0]);

      if (light > 0) this.#lightRing(ctx, surface, centre, middle, edges, alpha * visible * light, lightAngle);
    }
  }

  /** Radius that covers the whole element from anywhere on it; at least its longer side. */
  #coveringRadius([x, y]: RipplePoint, width: number, height: number): number {
    return Math.max(width, height, Math.hypot(Math.max(x, width - x), Math.max(y, height - y)));
  }

  /**
   * Shade a ring like a round wave: the slope that faces the light is bright,
   * the one that faces away is dark. Around the ring the brightness follows the
   * angle to the light, which is a linear gradient across it.
   */
  #lightRing(
    ctx: PaintRenderingContext2D,
    surface: RippleSurface,
    centre: RipplePoint,
    radius: number,
    edges: RipplePoint[][],
    strength: number,
    angle: number
  ): void {
    const [towards, away] = this.#gradientLine(surface, centre, radius, angle);
    const top = (edges.length - 1) / 2;

    // The inner side faces the centre, so its light comes from the other end.
    for (const [side, from, to] of [[edges.slice(0, top + 1), away, towards], [edges.slice(top), towards, away]] as const) {
      const gradient = ctx.createLinearGradient(from[0], from[1], to[0], to[1]);

      gradient.addColorStop(0, 'rgb(255 255 255)');
      gradient.addColorStop(0.5, 'rgb(255 255 255 / 0)');
      gradient.addColorStop(0.5, 'rgb(0 0 0 / 0)');
      gradient.addColorStop(1, 'rgb(0 0 0)');
      ctx.fillStyle = gradient;

      // Steepest halfway up, so a band near the edge is as bright as its twin near the top.
      for (let band = 0; band < top / 2; band++) {
        ctx.globalAlpha = strength * Math.sin(((band + 0.5) / top) * Math.PI);
        this.#fillBetween(ctx, side[band], side[band + 1], side[top - 1 - band], side[top - band]);
      }
    }
  }

  /**
   * Ends of the gradient across a circle, from its lit to its dark side. A
   * tilted circle is squashed, and the gradient has to be squashed with it.
   */
  #gradientLine(
    surface: RippleSurface,
    [x, y]: RipplePoint,
    radius: number,
    angle: number
  ): [RipplePoint, RipplePoint] {
    const place = (dx: number, dy: number) => surface.place(surface.project([x + dx * radius, y + dy * radius]));
    const [left, right, top, bottom] = [place(-1, 0), place(1, 0), place(0, -1), place(0, 1)];
    const [cx, cy] = place(0, 0);
    // The projection near the circle, as a matrix with the columns a and b.
    const a = [(right[0] - left[0]) / 2, (right[1] - left[1]) / 2];
    const b = [(bottom[0] - top[0]) / 2, (bottom[1] - top[1]) / 2];
    const determinant = a[0] * b[1] - a[1] * b[0] || 1e-6;
    const [lx, ly] = [Math.sin(angle), -Math.cos(angle)];
    const gx = (b[1] * lx - a[1] * ly) / determinant;
    const gy = (a[0] * ly - b[0] * lx) / determinant;
    const length = gx * gx + gy * gy || 1;

    return [
      [cx + gx / length, cy + gy / length],
      [cx - gx / length, cy - gy / length],
    ];
  }

  /** A circle on the surface as a polygon on the element, cut off where the surface passes the viewer. */
  #outline(surface: RippleSurface, [x, y]: RipplePoint, radius: number): RipplePoint[] {
    // Close enough for the corners to stay out of sight; a multiple of 4 keeps the circle symmetric.
    const count = 4 * Math.min(45, Math.max(6, Math.ceil(1.5 * Math.sqrt(radius))));
    const vertices = Array.from({ length: count }, (_, i) => {
      const angle = (i / count) * Math.PI * 2;

      return surface.project([x + Math.cos(angle) * radius, y + Math.sin(angle) * radius]);
    });

    return vertices
      .flatMap((vertex, i) => this.#clip(vertices[(i || count) - 1], vertex))
      .map((vertex) => surface.place(vertex));
  }

  /** What is left of the edge between two vertices, without its start. */
  #clip(from: RippleVertex, to: RippleVertex): RippleVertex[] {
    const [fromInside, toInside] = [from[2] >= this.#NEAR, to[2] >= this.#NEAR];
    const t = (this.#NEAR - from[2]) / (to[2] - from[2]);
    const crossing = (): RippleVertex => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t, this.#NEAR];

    return [...(fromInside === toInside ? [] : [crossing()]), ...(toInside ? [to] : [])];
  }

  /** Fill the inside of an outline, or the areas between each two. */
  #fillBetween(ctx: PaintRenderingContext2D, ...outlines: RipplePoint[][]): void {
    ctx.beginPath();

    for (const outline of outlines) {
      outline.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.closePath();
    }

    ctx.fill('evenodd');
  }
}

// Auto-register the paintlet when module loads
// No built-in animation: animate the typed properties with CSS instead.
registerPaintlet({ name: 'tp-ripple', worklet: RipplePaintlet });
