import { HttpParams } from '@angular/common/http';
import { inject, InjectionToken, type Provider } from '@angular/core';
import { jsonEqual } from '@telperion/js-utils/object/json-equal';

/** The parts of a request whose change makes it another request */
export type FetcherRequestPart = 'url' | 'method' | 'headers' | 'body' | 'queryParams' | 'params';

/** What a {@link FetcherKeep} function sees when a request starts, and when it fails */
export interface FetcherKeepStep<Result = unknown> {
  /** The value that is shown: the answer to an earlier request */
  readonly value: Result;
  /**
   * What differs between this request and the one the value answered, in content: `['params']` for another item,
   * empty for a reload
   */
  readonly changed: readonly FetcherRequestPart[];
  /** Why this request failed; `null` while it starts */
  readonly error: Error | null;
}

/** A ready-made rule of {@link fetcherKeep} */
export type FetcherKeepName = 'until-answered' | 'same-request' | 'until-error';

/**
 * Whether a `fetcherSignal` goes on showing the value it has when a request starts, and when it fails. A name, or a
 * function that answers `false` to go back to `fallback`:
 *
 * - `'until-answered'` (the default): until the next request has an answer. It stays while another page or search
 *   loads and when a reload fails, and goes when a changed request fails. For lists and searches
 * - `'same-request'`: only for the same request. It stays when a reload fails, and goes as soon as the request changes.
 *   For the page of one item, where the last item must not show under the next one's address
 * - `'until-error'`: until any request fails, also a reload
 */
export type FetcherKeep<Result = unknown> = FetcherKeepName | ((step: FetcherKeepStep<Result>) => boolean);

/**
 * The ready-made rules of {@link FetcherKeep} as functions, to build others on. What a status means is up to the app:
 *
 * ```ts
 * provideFetcherSignal({
 *   // As always, but nothing stays on the screen of someone who was signed out
 *   keep: step => fetcherKeep['until-answered'](step) && !isSignedOut(step.error),
 * })
 * ```
 */
export const fetcherKeep: Readonly<Record<FetcherKeepName, (step: FetcherKeepStep) => boolean>> = {
  'until-answered': ({ changed, error }) => error === null || changed.length === 0,
  'same-request': ({ changed }) => changed.length === 0,
  'until-error': ({ error }) => error === null,
};

/** Defaults of every `fetcherSignal` in an injector: see {@link provideFetcherSignal} */
export interface FetcherSignalDefaults {
  /** The rule of a `fetcherSignal` without a `keep` of its own */
  keep?: FetcherKeep;
}

const FETCHER_SIGNAL_DEFAULTS = new InjectionToken<FetcherSignalDefaults>('FETCHER_SIGNAL_DEFAULTS', { factory: () => ({}) });

/**
 * Sets the defaults of every `fetcherSignal` in this injector and below.
 *
 * ```ts
 * providers: [provideFetcherSignal({ keep: 'same-request' })]
 * ```
 */
export function provideFetcherSignal(defaults: FetcherSignalDefaults): Provider {
  return {
    provide: FETCHER_SIGNAL_DEFAULTS,
    useFactory: () => ({ ...inject(FETCHER_SIGNAL_DEFAULTS, { skipSelf: true, optional: true }), ...defaults }),
  };
}

/** The rule of one fetcher as a function: its own, the app's, or the default. Internal. */
export function keepRule<Result>(keep: FetcherKeep<Result> | undefined, injector: { get<T>(token: InjectionToken<T>, notFound: T): T }): (step: FetcherKeepStep<Result>) => boolean {
  const rule = keep ?? injector.get(FETCHER_SIGNAL_DEFAULTS, {}).keep ?? 'until-answered';

  return typeof rule === 'function' ? rule : fetcherKeep[rule];
}

/** A request as its options say it */
export type FetcherRequest = Readonly<Record<FetcherRequestPart, unknown>>;

const PARTS: readonly FetcherRequestPart[] = ['url', 'method', 'headers', 'body', 'queryParams', 'params'];

/** The parts in which two requests differ. Internal. */
export function changedParts(before: FetcherRequest, after: FetcherRequest): readonly FetcherRequestPart[] {
  return PARTS.filter(part => !sameContent(before[part], after[part]));
}

/** By content for JSON values and `HttpParams`; anything else, such as a `FormData`, only equals itself */
function sameContent(before: unknown, after: unknown): boolean {
  const [a, b] = [before, after].map(value => (value instanceof HttpParams ? value.toString() : value));

  return a === b || (isJson(a) && isJson(b) && jsonEqual(a, b));
}

function isJson(value: unknown): boolean {
  return Array.isArray(value) || (typeof value === 'object' && value !== null && [Object.prototype, null].includes(Object.getPrototypeOf(value)));
}
