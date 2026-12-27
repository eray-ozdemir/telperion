import { asyncScheduler, BehaviorSubject, concat, EMPTY, NEVER, of, scheduled, Subject, throwError } from 'rxjs';

import { currentValue } from './current-value';

describe('currentValue', () => {
  it('gives the last value emitted while subscribing', () => {
    expect(currentValue(new BehaviorSubject('now'), 'none')).toBe('now');
    expect(currentValue(of(1, 2, 3), 0)).toBe(3);
    expect(currentValue(concat(of(1), NEVER), 0)).toBe(1);
  });

  it('gives the fallback when nothing is emitted at once', () => {
    expect(currentValue(NEVER, 'none')).toBe('none');
    expect(currentValue(EMPTY, 'none')).toBe('none');
    expect(currentValue(scheduled([1], asyncScheduler), 'none')).toBe('none');
  });

  it('keeps an emitted undefined, null and false apart from the fallback', () => {
    expect(currentValue(of(undefined), 'none')).toBeUndefined();
    expect(currentValue(of(null), 'none')).toBeNull();
    expect(currentValue(of(false), 'none')).toBe(false);
  });

  it('leaves the source at once', () => {
    const source = new Subject<number>();

    currentValue(source, 0);

    expect(source.observed).toBe(false);
  });

  it('throws the error of a source that errors at once', () => {
    expect(() => currentValue(throwError(() => new Error('failed')), 0)).toThrow('failed');
  });
});
