## Send the route, not the address

Addresses carry ids, tokens in query strings and search terms. `pages` therefore takes route patterns, one per navigation:

| The person visits | The app passes | A provider receives |
| --- | --- | --- |
| `/pricing` | `/pricing` | `/pricing` |
| `/drops/42?key=s3cret#files` | `/drops/:id` | `/drops/:id` |

Most routers know the pattern of the current route. Without one, match the path against your own list:

```ts
const patterns = ['/', '/pricing', '/drops/:id'].map(pathname => new URLPattern({ pathname }));

const pages = paths$.pipe(
  map(pathname => patterns.find(pattern => pattern.test({ pathname }))?.pathname ?? '/not-found'),
);
```

Never fall back to the path itself: an address you did not expect is the one most likely to carry something private.

Every value is a page view, so going from one drop to another sends `/drops/:id` twice.

## What a page view holds

A provider receives a `PageView`, already scrubbed:

```ts
import { pageView } from '@telperion/analytics/privacy';

pageView('https://app.example.com', '/drops/:id');
// {
//   path: '/drops/:id',
//   location: 'https://app.example.com/drops/:id',
//   title: '/drops/:id',
// }
```

The title is the pattern too, because a document title can name a person or a file.

## The referrer

Providers see where the person came from as an origin only. The path and query, which may hold a search or an id, stay behind:

```ts
import { referrerOrigin } from '@telperion/analytics/privacy';

referrerOrigin('https://search.example.com/results?q=private'); // 'https://search.example.com'
referrerOrigin(''); // ''
```

## What is not there

There is no user id, and no option to add one. Whatever a provider's own script collects is up to that script; the [Google Analytics 4 guide](./ga4) lists what is switched off there.
