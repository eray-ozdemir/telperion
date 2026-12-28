## From a stream to a signal

`ObserveController` subscribes to a source while its element is connected and holds the latest value as a signal. It is where values from outside (a size, a socket, a timer) enter an element's signals.

```ts
import { ObserveController, SignalLitElement } from '@telperion/lit-kit';
import { html } from 'lit';
import { map, timer } from 'rxjs';

class ClockElement extends SignalLitElement {
  readonly #time = new ObserveController(
    this,
    () => timer(0, 1000).pipe(map(() => new Date().toLocaleTimeString())),
    '',
  );

  protected override render() {
    return html`${this.#time.get()}`;
  }
}
```

The arguments are the element, a function that creates the source, and the value to hold until the source gives one.

## Live element

This element measures itself. Its `step` is a [signal property](/lit-kit/guides/signal-property), its size comes from an async iterable, and a `computed` follows both. Move the sliders to change them.

<!-- demo: live-element -->

`elementSize` is from [`@telperion/dom-utils`](/dom-utils/element/element-size).

## One source per connection

The function runs on every connect. It gets an `AbortSignal` that aborts when the element disconnects or the source ends.

- An **Observable** is unsubscribed on disconnect, so you can ignore the signal.
- An **async iterable** has to end when the signal aborts. Pass the signal on:

```ts
class JobElement extends SignalLitElement {
  readonly #progress = new ObserveController(this, signal => jobProgress('/api/jobs/42', signal), 0);
}

async function* jobProgress(url: string, signal: AbortSignal): AsyncGenerator<number> {
  while (!signal.aborted) {
    const response = await fetch(url, { signal });

    yield (await response.json()).percent;
    await new Promise(resolve => setTimeout(resolve, 1000));
  }
}
```

An error that an async iterable throws because of the abort is ignored.

## The last value stays

After a disconnect, an end or an error, `get()` keeps returning the last value, until the next connect brings a new one. An element that is moved does not fall back to its initial value.

## Errors

An error of the source is reported as uncaught, as for any RxJS subscription without an error handler. Handle it in the source:

```ts
readonly #price = new ObserveController(this, () => prices$.pipe(catchError(() => of(null))), null);
```

## Elements of the template

The render root exists when the source is created, but the first render has not happened yet. To follow an element of the template, wait for the update:

```ts
class PlotElement extends SignalLitElement {
  @query('.plot') readonly plot!: HTMLElement;

  readonly #size = new ObserveController(
    this,
    signal => from(this.updateComplete).pipe(switchMap(() => elementSize(this.plot, { signal }))),
    { width: 0, height: 0 },
  );
}
```

## Which elements can host it

Any Lit element can. `get()` is tracked where signals are: in a `computed`, in `updateEffect()` and in the `render` of a `SignalLitElement`. An element that does not watch signals does not update by itself when a value arrives.
