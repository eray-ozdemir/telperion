/**
 * @jest-environment node
 */
import { renderToString } from 'react-dom/server';

import { LocalStorageContextProvider, useLocalStorage } from './local-storage';

function Theme() {
  const [theme] = useLocalStorage('settings', 'theme', 'light');

  return <p>{theme}</p>;
}

describe('useLocalStorage on a server', () => {
  it('renders the default value', () => {
    expect(renderToString(<LocalStorageContextProvider><Theme /></LocalStorageContextProvider>)).toBe('<p>light</p>');
  });
});
