## Record what the app sends

`recordingProvider()` takes the place of a real one and keeps every call. `memoryPage()` takes the place of the browser, so the tests need no DOM and load nothing.

```ts
import { Analytics, type AnalyticsPurposes } from '@telperion/analytics';
import { memoryPage, recordingProvider } from '@telperion/analytics/testing';
import { BehaviorSubject } from 'rxjs';
import { expect, it } from 'vitest';

it('sends the current page once consent comes', async () => {
  const purposes = new BehaviorSubject<AnalyticsPurposes>({});
  const pages = new BehaviorSubject('/drops/:id');
  const provider = recordingProvider();
  const analytics = new Analytics({ purposes, pages, providers: [provider], page: memoryPage() });
  const running = analytics.run().subscribe();

  // The list of providers is read asynchronously
  await new Promise(resolve => setTimeout(resolve));
  expect(provider.pageViews).toEqual([]);

  purposes.next({ analytics: true });
  expect(provider.pageViews.map(({ path }) => path)).toEqual(['/drops/:id']);

  running.unsubscribe();
});
```

After that first wait everything is synchronous.

## What it keeps

| Member | Holds |
| --- | --- |
| `calls` | Every call in order: `install`, `purposes`, `pageView`, `event`, `forget` |
| `pageViews` | The page views only |
| `events` | The custom events only |

Use `calls` when the order matters, for example that nothing follows a withdrawal:

```ts
purposes.next({});
analytics.track('plan_chosen', { plan: 'pro' });

expect(provider.calls.slice(-2)).toEqual([
  { type: 'forget' },
  { type: 'purposes', granted: {} },
]);
```

It requires `analytics` by default. Pass other purposes, or sources for a policy test, as options:

```ts
recordingProvider({ requires: ['ads'], csp: { scriptSrc: ['https://ads.example.com'] } });
```

## Test a real provider

`memoryPage()` also records what a provider does to the page. Nothing is downloaded:

```ts
const page = memoryPage({ origin: 'https://app.example.com', referrer: 'https://search.example.com' });

ga4({ id: 'G-TEST000000' }).install(page);

page.scripts; // ['https://www.googletagmanager.com/gtag/js?id=G-TEST000000']
page.globals['dataLayer']; // the gtag commands
page.expired; // the cookie patterns that were expired
```

With `blocked: true`, every script load fails, as with a content blocker.
