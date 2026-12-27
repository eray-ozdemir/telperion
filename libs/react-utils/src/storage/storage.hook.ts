import type { ReactiveWebStorage } from "@telperion/reactive-storage/reactive-web-storage";
import { Context, useCallback, useContext, useMemo, useState } from "react";
import { useSubscribe } from "@telperion/react-utils/hooks/subscribe.hook";

import type { StorageItem } from "./storage.type";

/**
 * A key of a reactive storage store as React state: the value, a setter, and the store's other operations.
 * The value follows every change made through the same storage instance, from any component.
 *
 * {@link useLocalStorage} and {@link useSessionStorage} call it with their context.
 *
 * @param context - The context that provides the storage
 * @param storeName - The store: saved as one key, `<appName>/<storeName>`
 * @param key - The key in the store
 * @param defaultValue - The value while the store has none: until the first write, and again after `delete()`.
 *   A stored `null`, `false`, `0` or `''` is a value. Read once per key, as `useState` reads its initial value
 * @returns `[value, set, { patch, delete, drop, push }]`
 */
export function useStorage<T>(context: Context<ReactiveWebStorage>, storeName: string, key: string, defaultValue?: T) {
  const store = useContext(context);
  const [stored, setStored] = useState<T>();
  // The first one given for a key, so a default written inline (`[]`) is the same value on every render
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fallback = useMemo(() => defaultValue, [store, storeName, key]);
  // Only a missing key reads `undefined`: `null`, `false`, `0` and `''` are stored values
  const value = stored === undefined ? fallback : stored;
  const setter = useCallback((value: T) => {
    store.set(storeName, key, value);
  }, [store, storeName, key]);
  const operations = useMemo(() => ({
    patch: (value: Partial<T>) => store.patch(storeName, key, value),
    delete: () => store.delete(storeName, key),
    drop: (value: StorageItem<T>) => store.drop(storeName, key, value),
    push: (...values: StorageItem<T>[]) => store.push(storeName, key, ...values),
  }), [store, storeName, key]);

  useSubscribe(store.get(storeName, key), value => { setStored(value as T); }, [store, storeName, key]);

  return useMemo(() => [value, setter, operations] as const, [value, setter, operations]);
}
