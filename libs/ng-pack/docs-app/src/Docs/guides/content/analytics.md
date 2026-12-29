## Nothing before consent

`provideAnalytics()` runs [`@telperion/analytics`](https://www.npmjs.com/package/@telperion/analytics) over the app's routes. A provider such as Google Analytics 4 loads only once the purposes it needs are granted. When consent is taken back, it stops sending and its cookies are removed.

The answer stays yours: the app has its own banner and stores what the person chose. Analytics only reads which purposes are granted now.

```bash
pnpm add @telperion/analytics
```

```ts
import { type ApplicationConfig, computed } from '@angular/core';
import { provideRouter } from '@angular/router';
import { ga4 } from '@telperion/analytics/ga4';
import { provideAnalytics } from '@telperion/ng-pack/analytics';
import { localStorageSignal, provideLocalStorage } from '@telperion/ng-pack/storage-signals';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideLocalStorage('my-app'),
    provideAnalytics(() => {
      const answer = localStorageSignal<'granted' | 'denied'>('consent', 'analytics');

      return {
        purposes: computed(() => ({ analytics: answer() === 'granted' })),
        providers: [ga4({ id: 'G-XXXXXXXXXX' })],
      };
    }),
  ],
};
```

The function runs once, in an injection context. The purposes are `analytics`, `ads` and `functional`, as a signal or an `Observable`; a missing one is denied.

## The measurement id from the runtime config

`providers` may also be a `Promise` or an `Observable` of the list, and a falsy entry is off. With a [runtime config](./app-config), an environment without an id has no analytics:

```ts
providers: inject(AppConfig).value$.pipe(
  map((config) => [config.gaMeasurementId && ga4({ id: config.gaMeasurementId })]),
),
```

Only the first list counts.

## The banner

`AnalyticsService.enabled()` says whether any provider is on. Without one there is nothing to ask for:

```ts
@Component({
  selector: 'app-consent',
  template: `
    @if (asking()) {
      <section aria-label="Cookies">
        <p>May we count visits with Google Analytics?</p>
        <button (click)="answer.set('granted')">Yes</button>
        <button (click)="answer.set('denied')">No</button>
      </section>
    } @else if (analytics.enabled()) {
      <button (click)="answer.delete()">Cookies</button>
    }
  `,
})
export class Consent {
  protected readonly analytics = inject(AnalyticsService);
  protected readonly answer = localStorageSignal<'granted' | 'denied'>('consent', 'analytics');
  protected readonly asking = computed(() => this.analytics.enabled() && this.answer() === undefined);
}
```

The "Cookies" button deletes the answer. That takes the consent back at once, and the banner asks again.

## Page views

Every completed navigation is a page view, sent as the pattern of its route: `/drops/:id`, never `/drops/42?key=…`. No id, query or fragment leaves the app, and you write no code for it. When consent comes, the current page is sent.

## Events

Declare the app's events once, and `track()` checks names and parameters at compile time:

```ts
declare module '@telperion/analytics/core/events' {
  interface AnalyticsEvents {
    plan_chosen: { plan: 'free' | 'pro' };
  }
}
```

```ts
this.analytics.track('plan_chosen', { plan: 'pro' });
```

An event goes to the providers whose purposes are granted at that moment. Others never get it, also not after a later consent. Keep ids, names and free text out of the parameters.

## Content-Security-Policy

The policy of the page has to allow the providers' addresses. `analyticsCsp()` lists them, and it runs in Node too. No `'unsafe-inline'` is needed.

```ts
import { analyticsCsp } from '@telperion/analytics/csp';

const { scriptSrc, connectSrc, imgSrc } = analyticsCsp([ga4({ id: 'G-XXXXXXXXXX' })]);
```

## Server and tests

During server-side rendering nothing loads and nothing is sent.

In a test, `provideAnalyticsTesting()` replaces the page with one in memory, and `recordingProvider()` keeps what the app would have sent:

```ts
import { recordingProvider } from '@telperion/analytics/testing';
import { provideAnalytics, provideAnalyticsTesting } from '@telperion/ng-pack/analytics';

const provider = recordingProvider();

TestBed.configureTestingModule({
  providers: [
    provideRouter(routes),
    provideAnalytics({ purposes: of({ analytics: true }), providers: [provider] }),
    provideAnalyticsTesting(),
  ],
});

// provider.pageViews, provider.events
```
