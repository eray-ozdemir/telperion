// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';

import { pressesOutside } from './presses-outside';

const press = (target: Element) => target.dispatchEvent(new Event('pointerdown', { bubbles: true, composed: true }));

describe('pressesOutside', () => {
  afterEach(() => document.body.replaceChildren());

  it('yields presses outside the element and skips those inside it, its shadow tree included', async () => {
    const menu = document.body.appendChild(document.createElement('div'));
    const inner = menu.appendChild(document.createElement('span'));
    const shadowed = menu.attachShadow({ mode: 'open' }).appendChild(document.createElement('b'));
    const outside = document.body.appendChild(document.createElement('p'));
    const presses = pressesOutside(menu);

    press(inner);
    press(shadowed);
    press(outside);

    expect(((await presses.next()).value as Event).target).toBe(outside);
    await presses.return();
  });

  it('counts a press whose propagation is stopped', async () => {
    const menu = document.body.appendChild(document.createElement('div'));
    const outside = document.body.appendChild(document.createElement('p'));
    const presses = pressesOutside(menu);

    outside.addEventListener('pointerdown', event => event.stopPropagation());
    press(outside);

    expect((await presses.next()).done).toBe(false);
    await presses.return();
  });

  it('ends when its signal aborts', async () => {
    const menu = document.body.appendChild(document.createElement('div'));
    const controller = new AbortController();
    const presses = pressesOutside(menu, { signal: controller.signal });
    const next = presses.next();

    controller.abort();

    expect((await next).done).toBe(true);
  });
});
