import { drain } from '@telperion/js-utils/array/drain';
import { defer, exhaustMap, type MonoTypeOperatorFunction, tap } from 'rxjs';

/**
 * Hands on one value at a time: a value that arrives while the subscriber still handles an earlier one
 * waits until that is done. For a stream whose subscriber feeds it, such as commands that cause commands.
 *
 * Without it, a value emitted from inside a subscriber is handled in the middle of the earlier one, and
 * with several subscribers the later ones get the two in the wrong order.
 *
 * - Everything stays synchronous: a value that arrives while nothing is handled passes at once.
 * - Waiting values are handed on in a loop, so a long chain of values that each cause the next does not
 *   grow the stack, which `concatMap` would.
 * - Completion waits for the waiting values; an error passes at once and drops them.
 *
 * It waits for the subscriber's synchronous work only. To wait for asynchronous work, use `concatMap`.
 *
 * @example
 * ```ts
 * import { Subject } from 'rxjs';
 * import { oneByOne } from '@telperion/rx-utils/operators';
 *
 * const steps$ = new Subject<number>();
 *
 * steps$.pipe(oneByOne()).subscribe(step => {
 *   console.log(step, 'starts');
 *   if (step < 2) steps$.next(step + 1);
 *   console.log(step, 'ends');
 * });
 *
 * steps$.next(1); // 1 starts, 1 ends, 2 starts, 2 ends
 * ```
 *
 * @returns An operator that emits the source's values, each once the earlier one was handled
 */
export function oneByOne<T>(): MonoTypeOperatorFunction<T> {
  return source => defer(() => {
    const waiting: T[] = [];

    return source.pipe(
      tap(value => waiting.push(value)),
      // While a value is handled, later ones only join the ones being drained
      exhaustMap(() => drain(waiting)),
    );
  });
}
