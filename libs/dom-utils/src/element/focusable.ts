/**
 * A CSS selector of the elements that can take the focus by themselves: links, buttons, form fields,
 * `<iframe>`, `<summary>`, editable content and elements with a `tabindex`. A match may still be
 * disabled, hidden or taken out with `tabindex="-1"`: check that where it matters.
 *
 * ```ts
 * import { FOCUSABLE_SELECTOR } from '@telperion/dom-utils/element/focusable';
 *
 * // Whether a press landed on something that takes the focus itself
 * const focusable = (event.target as Element).closest(FOCUSABLE_SELECTOR) !== null;
 * ```
 */
export const FOCUSABLE_SELECTOR = 'a[href], area[href], button, input:not([type="hidden"]), select, textarea, iframe, summary, [contenteditable]:not([contenteditable="false"]), [tabindex]';
