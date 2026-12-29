## Extend an element of a library

A Lit element from a package you did not write can follow your signals too. Wrap its class with `withSignals` and extend the result:

```ts
import { signal } from '@lit-labs/signals';
import { withSignals } from '@telperion/lit-kit';
import type { PropertyValues } from 'lit';
import { BadgeElement } from 'some-lit-library';

const unread = signal(0);

class UnreadBadge extends withSignals(BadgeElement) {
  protected override willUpdate(changed: PropertyValues): void {
    super.willUpdate(changed);
    this.label = String(unread.get());
  }
}

customElements.define('unread-badge', UnreadBadge);
```

The signal is read during the update, so the badge updates when it changes. Register your class under a name of its own: the library's element keeps its name.

`withSignals` is applied once in a class hierarchy. When the library's element already extends `SignalLitElement`, as `DurationElement` of `@telperion/elements` does, extend it directly:

```ts
import { DurationElement } from '@telperion/elements/duration';

const startedAt = signal(Date.now());

class SessionClock extends DurationElement {
  override connectedCallback(): void {
    super.connectedCallback();
    this.updateEffect(() => {
      this.since = startedAt.get();
    });
  }
}

customElements.define('session-clock', SessionClock);
```

## Publish elements that others extend

The elements of your own library can extend `SignalLitElement`, and their declaration files stay valid:

```ts
export class MeterElement extends SignalLitElement {
  @signalProperty({ type: Number }) value = 0;
}
```

With `SignalWatcher(LitElement)` in its place, TypeScript cannot write the declaration file: the mixin's type names an interface that `@lit-labs/signals` does not export. The type of `withSignals`, `WithSignals`, only uses exported names.

## Dependencies

Signals only work across packages that share one copy of the signals library, and Lit warns about more than one copy of itself. List `lit` and `@lit-labs/signals` as peer dependencies of a library, so that the app installs one of each:

```json
{
  "dependencies": {
    "@telperion/lit-kit": "^1.0.0"
  },
  "peerDependencies": {
    "@lit-labs/signals": "*",
    "lit": "^3.0.0"
  }
}
```

## Import only what you use

Each export also has its own path:

```ts
import { ObserveController } from '@telperion/lit-kit/observe-controller';
import { SignalLitElement } from '@telperion/lit-kit/signal-lit-element';
import { signalProperty } from '@telperion/lit-kit/signal-property';
import { withSignals } from '@telperion/lit-kit/with-signals';
```
