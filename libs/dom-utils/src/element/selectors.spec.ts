// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';

import { FOCUSABLE_SELECTOR } from './focusable';
import { TEXT_FIELD_SELECTOR } from './text-field';

const element = (html: string) => {
  document.body.innerHTML = html;

  return document.body.firstElementChild!;
};

describe('FOCUSABLE_SELECTOR', () => {
  it.each(['<a href="#">x</a>', '<button></button>', '<input>', '<select></select>', '<textarea></textarea>', '<div tabindex="0"></div>', '<div contenteditable="true"></div>', '<summary></summary>'])(
    'matches %s',
    html => expect(element(html).matches(FOCUSABLE_SELECTOR)).toBe(true),
  );

  it.each(['<a>x</a>', '<input type="hidden">', '<div></div>', '<div contenteditable="false"></div>'])(
    'does not match %s',
    html => expect(element(html).matches(FOCUSABLE_SELECTOR)).toBe(false),
  );
});

describe('TEXT_FIELD_SELECTOR', () => {
  it.each(['<input>', '<input type="search">', '<input type="email">', '<textarea></textarea>', '<div contenteditable="true"></div>'])(
    'matches %s',
    html => expect(element(html).matches(TEXT_FIELD_SELECTOR)).toBe(true),
  );

  it.each(['<input type="checkbox">', '<input type="button">', '<input type="range">', '<button></button>', '<div contenteditable="false"></div>'])(
    'does not match %s',
    html => expect(element(html).matches(TEXT_FIELD_SELECTOR)).toBe(false),
  );
});
