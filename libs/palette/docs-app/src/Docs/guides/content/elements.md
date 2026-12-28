## One include

[`@telperion/elements`](/elements) reads its colours from `--tp-color-*`, and that is the default prefix of `palette()`. Give your colours the names the elements know, and they follow your palette:

```scss
@use 'pkg:@telperion/palette/palette' as palette;

:root {
  @include palette.palette(
    (primary: #1f5aa6, secondary: #1f9ea6, success: #198038, warning: #f1c21b, danger: #da1e28),
    $black: #111111
  );
}
```

```html
<tp-button color="primary">Save</tp-button>
<tp-button color="danger" variant="outline">Delete</tp-button>
<tp-button color="primary" shade="700">Dark primary</tp-button>
```

## The names

| Property | From |
| --- | --- |
| `--tp-color-primary`, `-secondary`, `-tertiary`, `-quaternary`, `-success`, `-warning`, `-danger` | Your base colours |
| `--tp-color-black`, `--tp-color-white` | `$black` and `$white` |
| `--tp-color-neutral`, `--tp-color-contrast` | Written on their own |
| `--tp-contrast-*` | `$black` and `$white` as numbers, for the text colours |

A name that you leave out keeps the elements' own default. In TypeScript the base names are [`TP_COLOR_NAMES`](/palette/tp-color).

## Text on an element

The elements compute the text colour from the colour they paint, black or white, whichever contrasts more. There is no token to set. `palette()` tells them your own black and white through `--tp-contrast-*`; without these they use pure black and white.

## With another prefix

A Tailwind theme uses the prefix `color`. Point the elements at it, and add the ends with `contrast-ends()`:

```scss
$names: ('primary', 'secondary', 'success', 'warning', 'danger', 'neutral', 'black', 'white');

:root {
  @each $name in $names {
    --tp-color-#{$name}: var(--color-#{$name});
  }

  --tp-color-contrast: var(--color-black);

  @include palette.contrast-ends($black, $white);
}
```

## In dark

With `$dark: swap-ends`, `contrast` flips with the scheme: a default `<tp-button>`, whose colour is `contrast`, is black on a light page and white on a dark one. Its text flips with it. See [light and dark](/palette/guides/light-and-dark).
