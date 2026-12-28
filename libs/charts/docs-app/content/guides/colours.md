# Palette and dark mode

Every colour is a CSS custom property. The defaults are a palette checked for colour blindness and contrast, in light and dark.

## The default palette

Series take these colours in order. The light steps are checked on white, the dark steps on `#191919`.

```html live
<tpc-columns label="The eight default colours" stacked>
  <tpc-category label="Light and dark"></tpc-category>
  <tpc-series name="1" values="1"></tpc-series>
  <tpc-series name="2" values="1"></tpc-series>
  <tpc-series name="3" values="1"></tpc-series>
  <tpc-series name="4" values="1"></tpc-series>
  <tpc-series name="5" values="1"></tpc-series>
  <tpc-series name="6" values="1"></tpc-series>
  <tpc-series name="7" values="1"></tpc-series>
  <tpc-series name="8" values="1"></tpc-series>
</tpc-columns>
```

| Series | Light | Dark |
| --- | --- | --- |
| 1 | `#257de0` | `#338ced` |
| 2 | `#d9581c` | `#e76624` |
| 3 | `#00866c` | `#00a888` |
| 4 | `#b07800` | `#d28e05` |
| 5 | `#d6407f` | `#e24d8b` |
| 6 | `#008a17` | `#0aac23` |
| 7 | `#6a4ce2` | `#9887ef` |
| 8 | `#d9302f` | `#eb6263` |

## Change the series colours

There are three layers. Each one falls back to the next:

| Custom property | Set it on | It colours |
| --- | --- | --- |
| `--tpc-series-color` | a `<tpc-series>` | that series |
| `--tpc-series-default-color-1` … `-8` | `:root` or any wrapper | the first to eighth series of every chart inside |
| `--tpc-default-color-1` … `-8` | `:root` | the palette itself |

To put your brand on every chart, set the middle layer once. To keep one series in its colour whatever its position, set the first layer on it. The example does both: "Refunded" is third, and stays red when you delete the series before it.

```html live
<style>
  :root {
    --tpc-series-default-color-1: light-dark(#6a4ce2, #9887ef);
    --tpc-series-default-color-2: light-dark(#00866c, #00a888);
  }
  tpc-series[name='Refunded'] {
    --tpc-series-color: light-dark(#d9302f, #eb6263);
  }
</style>

<tpc-columns label="Revenue" currency="EUR">
  <tpc-category label="Jan"></tpc-category>
  <tpc-category label="Feb"></tpc-category>
  <tpc-category label="Mar"></tpc-category>
  <tpc-series name="Invoiced" values="420000 380000 510000"></tpc-series>
  <tpc-series name="Paid" values="400000 350000 470000"></tpc-series>
  <tpc-series name="Refunded" values="62000 48000 75000"></tpc-series>
</tpc-columns>
```

The defaults are in the cascade layer `tpc-defaults`, so any rule of yours outside a layer wins, whatever its specificity or order.

A sparkline and a meter use the first series colour. Their own properties are `--tpc-sparkline-color` and `--tpc-meter-color`.

## Check your own colours

`chartColorProblems` finds colours that are too light, too grey, too close to their neighbour or too weak on the background. It needs no DOM and defines no element, so use it in a unit test:

```ts
import { chartColorProblems } from '@telperion/charts/colors';

const light = ['#6a4ce2', '#00866c', '#d9302f'];
const dark = ['#9887ef', '#00a888', '#eb6263'];

expect(chartColorProblems(light, { surface: '#ffffff' })).toEqual([]);
expect(chartColorProblems(dark, { surface: '#191919', scheme: 'dark' })).toEqual([]);
```

| Check | Light | Dark |
| --- | --- | --- |
| `lightness` (OKLCH) | 0.43 to 0.78 | 0.48 to 0.70 |
| `chroma` (OKLCH) | at least 0.10 | at least 0.10 |
| `color-vision`: difference between neighbours for protan and deutan readers | at least 8 | at least 8 |
| `normal-vision`: difference between neighbours | at least 15 | at least 15 |
| `contrast` against the surface | at least 3:1 | at least 3:1 |

Pass `pairs: 'all'` to compare every pair instead of neighbours, and `limits` to change a range.

## Dark mode

Charts follow CSS `color-scheme`. There is no attribute and nothing to call from JavaScript:

```css
:root { color-scheme: light dark; } /* follow the system */
.dark { color-scheme: dark; }       /* or a theme switch */
```

The palette is made of `light-dark()` pairs, so the dark steps apply by themselves. Write your own colours the same way. Use the light and dark buttons on any example on this site to compare.

## Grid, text and tooltip

These colours come from the chart's own text colour, so they fit most themes without any setting:

| Custom property | Default | It colours |
| --- | --- | --- |
| `--tpc-grid` | 12% of the text colour | gridlines, the meter's track |
| `--tpc-baseline` | 40% of the text colour | the zero line and the crosshair |
| `--tpc-text` | the text colour | legend, tooltip and meter text |
| `--tpc-text-secondary` | 65% of the text colour | axis labels |
| `--tpc-surface` | `Canvas` | the ring around dots |
| `--tpc-tooltip-surface` | `Canvas` | the tooltip's background |
| `--tpc-tooltip-border` | the grid colour | the tooltip's border |
| `--tpc-tooltip-text` | the text colour | the tooltip's text |

On a card that is not the page's background colour, set `--tpc-surface` to the card's colour:

```html live
<div style="padding: 1rem; border-radius: 0.75rem; background: light-dark(#eef4fd, #17243a); --tpc-surface: light-dark(#eef4fd, #17243a)">
  <tpc-line label="Signups">
    <tpc-category label="Mon"></tpc-category>
    <tpc-category label="Tue"></tpc-category>
    <tpc-category label="Wed"></tpc-category>
    <tpc-category label="Thu"></tpc-category>
    <tpc-series name="Signups" values="12 18 15 24"></tpc-series>
  </tpc-line>
</div>
```
