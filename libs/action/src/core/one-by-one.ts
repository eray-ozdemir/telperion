import { defer, exhaustMap, type MonoTypeOperatorFunction, tap } from 'rxjs';

/**
 * Hands on one value at a time: a value that arrives while the subscriber still handles an earlier
 * one waits until it is done. They are handed on in a loop, so a long chain of values that each
 * cause the next does not grow the stack.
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

function* drain<T>(values: T[]): Generator<T> {
  while (values.length > 0) yield values.shift() as T;
}
