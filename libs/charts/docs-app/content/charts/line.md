# Line

One line per series through the categories, with the last point marked. For a trend over time, and for comparing a few trends.

```html live
<tpc-line label="Monthly recurring revenue" currency="EUR">
  <tpc-category label="Jan" long-label="January 2026"></tpc-category>
  <tpc-category label="Feb" long-label="February 2026"></tpc-category>
  <tpc-category label="Mar" long-label="March 2026"></tpc-category>
  <tpc-category label="Apr" long-label="April 2026"></tpc-category>
  <tpc-category label="May" long-label="May 2026"></tpc-category>
  <tpc-category label="Jun" long-label="June 2026"></tpc-category>
  <tpc-series name="Monthly plans" values="980000 1010000 1100000 1080000 1190000 1260000"></tpc-series>
  <tpc-series name="Yearly plans" values="420000 460000 455000 520000 610000 680000"></tpc-series>
</tpc-line>
```

Hover a month or focus it with the keyboard: a crosshair marks the month, each line shows its point there, and the tooltip lists every value.

## Gaps

A `-` in `values` is a month without data. The line breaks there instead of dropping to zero or guessing a value.

```html live
<tpc-line label="Response time" unit="millisecond">
  <tpc-category label="Mon"></tpc-category>
  <tpc-category label="Tue"></tpc-category>
  <tpc-category label="Wed"></tpc-category>
  <tpc-category label="Thu"></tpc-category>
  <tpc-category label="Fri"></tpc-category>
  <tpc-category label="Sat"></tpc-category>
  <tpc-category label="Sun"></tpc-category>
  <tpc-series name="Median" values="120 132 - - 118 109 104"></tpc-series>
</tpc-line>
```

## Good to know

- The value axis starts at zero here too, so a small change on a large number looks small. To show only the shape of a trend, use a [sparkline](/charts/sparkline), which spans the data's own range.
- The categories are evenly spaced. There is no time axis: write one category per period, and leave a gap for a period without data.
