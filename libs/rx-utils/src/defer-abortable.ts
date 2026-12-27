import { defer, type Observable, tap } from 'rxjs';

import { deferMaybeAsync } from './defer-maybe-async';
import type { MaybeAsync } from './from-maybe-async';

/**
 * Creates an Observable of work that listens to an `AbortSignal`, and aborts it when the subscriber leaves
 * before the work has ended.
 *
 * Like {@link deferMaybeAsync}, each subscription calls `start` and gets the value, the Promise's value or
 * the Observable's values; an error thrown by `start` errors the Observable. So a `fetch` becomes a request
 * that `switchMap`, `takeUntil` or an unsubscribe really cancels.
 *
 * ```ts
 * import { deferAbortable } from '@telperion/rx-utils/defer-abortable';
 *
 * const search = (term: string) => deferAbortable(async signal => {
 *   const response = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal });
 *
 *   return response.json();
 * });
 *
 * // A new term aborts the request of the last one
 * const results$ = term$.pipe(switchMap(search));
 * ```
 *
 * - The signal stays quiet once the work completed or failed: the result may still use it, as the body of a
 *   `fetch` response does.
 * - For an async iterable use `fromAbortable`: this one emits the iterable itself, whole.
 *
 * @param start Starts the work of one subscription with its signal
 * @returns The Observable of the work's values
 */
export function deferAbortable<T>(start: (signal: AbortSignal) => MaybeAsync<T>): Observable<T> {
  return defer(() => {
    const controller = new AbortController();

    return deferMaybeAsync(() => start(controller.signal)).pipe(tap({ unsubscribe: () => controller.abort() }));
  });
}
