## Parameters as signals

`route.snapshot.paramMap` reads a parameter once. When the router keeps the component for the next URL (`/meetings/1` → `/meetings/2`), the snapshot still says `1`. `routeParam()` and `queryParam()` from `@telperion/ng-pack/router` follow the route instead.

```ts
import { Component, computed } from '@angular/core';
import { fetcherSignal } from '@telperion/ng-pack/fetcher-signal';
import { queryParam, routeParam } from '@telperion/ng-pack/router';

@Component({
  selector: 'app-meeting',
  template: `<h1>{{ meeting()?.title }}</h1>`,
})
export class MeetingPage {
  // /meetings/:id?tab=notes
  readonly id = routeParam('id');
  readonly tab = queryParam('tab');
  readonly activeTab = computed(() => this.tab() || 'agenda');

  readonly meeting = fetcherSignal<Meeting | null>({
    url: '/api/meetings/:id',
    params: computed(() => ({ id: this.id() })),
    fallback: null,
  });
}
```

Both are `Signal<string>`, and `''` while the parameter is missing. They read the route of the component that calls them, so call them in a routed component or a service it provides. A root service sees only the root route.

## The page without its ids

`routePattern()` is the pattern of the active route: `/meetings/:id` on `/meetings/42?tab=notes`. Use it wherever a page is reported, such as a log entry or an error report, so that no id or query leaves the app.

```ts
readonly page = routePattern();
```

The signal does not change between two pages of one pattern. To count navigations, use `routePatternOf()` on the router's events. [Analytics](./analytics) already does.

## A router without the address bar

Some pages do not own their URL: a browser extension's popup, an embedded widget, a dialog with routes of its own. `provideMemoryLocation()` keeps the router's history in memory.

```ts
import { provideRouter } from '@angular/router';
import { provideMemoryLocation } from '@telperion/ng-pack/router';

bootstrapApplication(Popup, {
  providers: [provideRouter(routes), provideMemoryLocation({ url: '/welcome' })],
});
```

`routerLink`, guards and `Location.back()` work as usual, through the app's own history. The browser's Back button does not move it, and a reload starts at `url` again. Keep what must survive a reload in a [storage signal](./storage).

## More than one router on the page

An Angular app inside another app, or in a site that changes pages without a reload, shares the address bar with it. `provideBasePathRouting()` keeps its router below one path and away from every other URL.

```ts
import { provideBasePathRouting } from '@telperion/ng-pack/router';

bootstrapApplication(Calendar, {
  providers: [provideRouter(routes), provideBasePathRouting('/app/calendar')],
});
```

Write the routes as if the app lived at `/`. `APP_BASE_HREF` alone does not do this: the router would still hear the Back that leaves `/app/calendar`, take `/app` for a page of its own and show its not-found route.

An Angular [micro frontend](./micro-frontends) made with `createNgMfe()` has this already, and works on the address bar of its shell.

## Links in content from elsewhere

A plain `<a href>` in HTML from a server loads the whole app again. `[tngPlainLinks]` sends such links through the router:

```html
<article tngPlainLinks [innerHTML]="html()"></article>
```

Links to other origins, with a `target` or `download`, and clicks that open a new tab are left to the browser. When the content links to files of the same origin, say which addresses are pages: `[tngPlainLinks]="isPage"`.

## Animated navigations

`routeTransitionTypes()` names each navigation for the styles, by the routes it goes between: see [View transitions](./view-transitions#navigations).
