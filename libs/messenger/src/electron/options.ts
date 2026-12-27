/** The part of Node's `EventEmitter` the transport uses of Electron's objects */
export interface ElectronEmitter {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  addListener(event: string | symbol, listener: (...args: any[]) => void): this;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  removeListener(event: string | symbol, listener: (...args: any[]) => void): this;
}

/**
 * A `BrowserWindow`, a `WebContentsView`, or anything else with Electron's `webContents`. Written out, so that a page
 * does not need Electron's types.
 */
export interface ElectronWindow {
  webContents: ElectronEmitter & { ipc: ElectronEmitter; session: ElectronSession };
}

/** The part of Electron's `Session` the transport uses */
export interface ElectronSession {
  getPreloadScripts(): { id: string }[];
  registerPreloadScript(script: { type: 'frame'; id: string; filePath: string; matches: string[] }): string;
}

/** Options in the main process: the window to talk to */
export interface ElectronWindowOptions {
  /** The window whose page is the other side */
  window: ElectronWindow;
  /**
   * The origin of the app's page, e.g. `app://my-app`, compared as a whole. The preload script runs only in
   * pages of this origin, and a page of another one gets neither requests nor events.
   */
  origin: string;
  /** The channel's name, the same on both sides, for an app with more than one *(default: a common name)* */
  name?: string;
  /**
   * `false` when the window's own preload script imports `@telperion/messenger/electron/preload`. Without it the main
   * process registers that script itself.
   */
  preload?: false;
}

/** Options in a page: its other side is always the main process */
export interface ElectronPageOptions {
  /** The channel's name, the same on both sides, for an app with more than one *(default: a common name)* */
  name?: string;
  window?: undefined;
  origin?: undefined;
  preload?: undefined;
}

/**
 * Options of `ElectronMessageClient`, `ElectronMessageHost` and `ElectronMessageService`: with a `window` in the main
 * process, without one in a page
 */
export type ElectronOptions = ElectronWindowOptions | ElectronPageOptions;
