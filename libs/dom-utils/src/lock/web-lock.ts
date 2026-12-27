import { catchError, defer, dematerialize, map, materialize, Observable, of, switchMap, take, throwError } from 'rxjs';

import { WebLocksUnavailableError } from '@telperion/dom-utils/lock/errors';
import { deferMaybeAsync } from '@telperion/rx-utils/defer-maybe-async';

/**
 * The part of `navigator.locks` that {@link WebLock} uses
 */
export type WebLockManager = Pick<LockManager, 'request' | 'query'>;

/**
 * Options of {@link WebLock}
 */
export interface WebLockOptions {
  /**
   * The locks to use, e.g. a context of `FakeLocks` in tests
   *
   * @default navigator.locks
   */
  locks?: WebLockManager;
}

/**
 * Options of {@link WebLock.run}
 */
export interface WebLockRunOptions {
  /**
   * What happens where there are no Web Locks: `error` errors with {@link WebLocksUnavailableError} and never starts
   * the work, `run` runs it without the lock, as if this context were the only one
   *
   * @default 'error'
   */
  unavailable?: 'error' | 'run';
}

/**
 * A Web Lock of the origin by name, as Observables: held for as long as you are subscribed.
 *
 * Every context of the origin (tabs, frames, workers, Service Workers) shares the names. The browser frees the lock of
 * a context that is closed or crashes, so locks elect one leader among tabs and tell the others when it is gone.
 *
 * - Every method returns a cold Observable: nothing is requested before you subscribe, and each subscription is a
 *   request of its own, also within one context.
 * - Where there are no Web Locks, every method errors with {@link WebLocksUnavailableError}, unless {@link run} is told
 *   to go on without the lock. Errors of the browser itself (e.g. a `SecurityError` in a sandboxed frame) are
 *   passed on.
 *
 * ```ts
 * import { WebLock } from '@telperion/dom-utils/lock';
 * import { switchMap } from 'rxjs';
 *
 * // One tab at a time keeps the connection; the next one takes over when it closes
 * new WebLock('my-app/leader').hold().pipe(switchMap(() => connection$)).subscribe();
 * ```
 */
export class WebLock {
  /** Emits once the lock is granted, and keeps it until unsubscribe */
  static #granted(locks: WebLockManager, name: string, mode: LockMode): Observable<void> {
    return new Observable<void>(subscriber => {
      const waiting = new AbortController();
      const released = new Promise<void>(resolve => subscriber.add(resolve));

      // Leaves the queue; without effect once the lock is granted
      subscriber.add(() => waiting.abort());

      locks
        .request(name, { mode, signal: waiting.signal }, () => {
          subscriber.next();

          return released;
        })
        // Also when the lock is taken away with `steal`
        .catch((error: unknown) => subscriber.error(error));
    });
  }

  /** What {@link run} does instead of waiting for the lock, where there are no Web Locks */
  static readonly #withoutLocks: Record<NonNullable<WebLockRunOptions['unavailable']>, (error: WebLocksUnavailableError) => Observable<void>> = {
    error: error => throwError(() => error),
    run: () => of(undefined),
  };

  /** The locks, looked up on every subscription; an error where there are none */
  readonly #locks$: Observable<WebLockManager>;

  /**
   * @param name The name of the lock, shared by the whole origin: start it with the app's name, e.g. `my-app/leader`
   * @param options The locks to use instead of `navigator.locks`
   */
  constructor(readonly name: string, { locks }: WebLockOptions = {}) {
    this.#locks$ = defer(() => {
      const available = locks ?? (globalThis.navigator as Partial<Navigator> | undefined)?.locks;

      return available ? of(available) : throwError(() => new WebLocksUnavailableError());
    });
  }

  /**
   * Waits for the lock, emits once when this subscription has it, and holds it until unsubscribe.
   *
   * - Never completes on its own.
   * - Unsubscribing while it waits leaves the queue.
   * - Errors with an `AbortError` when other code takes the lock away with the `steal` option.
   */
  hold(): Observable<void> {
    return this.#request('exclusive');
  }

  /**
   * Waits for the lock, runs `work` while it is held, and relays all its values. The lock is let go when the work
   * completes or errors, or when you unsubscribe.
   *
   * ```ts
   * import { WebLock } from '@telperion/dom-utils/lock';
   * import { fromFetch } from 'rxjs/fetch';
   *
   * // One tab at a time refreshes the session, also in browsers without Web Locks
   * new WebLock('my-app/refresh')
   *   .run(() => fromFetch('/api/session/refresh', { method: 'POST' }), { unavailable: 'run' })
   *   .subscribe();
   * ```
   *
   * - `work` is called once per subscription, and only when the lock is held. Check in it whether the context that had
   *   the lock before already did the job.
   * - Unsubscribing while it waits leaves the queue, and the work never starts.
   * - Unsubscribing while it runs unsubscribes from the work and lets the lock go. A Promise cannot be cancelled: it goes
   *   on without the lock, so return an Observable when that matters.
   * - Errors of the work and of the browser are passed on and never start the work again; `unavailable` is only about
   *   missing Web Locks. When other code takes the lock away with the `steal` option, it unsubscribes from the work and
   *   errors with an `AbortError`.
   * - Do not wait for the same lock inside the work: it would wait for itself.
   *
   * @param work Starts the work and returns its Promise or Observable
   * @param options What to do where there are no Web Locks
   */
  run<T>(work: () => Promise<T> | Observable<T>, { unavailable = 'error' }: WebLockRunOptions = {}): Observable<T> {
    return this.hold().pipe(
      // Before the work joins the stream, so an error of the work never gets here
      catchError((error: unknown) => (error instanceof WebLocksUnavailableError ? WebLock.#withoutLocks[unavailable](error) : throwError(() => error))),
      // `hold` never completes: the work's completion travels as a value and ends the whole stream, which lets go
      switchMap(() => deferMaybeAsync(work).pipe(materialize())),
      dematerialize(),
    );
  }

  /**
   * Emits once nobody holds the lock, then completes. The lock is not kept.
   *
   * It waits in the same queue as {@link hold}: when another context waited for the lock before, that one gets it
   * first, and this emits only after that one let go too.
   */
  free(): Observable<void> {
    return this.#request('shared').pipe(take(1));
  }

  /**
   * Emits whether somebody, in this context or another one, holds the lock now, then completes.
   *
   * It is a snapshot that may be outdated when it arrives: to do something only while nobody else does, use
   * {@link hold}.
   */
  held(): Observable<boolean> {
    return this.#locks$.pipe(
      switchMap(locks => locks.query()),
      map(({ held = [] }) => held.some(({ name }) => name === this.name)),
    );
  }

  #request(mode: LockMode): Observable<void> {
    return this.#locks$.pipe(switchMap(locks => WebLock.#granted(locks, this.name, mode)));
  }
}
