import { createRequire } from 'node:module';

import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ThemePalette } from '@telperion/palette';
import { compileString } from 'sass';

import { FieldModule } from './field.module';

// As Node resolves it: Vite takes the package's stylesheet
const { compile } = createRequire(import.meta.url)('tailwindcss') as { compile(css: string): Promise<{ build(classes: string[]): string }> };

@Component({
  imports: [FieldModule],
  template: `
    <form (tngValidSubmit)="0">
      <tui-field label="Name" hint="As on your passport" id="text">
        <input name="name" ngModel required />
      </tui-field>
      <tui-check-field label="I agree" id="check">
        <input type="checkbox" name="agree" ngModel required />
      </tui-check-field>
      <tui-check-group label="Tags" name="tags" [ngModel]="[]" required id="group">
        <tui-check-field label="x"><input type="checkbox" tngCheckOption value="x" /></tui-check-field>
      </tui-check-group>
      <tui-choice-field label="Bump" id="choice">
        <label><input type="radio" name="bump" value="patch" ngModel required />patch</label>
      </tui-choice-field>
      <button type="submit">Go</button>
    </form>
  `,
})
class Form {}

/**
 * The hint, the required mark, the error and the checked choice are text, so they need WCAG AA (4.5:1) on the page,
 * in light and in dark. No base colour gets that in both on a palette whose dark theme swaps its ends: the fields
 * use the shades nearer the text, which do.
 */
describe('field colours', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  async function render() {
    const fixture = TestBed.createComponent(Form);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();

    const element: HTMLElement = fixture.nativeElement;

    element.querySelector('button')!.click();
    await fixture.whenStable();

    return element;
  }

  it('writes the hint, the required mark and the error in shades', async () => {
    const element = await render();
    const marks = [...element.querySelectorAll('span')].filter(span => span.textContent!.trim() === '*');
    const info = element.querySelector('#text tui-field-info')!;

    expect(marks.map(mark => mark.className)).toEqual(Array(4).fill('text-secondary-700'));
    expect(info.classList).toContain('text-neutral-600');
    expect(info.classList).toContain('!text-danger-600');
    expect(element.querySelector('#text [field-input]')!.classList).toContain('group-[.invalid]:text-danger-600');
    expect(element.querySelector('#choice [field-options]')!.classList).toContain('[:where(&>label:has(:checked))]:bg-secondary-700');
  });

  describe('the text of the checked choice', () => {
    const colours = { secondary: '#1f9ea6' };
    const theme = (mixin: string) => `
      @use 'index' as palette;
      $colors: (secondary: ${colours.secondary});
      @theme { @include palette.palette($colors, #1a1a1a, #ffffff, $prefix: 'color', $mode: runtime); }
      ${mixin}
      @tailwind utilities;
    `;
    /** The `color` declarations for the checked choice in the order of the stylesheet: the last one wins */
    const written = async (mixin: string) => {
      const options = (await render()).querySelector('#choice [field-options]')!;
      const { css } = compileString(theme(mixin), { loadPaths: ['../palette/src', 'libs/palette/src'] });
      const sheet = (await compile(css)).build([...options.classList]);

      return [...sheet.matchAll(/:checked[^{}]*\{\s*color: ([^;]+);/g)].map(([, color]) => color!);
    };

    it('is computed from the fill with the palette\'s text-auto, which comes after white', async () => {
      const colors = await written(`@include palette.tailwind-auto-text(#1a1a1a, #ffffff);`);

      expect(colors).toHaveLength(2);
      expect(colors[0]).toBe('var(--color-white)');
      expect(colors[1]).toContain('var(--tp-surface)');
    });

    it('is white in an app without text-auto', async () => {
      expect(await written('')).toEqual(['var(--color-white)']);
    });
  });

  it.each(['#1a1a1a', '#111111', '#000000'])('keeps them readable in light and dark on a palette that swaps its ends (black %s)', black => {
    const palette = new ThemePalette({ colors: { secondary: '#1f9ea6', danger: '#da1e28' }, black, dark: 'swap-ends' });

    expect(palette.problems([
      { text: 'neutral-600', background: 'white' },
      { text: 'secondary-700', background: 'white' },
      { text: 'danger-600', background: 'white' },
      { text: 'white', background: 'secondary-700' },
    ])).toEqual([]);
  });
});
