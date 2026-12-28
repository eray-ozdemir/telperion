## Check the pairs you use

[`ThemePalette`](/palette/theme-palette) computes the colours of the Sass mixins in TypeScript, from the same config. `problems()` lists the pairs of text and background that are not readable enough, in light and in dark:

```ts
import { ThemePalette, WCAG_CONTRAST } from '@telperion/palette';

const palette = new ThemePalette({
  colors: { primary: '#1f5aa6', danger: '#da1e28' },
  black: '#111111',
  white: '#ffffff',
  schemes: { text: ['black', 'neutral-40'], background: ['neutral-40', 'neutral-910'] },
});

it('keeps text readable', () => {
  expect(palette.problems([
    { text: 'text', background: 'background', minimum: WCAG_CONTRAST.AAA },
    { text: 'primary-700', background: 'primary-50' },
    { text: 'auto', background: 'danger' },
  ])).toEqual([]);
});
```

- `text` and `background` are tokens: the custom property without its prefix.
- `auto` is the colour that [`text-auto`](/palette/guides/tailwind) computes on that background.
- `minimum` is a WCAG 2 contrast ratio, 4.5 (AA) by default.

A failing test names each pair, its scheme and its ratio, so you see what to change.

## Read the colours from the stylesheet

Write the colours once, in Sass, and let the test read them. Keep them in the variables `$colors`, `$black`, `$white`, `$schemes` and `$dark` at the top level:

```scss
// src/theme/theme.scss
@use 'pkg:@telperion/palette/palette' as palette;

$colors: (primary: #1f5aa6, danger: #da1e28);
$black: #1a1a1a;
$white: #ffffff;
$dark: swap-ends;

:root {
  color-scheme: light dark;

  @include palette.palette($colors, $black, $white, $mode: runtime, $dark: $dark);
}
```

```ts
import { PaletteSass } from '@telperion/palette/palette-sass';

const palette = PaletteSass.palette('src/theme/theme.scss');

it('keeps text readable in light and in dark', () => {
  expect(palette.problems([
    { text: 'neutral-600', background: 'white' },
    { text: 'primary-700', background: 'white' },
  ])).toEqual([]);
});
```

[`PaletteSass`](/palette/palette-sass) runs in Node and needs `sass`. The path is relative to the working directory; a file URL works too. For `@use` URLs that need load paths, pass `{ loadPaths }` as the second argument.

## A theme that swaps the ends

With `dark: 'swap-ends'` each pair is checked twice: with the shades of the light scheme, and with those of the dark one.

```ts
const swapped = new ThemePalette({ colors: { primary: '#1f5aa6' }, black: '#1a1a1a', dark: 'swap-ends' });

swapped.color('white', 'dark'); // '#1a1a1a'
swapped.contrast('neutral-600', 'white', 'dark'); // the ratio in dark
```

## The automatic text colour can fail too

`text-auto` picks the better of two colours. On a mid tone, with a soft black, both can be below 4.5. Add `{ text: 'auto', background: … }` for every background you put text on, or try your colours in the [playground](/palette/guides/playground).
