import { Subject } from 'rxjs';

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
});
