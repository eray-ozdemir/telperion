# Area

Lines with a faint fill down to the zero line. For an amount over time where its size matters as much as its direction.

```html live
<tpc-area label="Bandwidth" unit="gigabyte">
  <tpc-category label="Mon" long-label="Monday"></tpc-category>
  <tpc-category label="Tue" long-label="Tuesday"></tpc-category>
  <tpc-category label="Wed" long-label="Wednesday"></tpc-category>
  <tpc-category label="Thu" long-label="Thursday"></tpc-category>
  <tpc-category label="Fri" long-label="Friday"></tpc-category>
  <tpc-category label="Sat" long-label="Saturday"></tpc-category>
  <tpc-category label="Sun" long-label="Sunday"></tpc-category>
  <tpc-series name="Traffic" values="310 342 365 358 401 228 196"></tpc-series>
</tpc-area>
```

## Areas are not stacked

With two or more series every area starts at zero, and the fills overlap. Read each line on its own, not as part of a total. For parts of a total, use [stacked columns](/charts/columns).

```html live
<tpc-area label="Visitors">
  <tpc-category label="Week 1"></tpc-category>
  <tpc-category label="Week 2"></tpc-category>
  <tpc-category label="Week 3"></tpc-category>
  <tpc-category label="Week 4"></tpc-category>
  <tpc-series name="All visitors" values="1840 2110 2050 2480"></tpc-series>
  <tpc-series name="Signed in" values="620 700 760 905"></tpc-series>
</tpc-area>
```

In everything else an area behaves like a [line](/charts/line): gaps, the crosshair and the marked last point are the same.
