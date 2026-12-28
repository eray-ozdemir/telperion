## Read them from the providers

Each provider names the hosts it needs. `analyticsCsp` joins the ones that are on, each source once:

```ts
import { analyticsCsp } from '@telperion/analytics/csp';
import { ga4 } from '@telperion/analytics/ga4';

const id = process.env['GA_MEASUREMENT_ID'];
const { scriptSrc, connectSrc, imgSrc } = analyticsCsp([id && ga4({ id })]);

const policy = [
  ['script-src', "'self'", ...scriptSrc],
  ['connect-src', "'self'", ...connectSrc],
  ['img-src', "'self'", ...imgSrc],
].map(directive => directive.join(' ')).join('; ');
```

It only reads data and never touches a page, so it runs in Node: in the server that sends the header, or in a build script that writes it. With every provider off the lists are empty, and the policy names no analytics host.

## Google Analytics 4

For a policy that is written by hand:

| Directive | Sources |
| --- | --- |
| `script-src` | `https://www.googletagmanager.com` |
| `connect-src` | `https://*.google-analytics.com` `https://*.analytics.google.com` `https://*.googletagmanager.com` |
| `img-src` | `https://*.google-analytics.com` `https://*.googletagmanager.com` |

No `'unsafe-inline'` and no nonce is needed: the library adds no inline script.

A [provider of your own](./providers) names its sources in `csp` and is then part of the same policy.
