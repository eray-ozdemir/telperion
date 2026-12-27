import { deferMaybeAsync } from '@telperion/rx-utils/defer-maybe-async';
import { catchError, defaultIfEmpty, defer, EMPTY, endWith, ignoreElements, map, type Observable, of, takeLast, takeUntil, tap } from 'rxjs';

import type { ActionOptions, ActionSuccess, ActionWork } from '../action.types';
import type { Call } from './call';
import type { Command } from './lanes';

/**
 * Does the work of a call and tells how it went. Ends without a word, and aborts the work, when the call is dropped.
 */
export function doWork<Input, Result>(work: ActionWork<Input, Result>, call: Call<Input, Result>): Observable<Command<Input, Result>> {
  const { input } = call;

  return abortable(signal => work(input, { signal })).pipe(
    takeLast(1),
    defaultIfEmpty(undefined as Result),
    map((value): Command<Input, Result> => ({ type: 'worked', call, success: { input, value } })),
    catchError((error: unknown) => of<Command<Input, Result>>({ type: 'settled', call, result: { input, error } })),
    takeUntil(call.reply),
  );
}

/**
 * Does what comes after the work of a call, then settles it, also when that fails
 */
export function doAfter<Input, Result>(
  after: NonNullable<ActionOptions<Input, Result>['after']>,
  call: Call<Input, Result>,
  success: ActionSuccess<Input, Result>,
): Observable<Command<Input, Result>> {
  return deferMaybeAsync(() => after(success.value, success.input)).pipe(
    ignoreElements(),
    catchError(() => EMPTY),
    endWith<Command<Input, Result>>({ type: 'settled', call, result: success }),
    takeUntil(call.reply),
  );
}

/**
 * Runs `start` on subscribe and aborts its signal when the subscriber leaves before the end. After
 * the end the signal stays quiet: the result may still use it, as the body of a `fetch` response does.
 */
function abortable<Result>(start: (signal: AbortSignal) => Promise<Result> | Observable<Result>): Observable<Result> {
  return defer(() => {
    const controller = new AbortController();

    return deferMaybeAsync(() => start(controller.signal)).pipe(tap({ unsubscribe: () => controller.abort() }));
  });
}
