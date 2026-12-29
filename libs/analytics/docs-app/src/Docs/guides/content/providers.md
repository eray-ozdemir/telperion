## A plain object

A provider says what it needs consent for, which hosts it uses, how it is loaded and how it is forgotten. `Analytics` does the rest: it calls these functions at the right time, and never before consent.

```ts
import type { AnalyticsProvider } from '@telperion/analytics';

type Stats = (command: string, data: object) => void;

export const stats = (site: string): AnalyticsProvider => ({
  requires: ['analytics'],
  csp: {
    scriptSrc: ['https://stats.example.com'],
    connectSrc: ['https://stats.example.com'],
  },
  install: page => {
    const queue: [string, object][] = [];
    const send: Stats = (command, data) => queue.push([command, data]);

    page.globals['stats'] = { site, queue };
    page.loadScript('https://stats.example.com/script.js').catch(() => undefined);

    return {
      purposes: () => undefined,
      pageView: view => send('page', { url: view.location, referrer: page.referrer }),
      event: ({ name, params }) => send(name, params),
    };
  },
  forget: page => page.expireCookies(/^stats_/),
});
```

This one hands a queue to an imaginary script. What the globals look like is up to the service you connect.

## The contract

| Member | When it is called |
| --- | --- |
| `install(page)` | Once, on the first grant of every purpose in `requires` |
| `session.purposes(granted)` | After the install, and on every change of the purposes |
| `session.pageView(view)` | For the current page, and every later one, while granted |
| `session.event(event)` | For every `track()` call while granted |
| `forget(page)` | Whenever the purposes are not granted, also on start |

`forget` can run before `install` ever did, so it must not rely on it. After consent is taken back and given again, `install` is not called a second time.

## The page

A provider reaches the browser only through the `AnalyticsPage` it receives:

- `origin`, and `referrer` as an origin
- `globals`: the window, where a tag keeps its state
- `loadScript(src)`: loads a script once, and rejects when it is blocked
- `expireCookies(match)`: on the host and every parent domain

That is what makes it [testable](./testing) without a document.
