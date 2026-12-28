// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { documentOrder } from './document-order';

describe('documentOrder', () => {
  it('sorts nodes by their place in the document, parents before children', () => {
    document.body.innerHTML = '<ul><li id="a"><b id="b"></b></li><li id="c"></li></ul>';

    const [a, b, c] = ['a', 'b', 'c'].map(id => document.getElementById(id)!);

    expect([c, b, a].sort(documentOrder)).toEqual([a, b, c]);
  });
});
