/**
 * The preload script that lets a page and the main process reach each other. It runs when it is loaded and exports
 * nothing; the page gets no other access to Electron.
 *
 * The main process registers this file itself, so an app does not need it. Only an app that bundles its main process
 * into one file and ships without `node_modules` imports it in a preload script of its own, and gives `preload: false`
 * in the main process:
 *
 * ```typescript
 * // preload.ts
 * import '@telperion/messenger/electron/preload';
 * ```
 */
import { contextBridge, ipcRenderer } from 'electron';

import type { ElectronBridge } from './channel';

// Import nothing here but `electron` and types: a sandboxed preload script cannot load another file, and the built
// file runs as it is. The type keeps the name the same as in `channel.ts`.
const ELECTRON_BRIDGE: typeof import('./channel').ELECTRON_BRIDGE = 'messenger-electron';
const bridge: ElectronBridge = {
  open: name => {
    const { port1, port2 } = new MessageChannel();

    ipcRenderer.postMessage(`${ELECTRON_BRIDGE}:${name}`, null, [port2]);

    return {
      post: message => port1.postMessage(message),
      listen: listener => {
        port1.addEventListener('message', ({ data }) => listener(data));
        // Until here messages wait in the port
        port1.start();
      },
    };
  },
};

contextBridge.exposeInMainWorld(ELECTRON_BRIDGE, bridge);
