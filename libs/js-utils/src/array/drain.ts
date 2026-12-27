/**
 * #### Drain
 *
 * Takes the items out of an array one by one, from the first on, until it is empty
 *
 * An item added while the loop runs is taken as well, so it suits a list of work that grows while it is
 * done: a queue, or the nodes still to visit. When the loop stops early, the rest stays in the array.
 *
 * * * *
 * Example:
 * ```typescript
 * import { drain } from "@telperion/js-utils/array";
 *
 * const pending = [root];
 *
 * for (const folder of drain(pending)) {
 *   pending.push(...folder.children); // visited too
 * }
 *
 * pending; // []
 * ```
 * * * *
 * @param array Array to empty; it is changed
 * @template T Typeof array items
 * @return Iterator of the items, each removed from the array as it is handed out
 */
export function* drain<T>(array: T[]): Generator<T, void, undefined> {
  while (array.length > 0) yield array.shift() as T;
}
