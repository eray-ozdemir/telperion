import { inject, Injector, type Signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { type ActionSignal, isActionSuccess } from '@telperion/ng-pack/action-signal';
import { distinctUntilChanged, filter, map, mergeMap, NEVER, of, share, startWith, Subject, switchMap, take } from 'rxjs';

import { DialogPresence } from './dialog-presence';

/** What {@link dialogSignal} uses of an `actionSignal`: any action is one, whatever its input and result */
export type DialogAction = Pick<ActionSignal<unknown, unknown>, 'reset' | 'started' | 'settled'>;

/**
 * What a dialog is about, as a signal: its target while it is open, `null` while it is closed.
 *
 * - `open(target)` — opens it for `target`, or gives an open one another target; forgets the last result and error of its action
 * - `close()` — closes it; does nothing while it is closed. A run in flight goes on
 * - `shown` — the target for the content: as the signal itself, but it stays until a dialog bound with
 *   `[tngDialog]` has left the screen, so the content does not vanish from a dialog that is fading out
 *
 * `open` and `close` are safe to pass around, they do not use `this`.
 *
 * @template T What the dialog is about; leave it out for a dialog about nothing in particular
 */
export type DialogSignal<T = void> = Signal<T | null> & {
  open(target: T): void;
  close(): void;
  readonly shown: Signal<T | null>;
};

/**
 * Creates the state of a dialog that asks about something: which item it is about, or `null` while it is closed.
 *
 * Give it the action the dialog runs: opening resets the action, so an old error is not shown again, and a
 * successful run closes the dialog. A failed run leaves it open, with its `message` on screen, to try again. Only a
 * run that was started since the dialog was opened closes it, not one that is still going on for an earlier target.
 *
 * It knows no dialog component. `[tngDialog]` binds it to an element with the interface of the native `<dialog>`;
 * bind any other by hand, to `dialog() !== null` and `dialog.close()`.
 *
 * @example
 * ```ts
 * readonly remove = actionSignal({ request: (id: string, { http }) => http.delete<void>(`/api/members/${id}`) });
 * readonly removing = dialogSignal<Member>(this.remove);
 * ```
 * ```html
 * <button (click)="removing.open(member)">Remove</button>
 *
 * <dialog [tngDialog]="removing">
 *   @if (removing.shown(); as member) {
 *     <p>Remove {{ member.name }}?</p>
 *     @if (remove.message(); as message) { <p role="alert">{{ message }}</p> }
 *     <button (click)="removing.close()">Keep</button>
 *     <button [disabled]="remove.pending()" (click)="remove.run(member.id)">Remove</button>
 *   }
 * </dialog>
 * ```
 *
 * @param action The action whose success closes the dialog
 * @param injector Needed outside an injection context
 */
export function dialogSignal<T = void>(action?: DialogAction, injector: Injector = inject(Injector)): DialogSignal<T> {
  const targets = new Subject<T | null>();
  const presence = new DialogPresence();
  const succeeded = action ? succeededSince(action) : () => NEVER;
  // Each opening listens for a success of its own; closing, or another target, stops listening
  const target$ = targets.pipe(
    switchMap(target => (target === null ? of(null) : succeeded().pipe(startWith(target)))),
    distinctUntilChanged(),
    share(),
  );
  const shown$ = target$.pipe(switchMap(target => (target === null ? presence.gone().pipe(map(() => null)) : of(target))));
  const shown = toSignal(shown$, { initialValue: null, injector });
  const target = toSignal(target$, { initialValue: null, injector });

  return Object.assign(DialogPresence.attach(target, presence), {
    open: (next: T) => {
      action?.reset();
      targets.next(next);
    },
    close: () => targets.next(null),
    shown,
  });
}

/** Emits `null` once a run that starts after the subscription succeeds */
function succeededSince({ started, settled }: DialogAction) {
  const succeeded = settled.pipe(filter(isActionSuccess));

  return () => started.pipe(
    mergeMap(input => succeeded.pipe(filter(result => result.input === input))),
    take(1),
    map(() => null),
  );
}
