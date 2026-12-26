import { deepFreeze } from './deep-freeze';

describe('deepFreeze', () => {
  it('should freeze nested objects and arrays and return the same object', () => {
    const symbol = Symbol('hidden');
    const config = { api: { urls: [{ host: 'example.com' }] }, [symbol]: { secret: true }, empty: null, count: 1 };

    expect(deepFreeze(config)).toBe(config);
    expect([config, config.api, config.api.urls, config.api.urls[0], config[symbol]].every(Object.isFrozen)).toBe(true);
  });

  it('should freeze objects that reference themselves or each other', () => {
    const parent: Record<string, unknown> = {};
    const child = { parent };
    parent['self'] = parent;
    parent['child'] = child;

    deepFreeze(parent);

    expect(Object.isFrozen(parent)).toBe(true);
    expect(Object.isFrozen(child)).toBe(true);
  });

  it('should freeze classes and functions with their prototypes', () => {
    class Model {}

    const handler = function (): number { return 1; };

    deepFreeze({ Model, handler, arrow: (): number => 1 });

    expect([Model, Model.prototype, handler, handler.prototype].every(Object.isFrozen)).toBe(true);
  });

  it('should freeze what an already frozen object references', () => {
    const inner = { value: 1 };

    deepFreeze({ outer: Object.freeze({ inner }) });

    expect(Object.isFrozen(inner)).toBe(true);
  });

  it('should leave typed arrays and data views writable and freeze the rest', () => {
    const bytes = new Uint8Array([1, 2]);
    const view = new DataView(new ArrayBuffer(2));
    const file = { bytes, view, meta: { name: 'a.bin' } };

    deepFreeze(file);
    bytes[0] = 9;

    expect(bytes[0]).toBe(9);
    expect(Object.isFrozen(file)).toBe(true);
    expect(Object.isFrozen(file.meta)).toBe(true);
  });

  it('should freeze deeply nested objects without overflowing the stack', () => {
    const leaf = {};
    const root = Array.from({ length: 50_000 }).reduce<object>(next => ({ next }), leaf);

    deepFreeze(root as Record<string, unknown>);

    expect(Object.isFrozen(leaf)).toBe(true);
  });
});
