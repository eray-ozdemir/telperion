# Bars

Horizontal bars per category, grouped or stacked. For ranked lists and for categories with long names.

```html live
<tpc-bars label="Sales by partner" currency="EUR">
  <tpc-category label="Globex Corporation"></tpc-category>
  <tpc-category label="Acme Industries"></tpc-category>
  <tpc-category label="Initech"></tpc-category>
  <tpc-category label="Umbrella Trading"></tpc-category>
  <tpc-series name="Sales" values="812000 640000 395000 210000"></tpc-series>
</tpc-bars>
```

The chart draws the categories in the order you write them, so sort a ranking before you hand it over.

## Grouped and stacked

Two or more series sit side by side in each category. With `stacked` they share one bar.

```html live
<tpc-bars label="Storage by team" unit="gigabyte" stacked>
  <tpc-category label="Design"></tpc-category>
  <tpc-category label="Engineering"></tpc-category>
  <tpc-category label="Marketing"></tpc-category>
  <tpc-series name="Documents" values="120 85 64"></tpc-series>
  <tpc-series name="Media" values="340 60 210"></tpc-series>
</tpc-bars>
```

## Height

The other charts have a fixed plot height. Bars grow with their data: the plot is `2rem` high per category. Set `--tpc-plot-height` to choose a height yourself.

```html live
<tpc-bars label="Votes" style="--tpc-plot-height: 6rem">
  <tpc-category label="Monday"></tpc-category>
  <tpc-category label="Wednesday"></tpc-category>
  <tpc-category label="Friday"></tpc-category>
  <tpc-series name="Votes" values="9 14 6"></tpc-series>
</tpc-bars>
```
