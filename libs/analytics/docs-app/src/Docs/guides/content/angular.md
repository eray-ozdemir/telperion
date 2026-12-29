## @telperion/ng-pack/analytics

In Angular apps, [`@telperion/ng-pack/analytics`](/ng-pack/analytics) runs this flow for you. Purposes may be a signal, and the pages come from the router: every completed navigation is sent as its route pattern.

```ts
import { ga4 } from '@telperion/analytics/ga4';
import { provideAnalytics } from '@telperion/ng-pack/analytics';
import { localStorageSignal } from '@telperion/ng-pack/storage-signals';

export const appConfig: ApplicationConfig = {
  providers: [
    provideRouter(routes),
    provideAnalytics(() => {
      const answer = localStorageSignal<'granted' | 'denied'>('consent', 'analytics');

      return {
        purposes: computed(() => ({ analytics: answer() === 'granted' })),
        providers: [measurementId && ga4({ id: measurementId })],
      };
    }),
  ],
};
```

The function runs once in an injection context, so it may `inject()` the app's consent state or its runtime config. Analytics starts with the app, before the first navigation. Nothing loads during server-side rendering.

## The service

`AnalyticsService` has `enabled` as a signal, for the consent banner, and `track()` for [typed events](./events):

```ts
export class Pricing {
  readonly #analytics = inject(AnalyticsService);

  choose(plan: 'free' | 'pro') {
    this.#analytics.track('plan_chosen', { plan });
  }
}
```

## Tests

`provideAnalyticsTesting()` swaps the browser page for an in-memory one. Combine it with the [recording provider](./testing):

```ts
const provider = recordingProvider();

TestBed.configureTestingModule({
  providers: [
    provideRouter(routes),
    provideAnalytics({ purposes: of({ analytics: true }), providers: [provider] }),
    provideAnalyticsTesting(),
  ],
});
```

See its [API reference](/ng-pack/analytics) for the details.
