## A property held in a signal

`signalProperty` is Lit's `@property()` with its value in a signal. A `computed`, an effect or another element that reads the property follows it, whether it was set as an attribute or as a property.

```ts
import { computed } from '@lit-labs/signals';
import { SignalLitElement, signalProperty } from '@telperion/lit-kit';
import { html } from 'lit';

class MeterElement extends SignalLitElement {
  @signalProperty({ type: Number }) value = 0;
  @signalProperty({ type: Number }) max = 100;

  readonly #percent = computed(() => Math.round((this.value / this.max) * 100));

  protected override render() {
    return html`${this.#percent.get()}%`;
  }
}

customElements.define('my-meter', MeterElement);
```

```html
<my-meter value="30" max="60"></my-meter>
```

Without it, a `computed` needs a private signal with a getter and a setter around it. Read and write the property as usual; there is no `.get()`.

## Options

It takes the options of `@property()` except `noAccessor`: `type`, `attribute`, `reflect`, `converter`, `hasChanged` and the rest. `hasChanged` also decides whether the signal changes.

```ts
class SeriesElement extends SignalLitElement {
  @signalProperty({ type: Boolean, reflect: true }) stacked = false;

  // An equal list changes nothing, so nothing that reads it runs again
  @signalProperty<readonly number[]>({ attribute: false, hasChanged: (next, old) => String(next) !== String(old) })
  values: readonly number[] = [];
}
```

## Normalize what is written

A removed attribute writes `null`, and `type: Number` turns a wrong attribute into `NaN`. `normalize` turns a written value into the one the property holds, so the rest of the element sees one shape:

```ts
class LabelElement extends SignalLitElement {
  @signalProperty<string>({ normalize: label => label ?? '' }) label = '';
  @signalProperty<number>({ type: Number, normalize: max => (Number.isFinite(max) ? max! : 1) }) max = 1;
}
```

The initial value does not go through `normalize`.

## Writing does not track

An effect that writes the property does not depend on it, so this effect runs only when `source` changes:

```ts
this.updateEffect(() => {
  this.label = source.get();
});
```

## When to write the getter and setter

Keep a private signal with a getter and a setter when the property reads as something else than what was written, such as a key that falls back to the label, or when it accepts a wider type than it returns.

## Decorator settings

The same as for `@property()`:

| Written on | Needs |
| --- | --- |
| A field | `experimentalDecorators: true` and `useDefineForClassFields: false` in the tsconfig |
| `accessor` | Nothing more; works with standard and with legacy decorators |

```ts
class UnitElement extends SignalLitElement {
  @signalProperty() accessor unit: string | null = 'px';
}
```

Tools that read `@property` from the source, such as a custom elements manifest analyzer, do not know this decorator. Describe the attribute with `@attr` in the doc comment.
