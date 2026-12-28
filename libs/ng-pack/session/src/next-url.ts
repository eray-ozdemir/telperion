/** A path of this app: one leading slash. `//host` and `/\host` lead to another site */
const SAME_APP = /^\/(?![/\\])/;

/**
 * Where to go after a sign-in: `next`, when it is an address of this app, else `fallback`. `next` comes from the URL,
 * so anybody can put another site there.
 *
 * ```ts
 * router.navigateByUrl(nextUrl(route.snapshot.queryParamMap.get('next'), '/'));
 * ```
 */
export function nextUrl(next: string | null | undefined, fallback: string): string {
  return next && SAME_APP.test(next) ? next : fallback;
}
