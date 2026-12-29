## The palette as a theme

Tailwind v4 reads its colours from `@theme`. Give `palette()` the prefix `color` and its shades become `bg-primary-700`, `text-neutral-600` or `border-danger-200`:

```scss
@use 'pkg:@telperion/palette/palette' as palette;

$colors: (primary: #1f5aa6, warning: #f1c21b, danger: #da1e28);
$black: #1a1a1a;
$white: #ffffff;

@theme {
  // Only this palette: Tailwind's own colours do not exist
  --color-#{'*'}: initial;

  @include palette.palette($colors, $black, $white, $prefix: 'color', $mode: runtime, $dark: swap-ends);
}

@include palette.tailwind-auto-text($black, $white);

:root {
  color-scheme: light dark;
}
```

Compile it with Sass first, then import the result in the stylesheet that Tailwind builds:

```css
@import 'tailwindcss';
@import './theme.css';
```

Use plain `@theme`, not `@theme static`: Tailwind then writes only the shades that your classes use.

With `$dark: swap-ends`, `bg-white text-black` is a light page in light and a dark one in dark. Classes need no `dark:` twin.

## text-auto

`tailwind-auto-text()` adds the class `text-auto`: the palette's black or white, whichever contrasts more with the background. Include it at the top level, outside `@theme`.

```html
<span class="bg-primary-700 text-auto">…</span>
<button class="bg-primary hover:bg-warning text-auto">…</button>
<div class="bg-danger"><p class="text-auto">On the danger colour of its parent</p></div>
```

The browser computes the colour, so it follows a hover, an overridden colour and the colour scheme.

- `bg-<colour>` also sets `--tp-surface`, the colour that `text-auto` reads: that of the element itself, or of its nearest ancestor with one. Without any, the text colour is inherited.
- A see-through background such as `bg-primary/20` does not set it, because what shows through is not known. `text-auto` keeps the colour for the background behind. Where the tint is strong, choose the text colour yourself.
- A background from your own CSS has to name its colour too:

```css
.hero {
  background: var(--color-primary);
  --tp-surface: var(--color-primary);
}
```

- For an icon, add `fill-current` or `stroke-current` next to `text-auto`.

It uses relative colour syntax: Safari 17, Chrome 119 and Firefox 128 or later.

## Long text with prose

`tailwind-prose()` gives the `prose` class of `@tailwindcss/typography` the colours of the palette. Install the plugin, and include the mixin at the top level as well:

```scss
@plugin '@tailwindcss/typography';

@include palette.tailwind-prose($links: primary-700);
```

```html
<article class="prose">…</article>
```

- `$links` is the palette token of links. The rest is black and the neutral shades.
- With `$dark: swap-ends` the text follows the colour scheme. Leave out `prose-invert` and the plugin's gray themes such as `prose-slate`: they bring their own grays.
- Inline code gets a tint instead of backticks, and a wide table scrolls on its own.
- `prose-lg`, `prose-a:…` and `not-prose` work as the plugin documents them.
