import { lastValueFrom, NEVER, of, Subject, take, throwError } from 'rxjs';

import { deferAbortable } from './defer-abortable';

/** Starts work, and keeps the signal of each subscription */
function withSignals<T>(start: (signal: AbortSignal) => T) {
  const signals: AbortSignal[] = [];

  return {
    signals,
    start: (signal: AbortSignal) => {
      signals.push(signal);

      return start(signal);
    },
  };
}

describe('deferAbortable', () => {
  it('emits a value, a Promise\'s value and an Observable\'s values', async () => {
    await expect(lastValueFrom(deferAbortable(() => 1))).resolves.toBe(1);
    await expect(lastValueFrom(deferAbortable(async () => 2))).resolves.toBe(2);
    await expect(lastValueFrom(deferAbortable(() => of(2, 3)))).resolves.toBe(3);
  });

  it('starts nothing before subscription, and anew for each one', () => {
    const { signals, start } = withSignals(() => NEVER);
    const work$ = deferAbortable(start);

    expect(signals).toHaveLength(0);

    work$.subscribe().unsubscribe();
    work$.subscribe();

    expect(signals.map(({ aborted }) => aborted)).toEqual([true, false]);
  });

  it('aborts when the subscriber leaves while a Promise is pending', () => {
    const { signals, start } = withSignals(() => new Promise<never>(() => undefined));
    const subscription = deferAbortable(start).subscribe();

    expect(signals[0].aborted).toBe(false);
    subscription.unsubscribe();
    expect(signals[0].aborted).toBe(true);
  });

  it('aborts when an operator ends it early', () => {
    const values = new Subject<number>();
    const { signals, start } = withSignals(() => values);

    deferAbortable(start).pipe(take(1)).subscribe();
    values.next(1);

    expect(signals[0].aborted).toBe(true);
  });

  it('does not abort after the work completed or failed', () => {
    const done = withSignals(() => of(1));
    const failed = withSignals(() => throwError(() => new Error('failed')));

    deferAbortable(done.start).subscribe().unsubscribe();
    deferAbortable(failed.start).subscribe({ error: () => undefined }).unsubscribe();

    expect(done.signals[0].aborted).toBe(false);
    expect(failed.signals[0].aborted).toBe(false);
  });

  it('errors instead of throwing when the work throws', async () => {
    await expect(lastValueFrom(deferAbortable((): number => {
      throw new Error('thrown');
    }))).rejects.toThrow('thrown');
  });
});
