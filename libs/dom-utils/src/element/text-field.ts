/**
 * A CSS selector of the elements the keyboard types text into: text-like `<input>`s, `<textarea>` and
 * editable content. Characters, `Space` and `Home` / `End` are theirs, so a shortcut on an element
 * around one leaves those keys to it.
 *
 * ```ts
 * import { TEXT_FIELD_SELECTOR } from '@telperion/dom-utils/element/text-field';
 *
 * host.addEventListener('keydown', event => {
 *   if ((event.composedPath()[0] as Element).matches?.(TEXT_FIELD_SELECTOR) && event.key.length === 1) return;
 *   // … a type-ahead of the host
 * });
 * ```
 */
export const TEXT_FIELD_SELECTOR = 'input:not([type="button"], [type="checkbox"], [type="radio"], [type="submit"], [type="reset"], [type="image"], [type="range"], [type="color"], [type="file"], [type="hidden"]), textarea, [contenteditable]:not([contenteditable="false"])';
