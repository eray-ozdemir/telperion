import { BehaviorSubject, type Observable } from 'rxjs';

/**
 * Reads what an Observable has to say right now: the last value it emits while being subscribed, or
 * `fallback` when it emits none. It subscribes and leaves at once.
 *
 * For code that needs a value and not a stream, such as the snapshot of React's `useSyncExternalStore`.
 * It suits sources that replay their state: a `BehaviorSubject`, a `ReplaySubject`, a `shareReplay()`.
 * A cold source does its work for this one read, and an asynchronous one always gives `fallback`.
 *
 * ```ts
 * import { currentValue } from '@telperion/rx-utils/current-value';
 *
 * const theme = currentValue(theme$, 'light');
 * ```
 *
 * @param source The Observable to read
 * @param fallback The answer when nothing is emitted synchronously
 * @returns The last synchronous value or `fallback`; throws the error when the source errors at once
 */
export function currentValue<T, Fallback>(source: Observable<T>, fallback: Fallback): T | Fallback {
  const latest = new BehaviorSubject<T | Fallback>(fallback);

  source.subscribe(latest).unsubscribe();

  return latest.value;
}
