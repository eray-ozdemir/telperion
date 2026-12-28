# Meter

One value against a range, with the value written next to it. For a quota, a progress or a share.

```html live
<tpc-meter value="72" max="100" unit="gigabyte" label="Storage used"></tpc-meter>
```

## Range

The range runs from `min` to `max`, `0` to `1` unless you set them. The fill stops at the end of the track when the value is outside the range, and the text still shows the real value.

```html live
<tpc-meter value="120" max="100" unit="gigabyte" label="Storage used"></tpc-meter>
```

`unit="percent"` only adds the percent sign; it does not divide by `max`. Give a percentage as a number from 0 to 100, with `max="100"`.

```html live
<tpc-meter value="64" max="100" unit="percent" label="Seats taken"></tpc-meter>
```

## Money

With `currency`, `value`, `min` and `max` are in the currency's minor unit, like the values of the other charts.

```html live
<tpc-meter
  value="185000"
  max="250000"
  currency="EUR"
  label="Budget spent"
  style="--tpc-meter-color: light-dark(#b07800, #d28e05)"
></tpc-meter>
```

## Good to know

- The `label` is the accessible name and is not drawn. Write a visible caption yourself when the page needs one.
- It has `role="meter"`, and screen readers read the formatted value ("€1,850.00").
