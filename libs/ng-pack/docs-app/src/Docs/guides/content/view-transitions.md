## A signal write that animates

A [view transition](https://developer.mozilla.org/docs/Web/API/View_Transition_API) takes a picture of the page, lets it change, and animates from the old picture to the new page. In Angular the page has changed only once the new state is rendered, so the write and the wait for the render both belong inside the transition. `viewTransitionSignal()` wraps a writable signal and does that for every write.

```ts
import { Component, computed, signal } from '@angular/core';
import { viewTransitionSignal } from '@telperion/ng-pack/view-transition';

@Component({
  selector: 'app-books',
  template: `
    <button (click)="order.set('price')">Sort by price</button>
    @for (book of sorted(); track book.id) {
      <li [style.view-transition-name]="'book-' + book.id">{{ book.title }}</li>
    }
  `,
})
export class Books {
  readonly order = viewTransitionSignal(signal<'title' | 'price'>('title'));
  readonly sorted = computed(() => sortBooks(BOOKS, this.order()));
}
```

Elements with a `view-transition-name` move from their old place to the new one; the rest of the page cross-fades. A name may be on one element of the page at a time.

<!-- demo: view-transition -->

Both buttons change the same signal. The first writes through `viewTransitionSignal()`, the second writes to the wrapped signal, which changes the page at once.

## Which signals

Any writable signal can be wrapped: a `signal()`, a `linkedSignal()`, or a [storage signal](./storage) that keeps the value for the next visit. Keep a reference to the source when some changes should not animate:

```ts
readonly layout = localStorageSignal<'grid' | 'list'>('settings', 'layout');
readonly animatedLayout = viewTransitionSignal(this.layout);
```

The value changes a moment after `set()`, inside the transition. Until then the signal still reads the old value.

## A different animation per change

`types` names each change, and the styles pick the animation with `:active-view-transition-type()`:

```ts
readonly editing = viewTransitionSignal(signal(false), {
  types: (_from, to) => [to ? 'edit' : 'view'],
});
```

```css
:active-view-transition-type(edit)::view-transition-new(root) {
  animation: shrink 250ms ease both;
}

@keyframes shrink {
  from {
    scale: 1.25;
  }
}
```

## Navigations

The router animates its own navigations with `withViewTransitions()`. `routeTransitionTypes()` from `@telperion/ng-pack/router` gives each one its types, by the routes it goes between:

```ts
import { provideRouter, withViewTransitions } from '@angular/router';
import { routeTransitionTypes } from '@telperion/ng-pack/router';

provideRouter(
  routes,
  withViewTransitions(
    routeTransitionTypes(
      {
        '>settings': () => ['open'],
        'settings>': () => ['close'],
        'meetings>meetings/:id': () => ['forward'],
      },
      { skipInitialTransition: true },
    ),
  ),
);
```

A key is `from>to`: the `path`s of the routes before and after, joined with `/`. The empty path is `''`, so `'>settings'` goes from the home page to the settings. A navigation without a key gets no types. The functions run in an injection context and get the router's `ViewTransitionInfo`, so a service can say which way the next page lies.

## Browsers and reduced motion

Where the browser has no view transitions, and on the server, a write just writes. Where it has no types, the transition runs without them.

Turn the animations off for people who asked for less motion:

```css
@media (prefers-reduced-motion: reduce) {
  ::view-transition-group(*),
  ::view-transition-old(*),
  ::view-transition-new(*) {
    animation: none !important;
  }
}
```
