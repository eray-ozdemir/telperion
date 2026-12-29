## Two ways

| | `schemes()` | `$dark: swap-ends` |
| --- | --- | --- |
| How | Names a light and a dark token for each role | Black and white trade places, so every shade flips |
| You write | `var(--tp-color-text)` | `var(--tp-color-black)`, `bg-white`, `text-primary-700` |
| Mode | Both | `runtime` only |
| Fits | A few roles you design by hand | A whole app in dark without a second set of classes |

Both use `light-dark()`, which follows the element's `color-scheme`. Set it where the palette is used.

## Semantic pairs

`schemes()` takes a name and two palette tokens, one for light and one for dark:

```scss
:root {
  color-scheme: light dark;

  @include palette.palette((primary: #1f5aa6), $black: #111111);
  @include palette.schemes((
    text: (black, neutral-40),
    background: (neutral-40, neutral-910),
    accent: (primary-500, primary-300),
  ));
}

body {
  color: var(--tp-color-text);
  background: var(--tp-color-background);
}
```

`--tp-color-accent` becomes `light-dark(var(--tp-color-primary-500), var(--tp-color-primary-300))`.

## Swap the ends

With `$dark: swap-ends` the two ends are pairs, and every shade is mixed from them:

```scss
:root {
  color-scheme: light dark;

  @include palette.palette((primary: #1f5aa6), $black: #1a1a1a, $mode: runtime, $dark: swap-ends);
}
```

| Property | Value |
| --- | --- |
| `--tp-color-black` | `light-dark(#1a1a1a, #ffffff)` |
| `--tp-color-white` | `light-dark(#ffffff, #1a1a1a)` |

In the dark scheme a tint such as `-50` is dark, a deep shade such as `-700` is light, and `neutral` runs from black to white. A higher shade is always nearer the text colour. The base colours (`-500`) stay as they are.

So `background: var(--tp-color-white)` is a light page in light and a dark page in dark. Pick shades that read in both schemes and [check them in a test](/palette/guides/contrast-tests). The [playground](/palette/guides/playground) shows both.

## Follow the system, or a switch

`color-scheme: light dark` follows the system setting. For a switch in your app, set one of them:

```scss
:root {
  color-scheme: light dark;

  &[data-theme='light'] { color-scheme: light; }
  &[data-theme='dark'] { color-scheme: dark; }
}
```

In a palette on `:root`, the custom properties hold `light-dark()` itself, and the browser resolves it where the colour is used. An element with its own `color-scheme` therefore keeps its scheme inside a page of the other one:

```scss
.print-preview {
  color-scheme: light;
}
```
