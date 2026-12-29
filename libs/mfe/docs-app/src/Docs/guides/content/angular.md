## @telperion/ng-pack/mfe

[`@telperion/ng-pack/mfe`](/ng-pack/mfe) is the Angular layer over this contract. Either side can be Angular, and the other side does not have to know.

## An Angular app as a remote

`createNgMfe` returns the `bootstrap` function. It is `bootstrapApplication` with the config built from what the shell passes:

```ts
import { createNgMfe } from '@telperion/ng-pack/mfe';

export const bootstrap = createNgMfe<ShellContext>(Calendar, ({ context }) => ({
  providers: [
    provideRouter(routes),
    provideHttpClient(),
    { provide: SHELL, useValue: context },
  ],
}));
```

- Every mount is an application of its own, destroyed on unmount.
- The router stays below the shell's `basePath`, so write the routes as if the app lived at `/`.
- Leave `provideBrowserGlobalErrorListeners()` to the shell: it listens to the whole page.

## Remotes in an Angular template

`provideMfeOutlet` says once how to load a remote and what to hand to it:

```ts
provideMfeOutlet(() => {
  const shell = inject(SHELL);

  return { load: remote => shell.loadRemote(remote), context: shell };
});
```

`<tng-mfe-outlet>` then mounts one, of any framework, with templates for the [loading and error states](./states):

```html
<tng-mfe-outlet remote="calendar" path="calendar">
  <ng-template tngMfeLoading><p role="status">Loading…</p></ng-template>
  <ng-template tngMfeError let-retry="retry">
    <p role="alert">Could not open the calendar.</p>
    <button type="button" (click)="retry()">Try again</button>
  </ng-template>
</tng-mfe-outlet>
```

To give a remote every path below its own, use a wildcard child route. The page stays while the remote navigates:

```ts
export const routes: Routes = [
  { path: 'calendar', children: [{ path: '**', component: CalendarPage }] },
];
```

See its [API reference](/ng-pack/mfe) for the details.
