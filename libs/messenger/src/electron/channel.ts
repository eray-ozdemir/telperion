/** The channel's name when none is given: for an app that has one */
export const DEFAULT_CHANNEL_NAME = 'MessengerElectronChannelDefault';

/** The global the preload script gives the page, and the start of the IPC channels it connects on */
export const ELECTRON_BRIDGE = 'messenger-electron';

/**
 * What the preload script gives the page, as a global named {@link ELECTRON_BRIDGE}
 *
 * Functions and nothing else: Electron's `contextBridge` proxies functions and copies values, but drops prototypes,
 * so a client or an `Observable` cannot cross it.
 */
export interface ElectronBridge {
  /** Connects the page to the main process, with a `MessagePort` of its own */
  open(name: string): ElectronBridgePort;
}

/** The page's end of one channel */
export interface ElectronBridgePort {
  /** Sends a message to the main process */
  post(message: unknown): void;
  /** Calls `listener` with the main process's messages, also with those that came before the first listener */
  listen(listener: (message: unknown) => void): void;
}

/**
 * The IPC channel a page connects on
 *
 * @param name The name both sides share
 */
export function electronChannel(name: string): string {
  return `${ELECTRON_BRIDGE}:${name}`;
}
