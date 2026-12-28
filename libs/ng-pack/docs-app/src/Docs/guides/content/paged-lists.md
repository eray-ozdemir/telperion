## Search, filters and page as one query

`PagedQuery` from `@telperion/ng-pack/pagination` is the query of a paged list: the search a form types, the filters its other controls choose, and the page. Give its `queryParams` to a [`fetcherSignal`](./fetching), and the list follows them.

```ts
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { fetcherSignal } from '@telperion/ng-pack/fetcher-signal';
import { ValueChangeDirective } from '@telperion/ng-pack/forms';
import { PagedQuery, type Page } from '@telperion/ng-pack/pagination';
import { PagerComponent } from '@telperion/ng-ui/pager';

@Component({
  selector: 'app-members',
  imports: [FormsModule, ValueChangeDirective, PagerComponent],
  template: `
    <form role="search" (tngValueChange)="query.searches.next($event)">
      <input type="search" name="search" ngModel aria-label="Search" />
    </form>
    @for (member of members()?.items ?? []; track member.id) {
      <li>{{ member.name }}</li>
    }
    <tui-pager [query]="query" [page]="members()" />
  `,
})
export class MembersPage {
  protected readonly query = new PagedQuery();

  // GET /api/members?page=1&pageSize=25&search=ada
  protected readonly members = fetcherSignal<Page<Member> | null>({
    url: '/api/members',
    queryParams: this.query.queryParams,
    fallback: null,
  });
}
```

- The search is trimmed and waits until typing pauses. An empty one is left out of the request.
- A new search starts over at page 1, so nobody lands on page 3 of a list that now has one.
- Create the query in an injection context, such as a field initializer, or pass an `injector`.

## The endpoint

The server takes `?page&pageSize&search` and answers a `Page`:

```ts
interface Page<T> {
  items: T[];
  total: number; // all matching items, not only this page's
  page: number; // from 1
  pageSize: number;
}
```

That is what [`@telperion/nest-pack/pagination`](/nest-pack/guides/dtos#the-page-query) takes and answers. Any other server with the same shape works too.

## Filters

Every value of the form other than `search` is a filter. Name the filters in the type argument, and put their controls into the same form:

```ts
protected readonly query = new PagedQuery<{ status: 'active' | 'invited' | null; archived: boolean }>();
```

```html
<form role="search" (tngValueChange)="query.searches.next($event)">
  <input type="search" name="search" ngModel aria-label="Search" />
  <select name="status" [ngModel]="null" aria-label="Status">
    <option [ngValue]="null">Any status</option>
    <option value="active">Active</option>
    <option value="invited">Invited</option>
  </select>
  <label><input type="checkbox" name="archived" [ngModel]="false" /> Archived only</label>
</form>
```

A changed filter also starts over at page 1, but it does not wait: only the search is debounced. Keep free text in `search`, because a text input among the filters sends a request with every keystroke.

Empty filters (`null`, `undefined`, `''` and `false`) are left out of the request. Every other value is sent as text, so a checked box is `archived=true`.

When the query parameters differ from the form's values, map them with `filters`:

```ts
protected readonly query = new PagedQuery<{ from: Date | null; tags: string[] }>({
  filters: ({ from, tags = [] }) => ({ since: from?.toISOString().slice(0, 10), tags: tags.join(',') }),
});
```

A filter cannot be named `page`, `pageSize` or `search`: those stay the query's own.

## The pager

`page` is a writable signal, and a pager is whatever sets it. `<tui-pager>` of `@telperion/ng-ui/pager` is one. Your own needs `PagedQuery.pageCount()`, which counts an empty or missing page as one:

```ts
protected readonly pageCount = computed(() => PagedQuery.pageCount(this.members()));
```

```html
<button [disabled]="query.page() === 1" (click)="query.page.set(query.page() - 1)">Previous</button>
Page {{ query.page() }} of {{ pageCount() }}
<button [disabled]="query.page() >= pageCount()" (click)="query.page.set(query.page() + 1)">Next</button>
```

## Options

| Option | Default | |
| --- | --- | --- |
| `pageSize` | `25` | The items per page |
| `debounce` | `300` | Milliseconds the search waits for typing to pause |
| `filters` | the values as they are | Maps the form's values to query parameters |
| `injector` | the current one | Needed outside an injection context |
