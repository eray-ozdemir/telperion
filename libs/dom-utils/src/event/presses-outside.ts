import { abortableGenerator } from '@telperion/js-utils/async-iterator/abortable-generator';
import { AbortableQueue } from '@telperion/js-utils/async-iterator/abortable-queue';

import type { EventsOptions } from '@telperion/dom-utils/event/event-iterator';

/**
 * Iterates the pointer presses (`pointerdown`) outside an element with `for await`: what closes a
 * menu or panel that the browser does not light-dismiss (a `manual` popover).
 *
 * - A press counts as inside when the element is on its composed path, so presses in its shadow
 *   tree and in its slotted content are inside.
 * - It listens on the element's document in the capture phase, so a press whose propagation is
 *   stopped still counts.
 * - Listening starts when it is called and ends like {@link events}: by aborting `signal`, `break`,
 *   `return()` or `throw`.
 *
 * ```ts
 * import { pressesOutside } from '@telperion/dom-utils/event/presses-outside';
 *
 * for await (const _ of pressesOutside(menu, { signal })) menu.hidePopover();
 * ```
 *
 * @param element The element whose outside is watched
 * @param options The signal that ends the iteration, and whether to keep only the latest press
 * @returns An async generator of the presses outside
 */
export function pressesOutside(element: Element, { signal, latestOnly = false }: EventsOptions = {}): AsyncGenerator<PointerEvent, void, undefined> {
  return abortableGenerator(signal, ended => {
    const queue = new AbortableQueue<PointerEvent>({ signal: ended, latestOnly });

    element.ownerDocument.addEventListener('pointerdown', event => {
      if (!event.composedPath().includes(element)) queue.push(event);
    }, { capture: true, signal: ended });

    return queue;
  });
}
