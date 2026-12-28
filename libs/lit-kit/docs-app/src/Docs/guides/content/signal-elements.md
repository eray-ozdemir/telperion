## An element that follows signals

`SignalLitElement` is a `LitElement` that updates when a signal it reads during its update changes. There is no subscription to manage and no `requestUpdate()` to call.

```ts
import { signal } from '@lit-labs/signals';
import { SignalLitElement } from '@telperion/lit-kit';
import { html } from 'lit';

const count = signal(0);

class CounterElement extends SignalLitElement {
  protected override render() {
    return html`<button @click=${() => count.set(count.get() + 1)}>${count.get()}</button>`;
  }
}

customElements.define('my-counter', CounterElement);
```

Every signal read in `willUpdate`, `render` or another step of the update counts, also through a `computed`. Two `<my-counter>` elements on a page show the same count, because they read the same signal.

## State of one element

Keep an element's own state in private signals and derive the rest with `computed`:

```ts
class CartElement extends SignalLitElement {
  readonly #prices = signal<readonly number[]>([]);
  readonly #total = computed(() => this.#prices.get().reduce((sum, price) => sum + price, 0));

  protected override render() {
    return html`${this.#prices.get().length} items, ${this.#total.get()}`;
  }
}
```

For state that comes in from outside, use a [signal property](/lit-kit/guides/signal-property) or an [`ObserveController`](/lit-kit/guides/observing).

## Effects

`updateEffect()` runs a function after the pending update, and again whenever a signal it reads changes. The element disposes its effects when it disconnects, so start them in `connectedCallback`:

```ts
class ChartElement extends SignalLitElement {
  readonly #points = signal<readonly number[]>([]);

  override connectedCallback(): void {
    super.connectedCallback();
    this.updateEffect(() => this.#draw(this.#points.get()));
  }

  #draw(points: readonly number[]): void {
    // Paint the points on a canvas
  }
}
```

| Option | Effect |
| --- | --- |
| `beforeUpdate: true` | Runs before the element updates instead of after it |
| `manualDispose: true` | Stays after a disconnect, until you call the function `updateEffect()` returned |

The returned function ends an effect early. Calling it twice, or after the element has disconnected, does nothing.

## Another base class

`SignalLitElement` is `withSignals(LitElement)`. Call `withSignals` yourself when the element extends something else, such as Lit's `ReactiveElement` for an element without a template:

```ts
import { withSignals } from '@telperion/lit-kit';
import { ReactiveElement } from 'lit';

class OptionElement extends withSignals(ReactiveElement) {}
```

Statics and constructor parameters of the base class stay. Apply it once in a class hierarchy.

## Compared to SignalWatcher

Both build on `SignalWatcher` of `@lit-labs/signals`, and differ from it in two ways:

- **Its type can be written into declaration files.** A library can publish classes that extend it; see [published elements](/lit-kit/guides/published-elements).
- **Effects end the moment the element disconnects.** `SignalWatcher` waits a microtask and skips it when the element is back by then. An element that is moved within the document then runs every effect of its `connectedCallback` twice.
