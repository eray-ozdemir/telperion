/**
 * Lower-case letters and digits that nobody takes for one another on paper: at most one of each look-alike group
 * (0/o, 1/i/l, 2/z, 5/s, 6/b, 9/g/q, u/v). Without vowels they hardly ever make words either. 21 characters, about 4.4
 * bits each.
 */
export const READABLE_ALPHABET = '346789cdfhjkmnprtvwxy';

/**
 * #### Random Code
 *
 * A random code for people to read, print or type: a voucher, an invitation, the address behind a QR code. Every
 * character of the alphabet is equally likely, and the random numbers are cryptographically secure.
 *
 * It needs `crypto.getRandomValues` only, which browsers have on plain-HTTP pages too, and Node.js 19+, Deno, Bun and
 * workers.
 *
 * A short code can be guessed: `length * Math.log2(alphabet.length)` is its strength in bits, about 40 for 9 characters
 * of {@link READABLE_ALPHABET}. Limit the attempts where codes are checked, and use a long random token (128 bits or
 * more), not a code, for sessions, API keys and other secrets. Codes can repeat too: keep them unique where they are
 * stored.
 *
 * * * *
 * Example:
 * ```typescript
 * import { randomCode } from "@telperion/js-utils/crypto";
 *
 * randomCode(9);               // e.g. 'k7xw3mhc9'
 * randomCode(6, '0123456789'); // e.g. '402913'
 * ```
 * * * *
 * @param length Number of characters, a positive integer
 * @param alphabet The characters to choose from: two or more, each once *(default {@link READABLE_ALPHABET})*
 * @returns The code
 * @throws RangeError when `length` is not a positive integer, or the alphabet is too short or repeats a character
 */
export function randomCode(length: number, alphabet: string = READABLE_ALPHABET): string {
  const characters = [...alphabet];

  if (!Number.isInteger(length) || length <= 0) {
    throw new RangeError(`randomCode needs a positive integer length, got ${length}`);
  }

  if (characters.length < 2 || new Set(characters).size < characters.length) {
    throw new RangeError('randomCode needs an alphabet of two or more characters, each of them once');
  }

  return Array.from({ length }, () => characters[randomBelow(characters.length)]).join('');
}

/**
 * A random whole number from 0 up to `limit`, without it. What lies past the last multiple of `limit` is drawn again:
 * its remainders would make the first numbers more likely.
 */
function randomBelow(limit: number): number {
  const [drawn] = crypto.getRandomValues(new Uint32Array(1));

  return drawn < 2 ** 32 - (2 ** 32 % limit) ? drawn % limit : randomBelow(limit);
}
