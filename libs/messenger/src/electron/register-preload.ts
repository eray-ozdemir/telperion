import { ElectronWindowOptions } from './options';
import { preloadPath } from './preload-path';

/**
 * Has Electron run the preload script in the pages of the origin, from the next page load on
 *
 * Electron registers scripts for a session, which windows share, so an origin is registered once in each.
 */
export function registerPreload({ window: { webContents: { session } }, origin }: ElectronWindowOptions): void {
  const id = `messenger-electron:${origin}`;

  if (session.getPreloadScripts().some(script => script.id === id)) return;

  session.registerPreloadScript({ type: 'frame', id, filePath: preloadPath(), matches: [`${origin}/*`] });
}
