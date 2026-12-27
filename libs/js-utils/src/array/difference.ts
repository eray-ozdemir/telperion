/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Difference Substraction Type
 */
export type Substraction<T = any> = readonly T[] | ReadonlySet<T>;

/**
 * #### Difference
 *
 * Gets the difference of the two arrays or sets
 *
 * * * *
 * Example:
 * ```typescript
 * import { difference } from "@telperion/js-utils/array";
 *
 * const base = ["a", "b", "c", "d", "a", "b", "c", "d"];
 *
 * difference(base, ["a", "b"]); // ["c", "d", "c", "d"]
 * difference(base, ["a", "b"], true); // ["c", "d", "a", "b", "c", "d"]
 * ```
 *
 * Array Prototype Example:
 * ```typescript
 * import "@telperion/js-utils/array/proto/difference";
 *
 * const base = ["a", "b", "c", "d", "a", "b", "c", "d"];
 *
 * base.difference(["a", "b"]); // ["c", "d", "c", "d"]
 * ```
 *
 * Set Prototype Example:
 * ```typescript
 * import "@telperion/js-utils/set/proto/difference";
 *
 * const base = new Set(["a", "b", "c", "d"]);
 *
 * base.getDifference(["a", "b"]); // Set(["c", "d"])
 * ```
 * * * *
 * @param base Base Set or Array
 * @param substraction Set or Array to remove its values from the base
 * @param allDiff By default all the same items encountered in substraction will be removed, set this argument as true to get real difference
 * @returns Difference of base from substraction
 */
export function difference<T>(base: readonly T[], substraction: Substraction<T>, allDiff?: boolean): T[];
export function difference<T>(base: Set<T>, substraction: Substraction<T>, allDiff?: boolean): Set<T>;
export function difference<T>(base: readonly T[] | Set<T>, substraction: Substraction<T>, allDiff = false): T[] | Set<T> {
  if (base instanceof Set) {
    return new Set<T>(difference(Array.from(base), substraction));
  }

  // How many times each value is still to be removed
  const left = new Map<T, number>();

  for (const value of substraction) left.set(value, allDiff ? (left.get(value) ?? 0) + 1 : Infinity);

  return base.filter(value => {
    const count = left.get(value) ?? 0;

    left.set(value, Math.max(count - 1, 0));

    return count === 0;
  });
}
