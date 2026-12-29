# Sparkline

A trend the size of a word, for a table cell, a sentence or a stat tile. No axes, legend or tooltip; the last point is marked.

```html live
<p>
  Signups
  <tpc-sparkline values="12 14 13 18 16 21" label="Signups, last 6 weeks">21</tpc-sparkline>
  <strong>21</strong> this week
</p>
```

The text inside the element shows until the element is defined, so write the value there: the page stays useful while the script loads.

## Columns

`kind="columns"` draws small bars from zero instead of a line.

```html live
<p>
  Deploys
  <tpc-sparkline kind="columns" values="3 5 0 4 8 6 7" label="Deploys, last 7 days"></tpc-sparkline>
</p>
```

## Size and colour

It is `5em` wide and `1em` high by default, so it follows the text around it. Set `inline-size` and `block-size` to change that, and `--tpc-sparkline-color` for the colour.

```html live
<tpc-sparkline
  values="42 38 51 46 53 61 58 49 64 70 65 82"
  label="Revenue this year"
  style="inline-size: 100%; block-size: 4rem; --tpc-sparkline-color: light-dark(#00866c, #00a888)"
></tpc-sparkline>
```

## Good to know

- A line spans the data's own lowest and highest value, not zero. It shows the shape of the trend and not its size, so put the number next to it.
- Its accessible name is the `label` followed by the lowest, the highest and the last value: "Signups, last 6 weeks: lowest 12, highest 21, last 21". The words "lowest", "highest" and "last" are always English.
