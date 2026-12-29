## Setup

The stylesheet needs Dart Sass 1.79 or later.

```sh
pnpm add @telperion/palette
pnpm add -D sass
```

```scss
@use 'pkg:@telperion/palette/palette' as palette;

:root {
  @include palette.palette((primary: #1f5aa6, danger: #da1e28), $black: #111111, $white: #ffffff);
}
```

`pkg:` URLs need Sass's Node package importer: `--pkg-importer=node` on the command line, or `importers: [new NodePackageImporter()]` in the JavaScript API. Without it, add `node_modules` to Sass's load paths and write `@use '@telperion/palette'`.

## What palette() writes

| Property | Value |
| --- | --- |
| `--tp-color-black`, `--tp-color-white` | The two ends of every scale |
| `--tp-color-primary`, `--tp-color-primary-500` | The base colour |
| `--tp-color-primary-10` … `-490` | Mixed with white: `-300` is 60% colour and 40% white |
| `--tp-color-primary-510` … `-990` | Mixed with black: `-700` is 60% colour and 40% black |
| `--tp-color-neutral-10` … `-990`, `--tp-color-neutral` | White to black; `neutral` is 500 |
| `--tp-color-contrast` | Black |

The mix happens in OKLab, so shades keep an even lightness from colour to colour. Use them like any custom property:

```scss
.badge {
  background: var(--tp-color-primary-100);
  border: 1px solid var(--tp-color-primary-300);
}
```

## Options

```scss
:root {
  @include palette.palette(
    (brand: #336699),
    $black: #1a1a1a,
    $white: #fafafa,
    $prefix: 'app',
    $step: 50
  );
}
```

This writes `--app-brand-50`, `--app-brand-100` and so on. `$mode` and `$dark` have their own guides: [static and runtime shades](/palette/guides/static-and-runtime) and [light and dark](/palette/guides/light-and-dark).

## Text on a colour

The palette has no tokens for text colours. The browser computes the text colour from the background: the palette's black or white, whichever contrasts more. In Tailwind that is the class [`text-auto`](/palette/guides/tailwind). In plain Sass, use the function `auto-text()`:

```scss
$black: #111111;
$white: #ffffff;

.button {
  background: var(--tp-color-primary);
  color: palette.auto-text('var(--tp-color-primary)', $black, $white);
}
```

The text follows an override of `--tp-color-primary` at runtime. It uses relative colour syntax: Safari 17, Chrome 119 and Firefox 128 or later.

When the background is known while Sass compiles, `readable()` gives the plain colour instead:

```scss
.logo {
  background: #f1c21b;
  color: palette.readable(#f1c21b, $black, $white); // $black
}
```

## Colour functions

| Function | Result |
| --- | --- |
| `palette.mix-oklab(#1f5aa6, #ffffff, 60%)` | The colour `color-mix(in oklab, …)` gives in the browser |
| `palette.contrast(#1f5aa6, #ffffff)` | The WCAG 2 contrast ratio |
| `palette.luminance(#1f5aa6)` | The relative luminance, 0 to 1 |

The [Sass API](/palette/guides/sass-api) lists every mixin and function with its parameters.
