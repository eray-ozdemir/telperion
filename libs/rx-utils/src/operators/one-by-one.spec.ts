import { Subject, take } from 'rxjs';

import { oneByOne } from './one-by-one';

describe('oneByOne', () => {
  it('hands on a value only once the earlier one was handled', () => {
    const values = new Subject<number>();
    const order: string[] = [];

    values.pipe(oneByOne()).subscribe(value => {
      order.push(`${value} in`);

      if (value < 3) values.next(value + 1);
      order.push(`${value} out`);
    });
    values.next(1);
    values.next(9);

    expect(order).toEqual(['1 in', '1 out', '2 in', '2 out', '3 in', '3 out', '9 in', '9 out']);
  });

  it('does not grow the stack with a long chain', () => {
    const values = new Subject<number>();
    let last = 0;

    values.pipe(oneByOne()).subscribe(value => {
      last = value;
      if (value < 100_000) values.next(value + 1);
    });
    values.next(1);

    expect(last).toBe(100_000);
  });

  it('completes once the waiting values were handed on', () => {
    const values = new Subject<number>();
    const seen: (number | string)[] = [];

    values.pipe(oneByOne()).subscribe({
      next: value => {
        seen.push(value);
        if (value > 1) return;
        values.next(2);
        values.complete();
      },
      complete: () => seen.push('done'),
    });
    values.next(1);

    expect(seen).toEqual([1, 2, 'done']);
  });

  it('passes an error at once and drops what waits', () => {
    const values = new Subject<number>();
    const seen: (number | string)[] = [];

    values.pipe(oneByOne()).subscribe({
      next: value => {
        seen.push(value);
        values.next(2);
        values.error('failed');
      },
      error: error => seen.push(error),
    });
    values.next(1);

    expect(seen).toEqual([1, 'failed']);
  });

  it('hands on nothing after the subscriber left', () => {
    const values = new Subject<number>();
    const seen: number[] = [];

    values.pipe(oneByOne(), take(1)).subscribe(value => {
      seen.push(value);
      values.next(value + 1);
    });
    values.next(1);

    expect(seen).toEqual([1]);
    expect(values.observed).toBe(false);
  });

  it('keeps the waiting values of each subscriber apart', () => {
    const values = new Subject<number>();
    const shared = values.pipe(oneByOne());
    const first: number[] = [];
    const second: number[] = [];

    shared.subscribe(value => first.push(value));
    shared.subscribe(value => second.push(value));
    values.next(1);
    values.next(2);

    expect([first, second]).toEqual([[1, 2], [1, 2]]);
  });
});
