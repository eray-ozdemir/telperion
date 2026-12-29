## The app asks, analytics listens

The library does not own consent. Apps ask in very different ways: a cookie banner, a settings page, a sign-up step. Your app keeps its own UI and its own stored answer, and hands analytics one stream: the purposes that are granted right now.

```ts
import { Analytics } from '@telperion/analytics';
import { ga4 } from '@telperion/analytics/ga4';

const analytics = new Analytics({
  purposes: answer$.pipe(map(answer => ({ analytics: answer === 'granted' }))),
  pages: routePatterns$,
  providers: [measurementId && ga4({ id: measurementId })],
});

analytics.run().subscribe();
```

`run()` is the whole behaviour. Subscribe while the app runs; unsubscribing stops sending.

## Purposes

| Purpose | For |
| --- | --- |
| `analytics` | Measuring visits and use |
| `ads` | Advertising, its measurement and personalization |
| `functional` | Remembering choices and personalizing the app |

A purpose that is missing, or not `true`, is denied. So `{}` is the right value before the person has answered.

Each provider names the purposes it `requires`, and nothing of it loads before all of them are granted. Other purposes are only passed on: Google Analytics 4 requires `analytics`, and `ads` changes the signals it sends.

## What a provider receives

1. **While not granted**, also on start, it is told to forget its cookies. Nothing loads and nothing is sent.
2. **On the first grant** it is installed, once, and hears the granted purposes. Then it receives the page the person is on.
3. **While granted** it receives every later page, every `track()` call and every change of the purposes. It hears an answer before the pages and events that answer allows.
4. **When consent is taken back** it forgets its cookies, hears the new purposes, and receives no more pages or events.

Pages and events that come while a provider is not granted are dropped, not queued: consent does not reach back in time. Only the current page is kept, so it can be sent once consent comes.

Try it with a provider that records its calls instead of sending them. Visit a page before granting `analytics`, then grant it, withdraw it, and reload.

<!-- demo: consent -->

## Showing the banner

`enabled` tells whether any provider is on. With no measurement id configured there is nothing to ask for:

```ts
const banner$ = combineLatest([analytics.enabled, answer$]).pipe(
  map(([enabled, answer]) => enabled && answer === undefined),
);
```

`providers` may also be a Promise or an Observable of the list, for an id that comes from a runtime config. `enabled` emits once the list is known, and only the first list counts.
