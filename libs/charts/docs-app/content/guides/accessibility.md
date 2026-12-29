# Accessibility

Every value can be reached with a mouse, a keyboard or a screen reader, and no series is told apart by colour alone.

## With the keyboard

A chart is one tab stop, however many categories it has. Focus this one and move through it:

```html live
<tpc-columns label="Partner sales" currency="EUR">
  <tpc-category label="Acme"></tpc-category>
  <tpc-category label="Globex" long-label="Globex Corporation"></tpc-category>
  <tpc-category label="Initech"></tpc-category>
  <tpc-series name="Invoiced" values="420000 310000 275000"></tpc-series>
  <tpc-series name="Paid" values="400000 250000 275000"></tpc-series>
</tpc-columns>
```

| Key | Moves to |
| --- | --- |
| Tab | the chart, at the category you left it on |
| Right or Down | the next category |
| Left or Up | the previous category |
| Home, End | the first, the last category |

The tooltip opens on focus as it does on hover, with the same content.

## With a screen reader

The chart is a figure named by its `label`, so always write one. Each category is an image whose name holds all its values:

```text
Globex Corporation: Invoiced €3,100.00, Paid €2,500.00
```

- The name uses `long-label`, so abbreviate on the axis and write the full name there.
- A gap reads as a dash.
- Axis labels and the tooltip are hidden from screen readers, because the names already say everything in them.

`<tpc-sparkline>` is one image whose name ends with the lowest, highest and last value. `<tpc-meter>` has the `meter` role with its range and its formatted value. Neither takes keyboard focus.

## Colour

- Neighbouring colours of the default palette stay apart for readers with protan and deutan colour blindness, and each has at least 3:1 contrast against the page. Check your own with [`chartColorProblems`](/charts/guides/colours#check-your-own-colours).
- Two or more series always get a legend, and the tooltip names every series next to its value.
- Text never wears a series colour. Labels and values keep the page's text colours.

## The tooltip

It opens in the browser's top layer, so a card with `overflow: hidden` does not cut it off, and it does not close other popovers on the page. It opens above the category, or below it when there is no room, and stays inside the window. Nothing in it can be clicked or focused.

## What you still have to do

- Write a `label` that says what the chart shows and for which period.
- Say the conclusion in the text next to the chart. A list of values takes longer to hear than to see.
- Give the exact numbers as a table when people need to copy or print them. The charts have no table view.
