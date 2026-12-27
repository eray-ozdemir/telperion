import { StrictMode } from 'react';
import { act, cleanup, render } from '@testing-library/react';

import { LocalStorageContextProvider, useLocalStorage } from './local-storage';
import { SessionStorageContextProvider, useSessionStorage } from './session-storage';

/** Lets the storage load, and the writes started before reach the components */
const settle = () => act(async () => await new Promise((resolve) => setTimeout(resolve, 20)));
const VARIANTS = [
  { hook: 'useLocalStorage', useHook: useLocalStorage, Provider: LocalStorageContextProvider, area: localStorage },
  { hook: 'useSessionStorage', useHook: useSessionStorage, Provider: SessionStorageContextProvider, area: sessionStorage },
].flatMap((variant) => [
  { ...variant, mode: 'plain', reactStrictMode: false },
  { ...variant, mode: 'StrictMode', reactStrictMode: true },
]);

describe.each(VARIANTS)('$hook ($mode)', ({ useHook, Provider, area, reactStrictMode }) => {
  /** Renders a reader of one key: `values` are all it rendered with, `result` is what the hook returned last */
  const setup = (defaultValue?: unknown, stored?: unknown) => {
    if (stored !== undefined) area.setItem('app/settings', JSON.stringify({ theme: stored }));

    const values: unknown[] = [];
    const latest: { result: ReturnType<typeof useHook<unknown>> } = { result: null! };
    const Reader = ({ name, fallback }: { name: string; fallback: unknown }) => {
      latest.result = useHook<unknown>('settings', name, fallback);
      values.push(latest.result[0]);

      return null;
    };
    const page = (shown: boolean, name = 'theme', fallback = defaultValue) => {
      const tree = <Provider>{shown && <Reader name={name} fallback={fallback} />}</Provider>;

      return reactStrictMode ? <StrictMode>{tree}</StrictMode> : tree;
    };
    const { rerender } = render(page(true));

    return { values, latest, show: (...args: Parameters<typeof page>) => rerender(page(...args)) };
  };

  beforeEach(() => area.clear());
  afterEach(cleanup);

  it('keeps the default value while nothing is stored', async () => {
    const { values } = setup('light');
    await settle();

    expect(new Set(values)).toEqual(new Set(['light']));
  });

  it('gives undefined while nothing is stored and there is no default value', async () => {
    const { values } = setup();
    await settle();

    expect(new Set(values)).toEqual(new Set([undefined]));
  });

  it('gives the stored value instead of the default one', async () => {
    const { latest } = setup('light', 'dark');
    await settle();

    expect(latest.result[0]).toBe('dark');
  });

  it.each([[null], [false], [0], ['']])('takes a stored %j as a value', async (stored) => {
    const { latest } = setup('light', stored);
    await settle();

    expect(latest.result[0]).toBe(stored);
  });

  it('follows a write, and gives the default value again after delete()', async () => {
    const { latest } = setup('light');
    await settle();

    latest.result[1]('dark');
    await settle();
    expect(latest.result[0]).toBe('dark');

    latest.result[2].delete();
    await settle();
    expect(latest.result[0]).toBe('light');
  });

  it('gives the default value of the key it reads now', async () => {
    const { latest, show } = setup('light');
    await settle();

    show(true, 'language', 'en');
    await settle();

    expect(latest.result[0]).toBe('en');
  });

  it('gives the same default value on every render, also one written inline', async () => {
    const { latest, show } = setup([]);
    await settle();

    const [first] = latest.result;

    show(true, 'theme', []);

    expect(latest.result[0]).toBe(first);
  });

  it('starts with the stored value when the component comes back', async () => {
    const { values, show } = setup('light', 'dark');
    await settle();

    show(false);
    values.length = 0;
    show(true);
    await settle();

    expect(new Set(values)).toEqual(new Set(['dark']));
  });

  it('never gives the value of the key it read before', async () => {
    const { values, show } = setup('light', 'dark');
    await settle();

    values.length = 0;
    show(true, 'language', 'en');
    await settle();

    expect(new Set(values)).toEqual(new Set(['en']));
  });
});
