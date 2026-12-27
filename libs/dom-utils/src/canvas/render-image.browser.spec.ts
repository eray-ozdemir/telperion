import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { renderImage, type RenderImageOptions } from './render-image';

/**
 * A font made for this spec (fontTools), of boxes for letters: `i` is half an em wide, and a whole em in Turkish text
 * (`locl`); `ğ` is 0.7 em
 */
const FONT = 'url(data:font/woff2;base64,d09GMgABAAAAAAFoAAsAAAAAAzAAAAEeAAEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAHEoGYAA8CmxYATYCJAMQCwoABCAFZgcgG00CAB6Dbdu4TLY48fW2WF87nqf2+527u19lOmIZb5SioVoMpET600kNpkPlDTvtPLECjgPL2rVzDtj0VTi52U73o4EPJjgA2O08ge5iTyyPoywMMdB0h2ZG1JGip7OnPykYO3Iu79k5A4HcO6uM6TpB3pdiBAJBNEEMRV9ERC3P8NfTmPWAu6vwEln3ulvqni8AwJ6goGKrCraaM/Q1UbxEdh31ge7jvwCggSEaltgCGohLa2XSmxAzrNpFO9+VO+Kfb4qXQRDKx92TLMzfsNYf+H6UcE5TP8sOVQFhW//j3Hn9lBHQfDnPr/MpLTvn0aIDirSruRYQIwQUAyNV2kisLftazB1cKPnysurFge+yG3QOLeWFU2lcRpkdBgAA)';

describe('renderImage', () => {
  const options: RenderImageOptions = { name: 'card.png', width: 40, height: 20 };
  const { lang } = document.documentElement;
  // As a font service splits a typeface: the Turkish letters are in a file of their own
  let faces: { latin: FontFace; turkish: FontFace };
  const widthOf = async (text: string, fonts: RenderImageOptions['fonts']) => {
    const widths: number[] = [];

    await renderImage({ ...options, fonts }, context => {
      context.font = '100px Card';
      widths.push(context.measureText(text).width);
    });

    return widths[0];
  };

  beforeEach(() => {
    faces = {
      latin: new FontFace('Card', FONT, { unicodeRange: 'U+0-FF' }),
      turkish: new FontFace('Card', FONT, { unicodeRange: 'U+100-17F' }),
    };
    Object.values(faces).forEach(face => document.fonts.add(face));
  });

  afterEach(() => {
    Object.values(faces).forEach(face => document.fonts.delete(face));
    document.documentElement.lang = lang;
  });

  it('gives what was drawn as a file', async () => {
    const file = await renderImage(options, context => {
      context.fillStyle = '#ff0000';
      context.fillRect(0, 0, 40, 20);
    });
    const image = await createImageBitmap(file);
    const context = Object.assign(document.createElement('canvas'), { width: 40, height: 20 }).getContext('2d')!;

    context.drawImage(image, 0, 0);

    expect(file).toBeInstanceOf(File);
    expect(file).toMatchObject({ name: 'card.png', type: 'image/png' });
    expect([image.width, image.height]).toEqual([40, 20]);
    expect([...context.getImageData(20, 10, 1, 1).data]).toEqual([255, 0, 0, 255]);
  });

  it('writes the type and quality it is asked for', async () => {
    const draw = (context: CanvasRenderingContext2D) => {
      const gradient = context.createLinearGradient(0, 0, 400, 400);

      gradient.addColorStop(0, 'red');
      gradient.addColorStop(1, 'blue');
      context.fillStyle = gradient;
      context.fillRect(0, 0, 400, 400);
    };
    const jpeg = { name: 'card.jpg', type: 'image/jpeg', width: 400, height: 400 };
    const [low, high] = await Promise.all([0.1, 1].map(quality => renderImage({ ...jpeg, quality }, draw)));

    expect(low.type).toBe('image/jpeg');
    expect(low.size).toBeLessThan(high.size);
  });

  it('loads the font files of the characters it is given', async () => {
    expect(await widthOf('iğ', [{ font: '100px Card', text: 'iğ' }])).toBeCloseTo(120);
    expect([faces.latin.status, faces.turkish.status]).toEqual(['loaded', 'loaded']);
  });

  it('draws text in the language of the page', async () => {
    document.documentElement.lang = 'tr';

    // More than one letter: WebKit measures a single one without its language
    expect(await widthOf('iii', [{ font: '100px Card', text: 'i' }])).toBeCloseTo(300);
  });

  it('has the canvas in the document while drawing, never shown, and removes it', async () => {
    const style = Object.assign(document.createElement('style'), { textContent: 'canvas { display: block !important }' });
    const seen: unknown[] = [];

    document.head.append(style);
    await renderImage(options, async ({ canvas }) => {
      await Promise.resolve();
      seen.push(canvas.isConnected, getComputedStyle(canvas).display);
    });
    style.remove();

    expect(seen).toEqual([true, 'none']);
    expect(document.querySelector('canvas')).toBeNull();
  });

  it('rejects with the error of the drawing, and removes the canvas', async () => {
    const error = new Error('No image');

    await expect(renderImage(options, () => Promise.reject(error))).rejects.toBe(error);
    expect(document.querySelector('canvas')).toBeNull();
  });

  it('rejects instead of giving a PNG in place of a type the browser cannot write', async () => {
    await expect(renderImage({ ...options, type: 'image/unknown' }, () => undefined)).rejects.toThrow('cannot write image/unknown');
  });

  it('rejects when the browser cannot encode the canvas', async () => {
    await expect(renderImage({ ...options, width: 0 }, () => undefined)).rejects.toThrow('0×20');
  });
});
