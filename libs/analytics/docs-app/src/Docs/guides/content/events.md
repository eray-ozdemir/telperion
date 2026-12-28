## Declare them once

`AnalyticsEvents` is empty by default, so `track()` accepts nothing until the app declares its events. Augment the interface with each event's name and parameters:

```ts
declare module '@telperion/analytics/core/events' {
  interface AnalyticsEvents {
    drop_created: { files: number };
    plan_chosen: { plan: 'free' | 'pro' };
  }
}
```

`@telperion/analytics/core/events` is the module that declares the interface. The augmenting file must be a module too: give it an `import` or an `export {}`.

## Send them

```ts
analytics.track('plan_chosen', { plan: 'pro' });
```

A misspelt name, a missing parameter or a plan that does not exist is a compile error. Nothing is checked in the browser.

The event goes to every provider whose purposes are granted at that moment. Otherwise it is dropped, so call `track()` without asking about consent first.

## What to leave out

Parameters are sent as they are; only page views are scrubbed. Keep ids, names and free text out of them. Types help: prefer a number, a boolean or a short union to a `string`.
