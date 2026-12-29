# Columns

Vertical bars per category, grouped or stacked. For amounts over a few periods or groups: revenue per month, subscriptions per plan.

```html live
<tpc-columns label="Revenue" currency="EUR">
  <tpc-category label="Jan" long-label="January 2026"></tpc-category>
  <tpc-category label="Feb" long-label="February 2026"></tpc-category>
  <tpc-category label="Mar" long-label="March 2026"></tpc-category>
  <tpc-category label="Apr" long-label="April 2026"></tpc-category>
  <tpc-category label="May" long-label="May 2026"></tpc-category>
  <tpc-series name="Invoiced" values="420000 380000 510000 465000 530000"></tpc-series>
  <tpc-series name="Paid" values="400000 350000 470000 430000 520000"></tpc-series>
</tpc-columns>
```

## Stacked

Add `stacked` when the parts add up to a total. Each category becomes one column, with a 2px gap between its segments. Values below zero stack downwards from the zero line.

```html live
<tpc-columns label="Tickets by channel" stacked>
  <tpc-category label="Mon" long-label="Monday"></tpc-category>
  <tpc-category label="Tue" long-label="Tuesday"></tpc-category>
  <tpc-category label="Wed" long-label="Wednesday"></tpc-category>
  <tpc-category label="Thu" long-label="Thursday"></tpc-category>
  <tpc-series name="Email" values="42 38 51 46"></tpc-series>
  <tpc-series name="Chat" values="28 35 31 40"></tpc-series>
  <tpc-series name="Phone" values="12 9 14 8"></tpc-series>
</tpc-columns>
```

## Values below zero

The value axis always includes zero, so negative values hang from the zero line with their rounded end at the bottom.

```html live
<tpc-columns label="Net change in customers">
  <tpc-category label="Q1"></tpc-category>
  <tpc-category label="Q2"></tpc-category>
  <tpc-category label="Q3"></tpc-category>
  <tpc-category label="Q4"></tpc-category>
  <tpc-series name="Net change" values="24 -8 13 -3"></tpc-series>
</tpc-columns>
```

## Good to know

- Bars are at most 24px wide, however wide the chart is.
- When there is no room for every category label, the axis shows every second or third one. The tooltip and the focus label still name each category.
- One series needs no legend and gets none; the chart's `label` says what it shows. Two or more get one.
- For long names or a ranking, use [bars](/charts/bars). For many points over time, use a [line](/charts/line).
