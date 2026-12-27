import { drain } from './drain';

describe('Drain Function', () => {
  it('should hand out the items in order and leave the array empty', () => {
    const array = [1, 2, 3];

    expect([...drain(array)]).toEqual([1, 2, 3]);
    expect(array).toEqual([]);
  });

  it('should hand out items added meanwhile', () => {
    const array = [1];
    const taken: number[] = [];

    for (const item of drain(array)) {
      taken.push(item);
      if (item < 4) array.push(item + 1);
    }

    expect(taken).toEqual([1, 2, 3, 4]);
  });

  it('should remove an item before handing it out', () => {
    const array = ['a', 'b'];

    expect(drain(array).next().value).toBe('a');
    expect(array).toEqual(['b']);
  });

  it('should keep the rest when the loop stops early', () => {
    const array = [1, 2, 3];

    for (const item of drain(array)) if (item === 2) break;

    expect(array).toEqual([3]);
  });

  it('should hand out undefined items', () => {
    expect([...drain([undefined, 1])]).toEqual([undefined, 1]);
  });
});
