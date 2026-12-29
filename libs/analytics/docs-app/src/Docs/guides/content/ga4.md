## Turn it on

```ts
import { ga4 } from '@telperion/analytics/ga4';

const analytics = new Analytics({
  purposes,
  pages,
  providers: [measurementId && ga4({ id: measurementId })],
});
```

A falsy entry is off, so an environment without a measurement id loads nothing. There is no snippet to add to the HTML: `gtag.js` is loaded after the first grant of `analytics`.

## Consent Mode v2

On install, `consent default` denies everything except `security_storage`. The granted purposes follow as a `consent update`, and again on every change:

| Purpose | Signals |
| --- | --- |
| `analytics` | `analytics_storage` |
| `ads` | `ad_storage`, `ad_user_data`, `ad_personalization` |
| `functional` | `functionality_storage`, `personalization_storage` |

Only `analytics` is required. Without it nothing loads, so no cookieless pings are sent either.

`ga4ConsentMode` is the mapping on its own:

```ts
import { ga4ConsentMode } from '@telperion/analytics/ga4';

ga4ConsentMode({ analytics: true }).analytics_storage; // 'granted'
ga4ConsentMode({ analytics: true }).ad_storage; // 'denied'
```

## Private defaults

| Setting | Value | Why |
| --- | --- | --- |
| `send_page_view` | `false` | The automatic page view would carry the real address |
| `allow_google_signals` | `false` | No joining with Google accounts |
| `allow_ad_personalization_signals` | `false` | No ad personalization |
| `page_location` | the origin | No path before the first page view |
| `page_referrer` | the referrer's origin | No search terms or ids |

They are sent with `set` as well as `config`, because the container of a measurement id can configure its destination by itself and then ignore `config` as a duplicate. Each page view also `set`s its address and title first, so later hits carry the route pattern and not the document's own address.

Settings of your own go over the defaults:

```ts
ga4({ id: 'G-XXXXXXXXXX', config: { cookie_expires: 60 * 60 * 24 * 90 } });
```

## Check the data stream

Enhanced measurement is set in Google Analytics, not in this library. It can send events of its own, such as scrolls, outbound clicks and page changes based on browser history. Switch off what you do not want in the settings of the data stream.

## When it is blocked or refused

- A blocked `gtag.js`, by a content blocker or the network, is not an error. Nothing is sent.
- When `analytics` is not granted, `_ga` and `_ga_<id>` are removed on the host and every parent domain. This also happens on start, for cookies left from earlier visits.

A strict policy needs Google's hosts: see [Content-Security-Policy](./csp).
