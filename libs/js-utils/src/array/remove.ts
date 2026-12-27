/**
 * #### Remove
 *
 * Removes an item from the array
 *
 * Removes all item references if multi is set to `true`
 *
 * * * *
 * Example:
 * ```typescript
 * import { remove } from "@telperion/js-utils/array";
 *
 * const array = ["a", "b", "c", "a", "b", "c"];
 *
 * remove(array, "b"); // ["a", "c", "a", "b", "c"]
 * remove(array, "b", true); // ["a", "c", "a", "c"]
 * ```
 *
 * Prototype Example:
 * ```typescript
 * import "@telperion/js-utils/array/proto/remove";
 *
 * const array = ["a", "b", "c", "a", "b", "c"];
 *
 * array.remove("b"); // ["a", "c", "a", "b", "c"]
 * array.remove("b", true); // ["a", "c", "a", "c"]
 * ```
 * * * *
 * @param array: Array to remove the item
 * @param itemToRemove Item to remove
 * @return New array
 */
export function remove<T = unknown>(array: readonly T[], item: T, multi = false): T[] {
  let left = [...array];
  let index = left.indexOf(item);

  if (index < 0) {
    return left;
  }

  do {
    left = [...left.slice(0, index), ...left.slice(index + 1)];
    index = left.indexOf(item);
  } while (multi && index > -1);

  return left;
}
