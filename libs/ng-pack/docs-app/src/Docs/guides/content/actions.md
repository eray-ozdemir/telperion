## One declaration per action

`actionSignal()` runs a request each time `run(input)` is called, and derives its state from those runs: `pending()`, `inputs()` (the inputs in flight), `error()`, `message()` and, as its value, the last result. No flag is set in one method and read in another.

```ts
import { Injectable, computed } from '@angular/core';
import { actionSignal } from '@telperion/ng-pack/action-signal';
import { fetcherSignal } from '@telperion/ng-pack/fetcher-signal';

@Injectable()
export class MembersService {
  readonly members = fetcherSignal<Member[]>({ url: '/api/members', fallback: [] });

  readonly remove = actionSignal({
    request: (userId: string, { http }) => http.delete<void>(`/api/members/${userId}`),
    reloads: [this.members],
  });
}
```

`request` returns an `Observable` or a `Promise`; an error fails the run, and the last value is its result. Its context has `http` (`HttpClient`) and `fetcher` (a [`constructFetcher()`](../utils/construct-fetcher) fetcher without retries), each injected only when read. Work that is not a request (`getUserMedia`, a messenger request, IndexedDB) reads neither and needs no `HttpClient`. The context also has the `signal` of the run, aborted when it is cancelled: pass it to `fetch` and other work that returns a `Promise`.

`reloads` lists the `fetcherSignal`s that show the changed data. The action stays pending until they have their new values, so the list never shows the old state after a success.

## No double submits

A run that arrives while another is in flight is ignored by default, like a button that cannot be pressed twice. `strategy` picks another rule:

| `strategy` | A run during another one |
| --- | --- |
| `exhaust` (default) | is ignored |
| `concat` | waits for the earlier ones |
| `merge` | runs next to them |
| `switch` | cancels the running one |
| `trailing` | waits; only the newest waiting one is kept |
| `join` | shares the running one (with `run()`, the same as `exhaust`) |

`trailing` saves a draft while someone types: one request at a time, and the last text always arrives.

The rules and the state come from `@telperion/action`, which does the same without Angular.

## With a template-driven form

The form hands its value over on a valid submit, and resets itself after a success. The component has no form code.

```html
<form (tngValidSubmit)="service.invite.run($event)" [tngResetOn]="service.invite.succeeded">
  <input type="email" name="email" ngModel required email />
  @if (service.invite.message(); as message) {
    <p role="alert">{{ message }}</p>
  }
  <button type="submit" [disabled]="service.invite.pending()">Invite</button>
</form>
```

`message()` is the error as a sentence for the user (see [`describeHttpError`](../utils/describe-http-error)); `messages: { 404: 'This board was deleted' }` words known statuses, and `codes: { LAST_OWNER: 'Keep one owner' }` words the error `code` of the response body before them (an entry may be a function of the body's details); `offline` words a request that got no answer, and `fallback` every other error, in place of the server's text. State the app's general sentences once with `provideHttpErrorMessages({ offline, fallback, statuses, codes })` from `@telperion/ng-pack/utils`: every action's options merge over them (`messages` and `codes` entry by entry), and the `describeHttpError` pipe starts from them too. For one message from several actions, read `a.message() ?? b.message()`. `succeeded`, `failed` and `settled` are `Observable`s of each run's outcome.

## In a dialog

`dialogSignal()` from `@telperion/ng-pack/dialog` holds the item a dialog asks about, `null` while it is closed. Given the action, it closes after a success and stays open after a failure, with the message on screen. Opening it again forgets the old error.

```ts
readonly removing = dialogSignal<Member>(this.service.remove);
```

```html
<button (click)="removing.open(member)">Remove</button>

<dialog [tngDialog]="removing">
  @if (removing.shown(); as member) {
    <p>Remove {{ member.name }}?</p>
    @if (service.remove.message(); as message) {
      <p role="alert">{{ message }}</p>
    }
    <button (click)="removing.close()">Keep</button>
    <button [disabled]="service.remove.pending()" (click)="service.remove.run(member.id)">Remove</button>
  }
</dialog>
```

`[tngDialog]` works on the native `<dialog>` and on any element with its interface (`showModal()`, `close()`, `open` and a `close` event), such as `<tp-dialog>`. `shown()` keeps the item until the closing animation is over, so the text does not vanish from a dialog that is fading out.

## State from several actions

`foldActions()` folds the outcomes of several actions into one signal, with a reducer per action: `onRun`, `onSuccess`, `onFailure` or `onSettled`.

```ts
readonly tokens = foldActions(initialTokens, [
  onSuccess(this.create, (tokens, created) => [...tokens, created]),
  onSuccess(this.revoke, (tokens, _, id) => tokens.filter((token) => token.id !== id)),
]);
```
