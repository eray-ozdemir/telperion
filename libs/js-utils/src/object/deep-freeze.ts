/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Whether a value can be frozen: an object or a function, but not a typed array, `DataView` or Node
 * `Buffer`, which the language refuses to freeze.
 */
function isFreezable(value: unknown): value is object {
  return ((typeof value === "object" && value !== null) || typeof value === "function") && !ArrayBuffer.isView(value);
}

/**
 * #### Deep Freeze
 *
 * Recursively freezes an object and every object or function it references,
 * so nested values can't be changed either.
 *
 * Objects that reference each other (or themselves) are fine. Typed arrays, `DataView`s and Node
 * `Buffer`s stay writable, because JavaScript can't freeze them.
 *
 * * * *
 * Example usage:
 * ```typescript
 * import { deepFreeze } from "@telperion/js-utils/object/deep-freeze";
 *
 * const config = deepFreeze({ api: { url: "https://example.com" } });
 *
 * config.api.url = "changed"; // ignored (throws in strict mode)
 * ```
 * * * *
 * @param object Object to freeze
 * @returns The same object, frozen
 */
export function deepFreeze<T extends string | number | symbol = string, U = any>(object: Record<T, U>): Readonly<Record<T, U>> {
  // A Set holds each object once and also visits the ones added while it is iterated,
  // so cycles end and deep nesting doesn't grow the call stack
  const reachable = new Set<object>([object].filter(isFreezable));

  for (const item of reachable) {
    Reflect.ownKeys(item)
      .map(key => (item as any)[key])
      .filter(isFreezable)
      .forEach(value => reachable.add(value));
  }

  reachable.forEach(item => Object.freeze(item));

  return object;
}
