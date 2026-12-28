## Static: Sass mixes

By default Sass computes every shade and the CSS holds plain colours:

```scss
:root {
  @include palette.palette((primary: #1f5aa6));
}
```

```css
:root {
  --tp-color-primary: #1f5aa6;
  --tp-color-primary-300: rgb(120, 155, 204);
}
```

The CSS works in browsers without `color-mix()`, and tools that add a fallback for each `color-mix()` have nothing to add. Overriding `--tp-color-primary` later does not move its shades.

## Runtime: the browser mixes

With `$mode: runtime` each shade is a `color-mix()` of the custom properties:

```scss
:root {
  @include palette.palette((primary: #1f5aa6), $mode: runtime);
}
```

```css
:root {
  --tp-color-primary: #1f5aa6;
  --tp-color-primary-300: color-mix(in oklab, var(--tp-color-primary) 60%, var(--tp-color-white));
}
```

Override the base colour on `:root` and all of its shades follow, for example with a colour that a customer picked:

```ts
document.documentElement.style.setProperty('--tp-color-primary', '#7c3aed');
```

## Which one

| You want | Mode |
| --- | --- |
| Fixed colours, the least work for the browser | `static` |
| A brand colour that changes at runtime | `runtime` |
| A dark theme that [swaps the ends](/palette/guides/light-and-dark) | `runtime` (required) |
| A Tailwind `@theme` | `runtime`: Tailwind writes only the shades you use |
| Tailwind's `@theme static` | `static` |

`@theme static` writes every variable, used or not, and Tailwind adds an `@supports` block for each `color-mix()`. A runtime palette in it is about a hundred blocks per colour.

## Override a colour further down

A shade is mixed on `:root`, and everything below inherits the finished colour. A `--color-primary` overridden on one section moves `bg-primary` there, but not `bg-primary-700`. In Tailwind, `inline-shades()` mixes each shade where it is used:

```scss
@theme {
  @include palette.palette($colors, $black, $white, $prefix: 'color', $mode: runtime);
}

@theme inline {
  @include palette.inline-shades($colors, $prefix: 'color');
}
```

```html
<!-- Every primary shade in here is a shade of yellow -->
<section style="--color-primary: #f1c21b">
  <span class="bg-primary-700 text-auto">…</span>
</section>
```

- Each class then holds its own `color-mix()`, so the CSS is a little longer.
- Override the base colour. Overriding `--color-primary-700` itself no longer moves the classes.
- Tailwind writes `--color-primary-700` only when CSS it compiles reads it. A stylesheet that Tailwind does not see needs the variable from elsewhere.
