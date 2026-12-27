import { concat, firstValueFrom, lastValueFrom, type Observable, of, Subject, throwError, toArray } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WebLocksUnavailableError } from './errors';
import { FakeLocks } from './testing';
import { WebLock } from './web-lock';

const settled = () => new Promise<void>(resolve => setTimeout(resolve));

describe('WebLock', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('requests nothing before it is subscribed', async () => {
    const locks = new FakeLocks();
    const lock = new WebLock('lock', { locks: locks.context() });

    lock.hold();
    lock.free();
    await settled();

    expect(await firstValueFrom(lock.held())).toBe(false);
  });

  it('is held by one context at a time, and passes on when it is let go or its context dies', async () => {
    const locks = new FakeLocks();
    const [a, b, c] = [locks.context(), locks.context(), locks.context()];
    const holders: string[] = [];
    const first = new WebLock('lock', { locks: a }).hold().subscribe(() => holders.push('a'));

    new WebLock('lock', { locks: b }).hold().subscribe(() => holders.push('b'));
    new WebLock('lock', { locks: c }).hold().subscribe(() => holders.push('c'));

    await settled();
    expect(holders).toEqual(['a']);

    first.unsubscribe();
    await settled();
    expect(holders).toEqual(['a', 'b']);

    b.die();
    await settled();
    expect(holders).toEqual(['a', 'b', 'c']);
  });

  it('keeps locks of other names apart', async () => {
    const locks = new FakeLocks().context();
    const other = vi.fn();

    new WebLock('lock', { locks }).hold().subscribe();
    new WebLock('other', { locks }).hold().subscribe(other);
    await settled();

    expect(other).toHaveBeenCalledTimes(1);
  });

  it('leaves the queue on unsubscribe', async () => {
    const locks = new FakeLocks().context();
    const lock = new WebLock('lock', { locks });
    const dropped = vi.fn();
    const holder = lock.hold().subscribe();
    const waiting = lock.hold().subscribe({ next: dropped, error: dropped });

    await settled();
    waiting.unsubscribe();
    holder.unsubscribe();
    await settled();

    expect(dropped).not.toHaveBeenCalled();
    expect(await locks.query()).toEqual({ held: [], pending: [] });
  });

  it('says once that nobody holds it, and does not keep it', async () => {
    const lock = new WebLock('lock', { locks: new FakeLocks().context() });
    const observer = { next: vi.fn(), complete: vi.fn() };
    const holder = lock.hold().subscribe();

    lock.free().subscribe(observer);
    await settled();
    expect(await firstValueFrom(lock.held())).toBe(true);
    expect(observer.next).not.toHaveBeenCalled();

    holder.unsubscribe();
    await settled();
    expect(observer.next).toHaveBeenCalledTimes(1);
    expect(observer.complete).toHaveBeenCalledTimes(1);
    expect(await firstValueFrom(lock.held())).toBe(false);
  });

  it('says it is free only after those who waited before', async () => {
    const lock = new WebLock('lock', { locks: new FakeLocks().context() });
    const free = vi.fn();
    const first = lock.hold().subscribe();
    const second = lock.hold().subscribe();

    lock.free().subscribe(free);
    first.unsubscribe();
    await settled();
    expect(free).not.toHaveBeenCalled();

    second.unsubscribe();
    await settled();
    expect(free).toHaveBeenCalledTimes(1);
  });

  it.each(['hold', 'free', 'held'] as const)('errors in %s() where there are no Web Locks', async method => {
    vi.stubGlobal('navigator', {});
    await expect(lastValueFrom<unknown>(new WebLock('lock')[method]())).rejects.toThrow(WebLocksUnavailableError);

    vi.stubGlobal('navigator', undefined);
    await expect(lastValueFrom<unknown>(new WebLock('lock')[method]())).rejects.toThrow(WebLocksUnavailableError);
  });

  it('passes on an error of the browser', async () => {
    const error = new DOMException('sandboxed', 'SecurityError');
    const locks = { request: () => Promise.reject(error), query: () => Promise.reject(error) };
    const lock = new WebLock('lock', { locks });

    await expect(firstValueFrom(lock.hold())).rejects.toBe(error);
    await expect(firstValueFrom(lock.held())).rejects.toBe(error);
  });

  describe('run()', () => {
    const lockOf = () => new WebLock('lock', { locks: new FakeLocks().context() });
    const isHeld = (lock: WebLock) => firstValueFrom(lock.held());

    it('calls the work only once it holds the lock, on each subscription', async () => {
      const lock = lockOf();
      const work = vi.fn(async () => isHeld(lock));
      const holder = lock.hold().subscribe();
      const run$ = lock.run(work);

      await settled();
      expect(work).not.toHaveBeenCalled();

      const first = firstValueFrom(run$);

      await settled();
      expect(work).not.toHaveBeenCalled();

      holder.unsubscribe();
      await expect(first).resolves.toBe(true);
      expect(work).toHaveBeenCalledTimes(1);

      await lastValueFrom(run$);
      expect(work).toHaveBeenCalledTimes(2);
    });

    it('relays every value, and lets go when the work completes', async () => {
      const lock = lockOf();
      const work = new Subject<number>();
      const observer = { next: vi.fn(), complete: vi.fn() };

      lock.run(() => work).subscribe(observer);
      await settled();
      work.next(1);
      work.next(2);
      await settled();
      expect(observer.next.mock.calls).toEqual([[1], [2]]);
      expect(observer.complete).not.toHaveBeenCalled();
      expect(await isHeld(lock)).toBe(true);

      work.complete();
      await settled();
      expect(observer.complete).toHaveBeenCalledTimes(1);
      expect(await isHeld(lock)).toBe(false);
    });

    it.each<[string, () => Promise<number> | Observable<number>, number[]]>([
      ['a Promise', async () => 1, [1]],
      ['a synchronous Observable', () => of(1, 2, 3), [1, 2, 3]],
      ['an empty Observable', () => of(), []],
    ])('completes and lets go after %s', async (_, work, values) => {
      const lock = lockOf();

      await expect(lastValueFrom(lock.run(work).pipe(toArray()))).resolves.toEqual(values);
      await settled();
      expect(await isHeld(lock)).toBe(false);
    });

    it.each<[string, (error: Error) => Promise<number> | Observable<number>]>([
      ['rejects', error => Promise.reject(error)],
      ['errors', error => concat(of(1), throwError(() => error))],
      ['throws', error => { throw error; }],
    ])('passes on the error and lets go when the work %s', async (_, fail) => {
      const lock = lockOf();
      const error = new Error('boom');
      const work = vi.fn(() => fail(error));

      await expect(lastValueFrom(lock.run(work, { unavailable: 'run' }))).rejects.toBe(error);
      await settled();
      expect(await isHeld(lock)).toBe(false);
      expect(work).toHaveBeenCalledTimes(1);
    });

    it('leaves the queue on unsubscribe, and never starts the work', async () => {
      const locks = new FakeLocks().context();
      const lock = new WebLock('lock', { locks });
      const work = vi.fn(async () => 1);
      const error = vi.fn();
      const holder = lock.hold().subscribe();
      const waiting = lock.run(work).subscribe({ error });

      await settled();
      waiting.unsubscribe();
      expect((await locks.query()).pending).toEqual([]);

      holder.unsubscribe();
      await settled();
      expect(work).not.toHaveBeenCalled();
      expect(error).not.toHaveBeenCalled();
    });

    it('stops the work and lets go on unsubscribe', async () => {
      const lock = lockOf();
      const work = new Subject<number>();
      const running = lock.run(() => work).subscribe();

      await settled();
      expect(work.observed).toBe(true);

      running.unsubscribe();
      expect(work.observed).toBe(false);
      await settled();
      expect(await isHeld(lock)).toBe(false);
    });

    it('runs the work of two contexts one after the other', async () => {
      const locks = new FakeLocks();
      const [a, b] = [new Subject<string>(), new Subject<string>()];
      const works = { a: vi.fn(() => a), b: vi.fn(() => b) };
      const values: string[] = [];

      new WebLock('lock', { locks: locks.context() }).run(works.a).subscribe(value => values.push(value));
      new WebLock('lock', { locks: locks.context() }).run(works.b).subscribe(value => values.push(value));
      await settled();
      expect(works.a).toHaveBeenCalledTimes(1);
      expect(works.b).not.toHaveBeenCalled();

      a.next('a');
      a.complete();
      await settled();
      expect(works.b).toHaveBeenCalledTimes(1);

      b.next('b');
      expect(values).toEqual(['a', 'b']);
    });

    it.each([undefined, {}, { unavailable: 'error' }] as const)('errors without starting the work where there are no Web Locks, with the options %o', async options => {
      vi.stubGlobal('navigator', {});

      const work = vi.fn(async () => 1);

      await expect(lastValueFrom(new WebLock('lock').run(work, options))).rejects.toThrow(WebLocksUnavailableError);
      expect(work).not.toHaveBeenCalled();
    });

    it('runs the work without the lock where there are no Web Locks, when told to', async () => {
      vi.stubGlobal('navigator', {});

      const work = vi.fn(() => of(1, 2));

      await expect(lastValueFrom(new WebLock('lock').run(work, { unavailable: 'run' }).pipe(toArray()))).resolves.toEqual([1, 2]);
      expect(work).toHaveBeenCalledTimes(1);
    });

    it.each([
      ['with locks', () => ({ locks: new FakeLocks().context() })],
      ['without locks', () => ({})],
    ])('does not take an error of the work for missing locks, %s', async (_, navigator) => {
      vi.stubGlobal('navigator', navigator());

      const error = new WebLocksUnavailableError();
      const work = vi.fn(() => Promise.reject(error));

      await expect(lastValueFrom(new WebLock('lock').run(work, { unavailable: 'run' }))).rejects.toBe(error);
      expect(work).toHaveBeenCalledTimes(1);
    });

    it('passes on an error of the browser without starting the work', async () => {
      const error = new DOMException('sandboxed', 'SecurityError');
      const locks = { request: () => Promise.reject(error), query: () => Promise.reject(error) };
      const work = vi.fn(async () => 1);

      await expect(lastValueFrom(new WebLock('lock', { locks }).run(work, { unavailable: 'run' }))).rejects.toBe(error);
      expect(work).not.toHaveBeenCalled();
    });
  });

  it('uses navigator.locks by default', async () => {
    vi.stubGlobal('navigator', { locks: new FakeLocks().context() });

    await expect(firstValueFrom(new WebLock('lock').hold())).resolves.toBeUndefined();
  });
});
