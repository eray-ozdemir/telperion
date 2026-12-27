/** A web font and the text drawn in it */
export interface CanvasFontText {
  /** A CSS font, e.g. `700 96px Inter`; the size does not matter */
  font: string;
  /** Every character drawn in the font: a web font may keep them in several files */
  text: string;
}

/** The picture to render */
export interface RenderImageOptions {
  /** The name of the file */
  name: string;
  /** In pixels */
  width: number;
  /** In pixels */
  height: number;
  /** The media type; `image/png` by default. Every browser writes PNG and JPEG, not every one WebP */
  type?: string;
  /** From 0 to 1, for a lossy type; the browser's own default when left out */
  quality?: number;
  /** The web fonts to load before drawing; a canvas does not load them itself */
  fonts?: readonly CanvasFontText[];
}

/** A canvas in the document that is never shown, whatever the page's CSS says about canvases */
function hiddenCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement('canvas'), { width, height });

  canvas.style.setProperty('display', 'none', 'important');
  document.body.append(canvas);

  return canvas;
}

function contextOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('This browser gives no 2D canvas context');
  }

  return context;
}

async function encode(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality));

  if (!blob) {
    throw new Error(`The browser could not encode a canvas of ${canvas.width}×${canvas.height} pixels`);
  }

  // It falls back to PNG without a word
  if (blob.type !== type) {
    throw new Error(`This browser cannot write ${type}, it gave ${blob.type}`);
  }

  return blob;
}

/**
 * Draws a picture on a canvas and gives it as a file, with its text in the right letters:
 *
 * - The web fonts are loaded first, for exactly the characters in `fonts`. A canvas does not wait for a font, and a
 *   font service may split one by script, so that `ğ` or `ş` is in another file than the basic Latin letters.
 * - The canvas is in the document while `draw` runs, though not shown. Only there does it know the page's language,
 *   which some fonts draw letters by, e.g. an `i` that keeps its dot in Turkish small capitals.
 *
 * Rejects when a font cannot be loaded, when `draw` fails, and when the browser cannot write the picture in `type`
 * (a canvas itself falls back to PNG silently). The canvas is removed in any case.
 *
 * ```ts
 * import { renderImage } from '@telperion/dom-utils/canvas';
 *
 * const file = await renderImage(
 *   { name: 'invitation.jpg', type: 'image/jpeg', width: 1080, height: 1350, fonts: [{ font: '700 96px Inter', text: title }] },
 *   context => {
 *     context.font = '700 96px Inter';
 *     context.fillText(title, 80, 200);
 *   },
 * );
 * ```
 *
 * @param options The file, the size of the picture and its fonts
 * @param draw Draws the picture; may be async, e.g. to wait for an image
 */
export async function renderImage(
  { name, width, height, type = 'image/png', quality, fonts = [] }: RenderImageOptions,
  draw: (context: CanvasRenderingContext2D) => void | Promise<void>,
): Promise<File> {
  await Promise.all(fonts.map(({ font, text }) => document.fonts.load(font, text)));

  const canvas = hiddenCanvas(width, height);

  try {
    await draw(contextOf(canvas));

    return new File([await encode(canvas, type, quality)], name, { type });
  } finally {
    canvas.remove();
  }
}
