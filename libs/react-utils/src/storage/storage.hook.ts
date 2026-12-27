import type { ReactiveWebStorage } from "@telperion/reactive-storage/reactive-web-storage";
import { Context, useCallback, useContext, useMemo, useSyncExternalStore } from "react";
import { BehaviorSubject } from "rxjs";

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
  const source = useMemo(() => {
    const value$ = store.get<T | undefined>(storeName, key);

    return {
      subscribe: (onChange: () => void) => {
        const subscription = value$.subscribe(onChange);

        return () => subscription.unsubscribe();
      },
      // What the storage answers at once: `undefined` until it has been read
      read: () => {
        const latest = new BehaviorSubject<T | undefined>(undefined);
        value$.subscribe(latest).unsubscribe();

        return latest.value;
      },
    };
  }, [store, storeName, key]);
  // Read while rendering, so a component that comes back, or changes its key, starts with the stored value
  const stored = useSyncExternalStore(source.subscribe, source.read, () => undefined);
  // The first one given for a key, so a default written inline (`[]`) is the same value on every render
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

  return useMemo(() => [value, setter, operations] as const, [value, setter, operations]);
}
