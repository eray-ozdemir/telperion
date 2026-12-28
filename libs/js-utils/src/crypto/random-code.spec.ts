import { READABLE_ALPHABET, randomCode } from './random-code';

/** Makes `crypto.getRandomValues` give these numbers, one a call */
function draws(...numbers: number[]): jest.SpyInstance {
  return numbers.reduce(
    (spy, number) => spy.mockImplementationOnce(array => (array as Uint32Array).fill(number)),
    jest.spyOn(crypto, 'getRandomValues'),
  );
}

describe('Random Code Function', () => {
  afterEach(() => jest.restoreAllMocks());

  it('should have the given length and only readable characters by default', () => {
    expect(randomCode(9)).toMatch(new RegExp(`^[${READABLE_ALPHABET}]{9}$`));
    expect(randomCode(1)).toHaveLength(1);
  });

  it('should choose from the given alphabet, by whole characters', () => {
    expect(randomCode(6, '0123456789')).toMatch(/^\d{6}$/);
    expect([...randomCode(20, '🍎🍋')].every(character => ['🍎', '🍋'].includes(character))).toBe(true);
  });

  it('should reach every character about equally often', () => {
    const code = randomCode(21_000);
    const counts = [...READABLE_ALPHABET].map(character => code.split(character).length - 1);

    // 1000 of each are expected, with a standard deviation of about 31
    expect(Math.min(...counts)).toBeGreaterThan(750);
    expect(Math.max(...counts)).toBeLessThan(1250);
  });

  it('should draw again what would favour the first characters', () => {
    // 2 ** 32 is 1 more than a multiple of 3, so the last number is one too many
    const spy = draws(2 ** 32 - 1, 2 ** 32 - 2);

    expect(randomCode(1, 'abc')).toBe('c');
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it.each([0, -1, 1.5, NaN, Infinity])('should refuse the length %s', length => {
    expect(() => randomCode(length)).toThrow(RangeError);
  });

  it.each(['', 'a', 'abca'])('should refuse the alphabet "%s"', alphabet => {
    expect(() => randomCode(4, alphabet)).toThrow(RangeError);
  });

  it('should have no look-alikes in the readable alphabet', () => {
    expect(READABLE_ALPHABET).not.toMatch(/[0125abegiloqsuz]/);
    expect(new Set(READABLE_ALPHABET).size).toBe(21);
  });
});
