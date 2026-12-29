# SVG or canvas

The axis charts draw with SVG by default. Set `engine="canvas"` to paint them in a worker instead. The picture is the same.

## Canvas

```html live
<tpc-line label="Requests" engine="canvas">
  <tpc-category label="Mon"></tpc-category>
  <tpc-category label="Tue"></tpc-category>
  <tpc-category label="Wed"></tpc-category>
  <tpc-category label="Thu"></tpc-category>
  <tpc-category label="Fri"></tpc-category>
  <tpc-series name="Reads" values="1240 1310 1290 1480 1620"></tpc-series>
  <tpc-series name="Writes" values="310 355 340 420 455"></tpc-series>
</tpc-line>
```

## Which one to choose

| | `svg` | `canvas` |
| --- | --- | --- |
| Where it draws | in the page | in one module worker shared by all charts |
| DOM nodes for the marks | one or more per mark | one `<canvas>` |
| Axis labels, legend, tooltip | HTML | the same HTML |
| Keyboard and screen readers | focus targets | the same focus targets |
| Colours, dark mode | CSS custom properties | the same custom properties |

Stay with SVG unless you have a reason. Choose canvas for a page with many charts or many points, where drawing should not hold up the main thread. Working out the positions, and the focus target of each category, stay on the main thread in both.

- `<tpc-columns>`, `<tpc-bars>`, `<tpc-line>` and `<tpc-area>` have the attribute. Sparklines are always SVG, and a meter is plain HTML.
- The attribute is read when the chart connects to the page. To switch a chart later, remove it from the page and add it again.

## The worker

The first canvas chart on a page starts the worker, and every later one uses it. The library starts it like this:

```ts
new Worker(new URL('./canvas-worker.js', import.meta.url), { type: 'module' });
```

Vite, webpack 5 and Angular's builder recognise that line and bundle the worker file. With a strict Content-Security-Policy, `worker-src` must allow the origin your scripts come from.

## Browser support

The canvas engine needs a canvas that can be handed to a worker (`transferControlToOffscreen`, in Safari from 16.4). Where it is missing, `engine="canvas"` draws with SVG.

## Your own engine

`@telperion/charts/scene` has the step before the drawing: functions that turn the data and a size into a plain object of ticks, bars, lines and points. It uses no DOM, so it runs in a test, on a server or in a worker.

```ts
import { ChartModels, LineScene } from '@telperion/charts/scene';

const model = ChartModels.from({
  categories: [
    { key: 'jan', label: 'Jan', longLabel: 'January' },
    { key: 'feb', label: 'Feb', longLabel: 'February' },
  ],
  series: [{ key: 'mrr', name: 'MRR', values: [980000, 1010000] }],
  currency: 'EUR',
  locale: 'en',
});
const scene = LineScene.build(model, { width: 320, height: 160 }, false);
```
