# Data: HTML or JavaScript

Write a chart's data as HTML children, or set it from JavaScript. Both end in the same children, so everything else works the same way.

## Data as HTML children

`<tpc-columns>`, `<tpc-bars>`, `<tpc-line>` and `<tpc-area>` read two kinds of children. Each `<tpc-category>` is a place on the category axis. Each `<tpc-series>` has one value per category, in the same order.

```html live
<tpc-columns label="Partner sales" currency="EUR">
  <tpc-category label="Acme"></tpc-category>
  <tpc-category label="Globex" long-label="Globex Corporation"></tpc-category>
  <tpc-series name="Invoiced" values="420000 310000"></tpc-series>
  <tpc-series name="Paid" values="400000 250000"></tpc-series>
</tpc-columns>
```

- `values` are numbers separated by spaces or commas. A `-` is a gap, and so is anything that is not a number.
- A missing value at the end is a gap too, and values beyond the last category are left out.
- `label` is the short name on the axis. `long-label` is the full name in the tooltip and for screen readers.

This is the form for server-rendered pages, for a CMS, and for frameworks that render lists in a template. Add, change or remove a child and the chart follows.

## Data from JavaScript

The same four charts have `categories` and `series` properties:

```ts
import '@telperion/charts/line';

const chart = document.querySelector('tpc-line')!;

chart.categories = [
  { label: 'Jan', longLabel: 'January 2026' },
  { label: 'Feb', longLabel: 'February 2026' },
  { label: 'Mar', longLabel: 'March 2026' },
];
chart.series = [
  { key: 'mrr', name: 'MRR', values: [980000, 1010000, 1100000] },
  { key: 'churn', name: 'Churned', values: [12000, null, 9000], style: { color: '#d9302f' } },
];
```

Setting a property creates, updates and removes the children; reading it gives back what the children hold. In an array, `null` is a gap. Try it in the [JS API playground](/charts/columns/js-api).

- Replace the arrays to change the data. A `push` into an array you already set goes unnoticed.
- `style` writes the series' `--tpc-series-*` custom properties on its element. Its one key today is `color`.
- Drive a chart from its children or from the properties, not both: setting `series` removes every `<tpc-series>` that is not in the array.

## Which one to choose

| You have | Use |
| --- | --- |
| Data known when the page is rendered | Children |
| A framework template with loops | Children, or bind the properties |
| Data fetched or computed in the browser | `categories` and `series` |

In Angular, bind the properties, with `CUSTOM_ELEMENTS_SCHEMA` in the component:

```html
<tpc-columns label="Partner sales" currency="EUR" [categories]="categories()" [series]="series()"></tpc-columns>
```

## Keys

Every category and series has a `key`. It defaults to the category's `label` and the series' `name`. Give your own when a name can change or repeat: two categories with the same key share one place on the axis. The JavaScript API also uses the key to update a child instead of replacing it.

## Money and units

Set one of these on the chart, and the axis, the tooltip and the focus labels are formatted with `Intl`:

- `currency="EUR"`: values are integers in the currency's minor unit, as money is usually stored. `420000` is €4,200.00.
- `unit="gigabyte"`: any unit `Intl.NumberFormat` knows, such as `percent`, `kilobyte` or `millisecond`.
- Neither: plain numbers.

The language comes from `locale`, else from the nearest `lang` attribute, else from the browser.

```html live
<tpc-line label="Umsatz" currency="EUR" locale="de">
  <tpc-category label="Jan" long-label="Januar 2026"></tpc-category>
  <tpc-category label="Feb" long-label="Februar 2026"></tpc-category>
  <tpc-category label="Mär" long-label="März 2026"></tpc-category>
  <tpc-series name="Umsatz" values="980000 1010000 1100000"></tpc-series>
</tpc-line>
```

## At most eight series

A chart draws the first eight series. A ninth would have no colour that stays easy to tell apart, so it is left out. Fold the smallest ones into "Other", or split the chart.

## Sparklines and meters

`<tpc-sparkline>` and `<tpc-meter>` have no children to read. The sparkline takes `values`, as an attribute or as an array property. The meter takes `value`, `min` and `max`.
