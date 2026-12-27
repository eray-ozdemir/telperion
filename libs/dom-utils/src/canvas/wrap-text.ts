/** Whether a text fits the width it is written in */
export type Fits = (text: string) => boolean;

const ELLIPSIS = '…';
/** White space a line may break at: all of it but the no-break spaces */
const BREAKS = /[^\S\u00a0\u2007\u202f\ufeff]+/;

/** Joins neighbours with `separator` as long as they fit together; a part that is too long alone stays alone */
function join(parts: readonly string[], separator: string, fits: Fits): string[] {
  return parts.reduce<string[]>((joined, part) => {
    const longer = [...joined.slice(-1), part].join(separator);

    return joined.length > 0 && fits(longer) ? joined.with(-1, longer) : [...joined, part];
  }, []);
}

/** The characters as a reader sees them: an emoji or a letter with its accents is one */
function charactersOf(text: string): string[] {
  return Array.from(new Intl.Segmenter().segment(text), ({ segment }) => segment);
}

/** The words of a text, split where a line may break; a no-break space keeps its neighbours in one word */
export function wordsOf(text: string): string[] {
  return text.split(BREAKS).filter(Boolean);
}

/** Puts words on lines; a word that is too long gets a line of its own, which it exceeds */
export function wrapWords(words: readonly string[], fits: Fits): string[] {
  return join(words, ' ', fits);
}

/** Cuts a word into pieces that fit */
export function breakWord(word: string, fits: Fits): string[] {
  return join(charactersOf(word), '', fits);
}

/** The longest start of `text` that fits with an ellipsis after it; empty when not even the ellipsis fits */
export function ellipsize(text: string, fits: Fits): string {
  const characters = charactersOf(text);

  return characters
    .map((_character, index) => `${characters.slice(0, characters.length - index).join('').trimEnd()}${ELLIPSIS}`)
    .concat(ELLIPSIS)
    .find(fits) ?? '';
}
