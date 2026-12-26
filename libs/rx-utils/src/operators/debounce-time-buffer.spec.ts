import { of } from 'rxjs';
import { TestScheduler } from 'rxjs/testing';

import { debounceTimeBuffer } from './debounce-time-buffer';

describe('debounceTimeBuffer', () => {
  const scheduler = () => new TestScheduler((actual, expected) => expect(actual).toEqual(expected));

  it('groups values until the source is silent, with one subscription to it', () => {
    scheduler().run(({ cold, expectObservable, expectSubscriptions }) => {
      const source = cold('-a-b-c-----d-e------|');

      expectObservable(source.pipe(debounceTimeBuffer(3))).toBe('--------x-------y---(z|)', {
        x: ['a', 'b', 'c'],
        y: ['d', 'e'],
        z: [],
      });
      expectSubscriptions(source.subscriptions).toBe('^-------------------!');
    });
  });

  it('emits the values still waiting when the source completes', () => {
    scheduler().run(({ cold, expectObservable }) => {
      expectObservable(cold('-a-b|').pipe(debounceTimeBuffer(3))).toBe('----(x|)', { x: ['a', 'b'] });
    });
  });

  it('keeps every value of a source that emits and completes at once', () => {
    scheduler().run(({ expectObservable }) => {
      expectObservable(of('a', 'b').pipe(debounceTimeBuffer(3))).toBe('(x|)', { x: ['a', 'b'] });
    });
  });

  it('passes on an error of the source', () => {
    scheduler().run(({ cold, expectObservable }) => {
      expectObservable(cold('-a-#').pipe(debounceTimeBuffer(3))).toBe('---#');
    });
  });

  it('unsubscribes from the source with the output', () => {
    scheduler().run(({ cold, expectObservable, expectSubscriptions }) => {
      const source = cold('-a-b-c-d');

      expectObservable(source.pipe(debounceTimeBuffer(3)), '^---!').toBe('-----');
      expectSubscriptions(source.subscriptions).toBe('^---!');
    });
  });
});
