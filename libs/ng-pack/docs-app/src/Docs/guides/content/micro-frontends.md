## Shell and remotes

A shell mounts remotes: apps that are built and deployed on their own. [`@telperion/mfe`](https://www.npmjs.com/package/@telperion/mfe) is the contract between them, one `bootstrap` function per remote, and it does not care about the framework on either side. `@telperion/ng-pack/mfe` has both ends for Angular:

| | For |
| --- | --- |
| `createNgMfe()` | a remote written in Angular |
| `<tng-mfe-outlet>` | a shell written in Angular, or a remote that holds other remotes |

What the shell hands to its remotes, the `context`, is yours. Keep its type and its token in a package they share:

```ts
export interface ShellContext {
  readonly apiBaseUrl: string;
  setTitle(title: string): void;
}

export const SHELL = new InjectionToken<ShellContext>('SHELL');
```

## An Angular remote

`createNgMfe()` returns the `bootstrap` function the remote exposes. It is `bootstrapApplication()` with a config built from what the shell passes:

```ts
import { provideHttpClient } from '@angular/common/http';
import { provideRouter } from '@angular/router';
import { createNgMfe } from '@telperion/ng-pack/mfe';

export const bootstrap = createNgMfe<ShellContext>(Calendar, ({ context }) => ({
  providers: [provideRouter(routes), provideHttpClient(), { provide: SHELL, useValue: context }],
}));
```

- Every mount is an application of its own. Unmounting destroys it and removes its element.
- The router stays below the path the shell gives, so write the routes as if the app lived at `/`. See [Routing](./routing#more-than-one-router-on-the-page).
- Nothing else is provided. Leave `provideBrowserGlobalErrorListeners()` to the shell: it listens to the whole page, so every remote that has it reports the same error again.

### Titles

A route's `title` goes straight to `document.title`. To let the shell decide, replace Angular's `Title`:

```ts
{
  provide: Title,
  useValue: { setTitle: (title: string) => context.setTitle(title), getTitle: () => document.title },
}
```

## An Angular shell

Say once how a remote is loaded and what it gets. `load` returns the remote's module, from Native Federation, Module Federation or a plain `import()`:

```ts
import { provideMfeOutlet } from '@telperion/ng-pack/mfe';

provideMfeOutlet(() => ({
  load: (remote) => loadRemoteModule<MfeRemoteModule<ShellContext>>(remote, './bootstrap'),
  context: inject(SHELL),
}));
```

Then place the outlet where the remote goes:

```ts
import { MfeErrorDirective, MfeLoadingDirective, MfeOutletComponent } from '@telperion/ng-pack/mfe';

@Component({
  selector: 'app-calendar-page',
  imports: [MfeOutletComponent, MfeLoadingDirective, MfeErrorDirective],
  template: `
    <tng-mfe-outlet remote="calendar" path="calendar">
      <ng-template tngMfeLoading><p role="status">Loading…</p></ng-template>
      <ng-template tngMfeError let-retry="retry">
        <p role="alert">Could not open the calendar.</p>
        <button type="button" (click)="retry()">Try again</button>
      </ng-template>
    </tng-mfe-outlet>
  `,
})
export class CalendarPage {}
```

`remote` is the name given to `load`, and `path` is where the remote lives below this app's own base path. The remote is unmounted with the outlet, and replaced when an input changes.

The outlet has no texts or styles of its own: without a template for a state, nothing shows in it. It does not log errors either; `let-error` on the error template is what failed.

`retry()` calls `load` again. Some loaders remember a file that failed to download until the page reloads. With one of those, offer a reload instead.

On the server only the loading template renders. The remote loads in the browser.

## A route for a remote

Give the remote every URL below its path with a wildcard child:

```ts
export const routes: Routes = [
  { path: 'calendar', children: [{ path: '**', component: CalendarPage }] },
];
```

It matches `/calendar` and everything below it, and the page stays while the remote navigates inside it.
