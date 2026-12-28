import { afterRenderEffect, Directive, ElementRef, inject, input, untracked } from '@angular/core';
import { from, of } from 'rxjs';

import { DialogPresence } from './dialog-presence';
import type { DialogSignal } from './dialog-signal';

/** What `[tngDialog]` needs from its element: the interface of the native `<dialog>`, `close` event included */
export type NativeDialog = HTMLElement & Pick<HTMLDialogElement, 'open' | 'showModal' | 'close'>;

/**
 * Shows an element as a modal while a {@link dialogSignal} has a target. The element is a native `<dialog>`, or any
 * other with its interface: `showModal()`, `close()`, `open` and a `close` event.
 *
 * - It opens after the content for the target is rendered, so `autofocus` in it works.
 * - When the user closes the element (`Esc`, a `form[method=dialog]`), the state closes too.
 * - `shown` of the state keeps the target until the closing animation of the element is over.
 */
@Directive({
  selector: '[tngDialog]',
  host: { '(close)': 'closed()' },
})
export class DialogDirective {
  /** The state of the dialog */
  readonly tngDialog = input.required<DialogSignal<unknown>>();

  readonly #element = inject<ElementRef<NativeDialog>>(ElementRef).nativeElement;

  constructor() {
    afterRenderEffect({
      write: () => {
        const dialog = this.tngDialog();

        (dialog() === null ? this.#close : this.#show)(dialog);
      },
    });

    // A removed element, or one that gets another state, does not hold the target of this one
    afterRenderEffect({
      earlyRead: onCleanup => {
        const presence = DialogPresence.for(this.tngDialog());

        onCleanup(() => presence.leave(this.#element, of(null)));
      },
    });
  }

  /** The element closed. Its event is a task late: one that was opened again in the meantime is not closed */
  protected closed(): void {
    if (!this.#element.open) this.tngDialog().close();
  }

  readonly #show = (dialog: DialogSignal<unknown>): void => {
    DialogPresence.for(dialog).enter(this.#element);

    if (!this.#element.open) this.#element.showModal();
  };

  readonly #close = (dialog: DialogSignal<unknown>): void => {
    if (this.#element.open) this.#element.close();
    untracked(() => DialogPresence.for(dialog).leave(this.#element, from(DialogDirective.animated(this.#element))));
  };

  /** Resolves when the closing animation of the element is over; an endless one is not waited for */
  private static animated(element: Element): Promise<unknown> {
    const ending = element.getAnimations().filter(({ effect }) => Number.isFinite(effect?.getComputedTiming().endTime));

    return Promise.allSettled(ending.map(({ finished }) => finished));
  }
}
