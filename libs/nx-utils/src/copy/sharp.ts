import type { SharpConstructor } from 'sharp';
import sharpModule = require('sharp');

/**
 * `sharp`, typed as what `require` returns: the function itself. With `moduleResolution: node`, TypeScript
 * reads the types of sharp's ES module instead, where the function is the default export.
 */
export const sharp = sharpModule as unknown as SharpConstructor;
