/**
 * The path of the built preload script, for the main process
 *
 * Asks Node for the package's own export, so it is found from the installed package as well as from a bundle beside
 * `node_modules`. `process.getBuiltinModule` instead of an import, as pages load this module too.
 *
 * @throws Error when the package is not there, as in an app that bundles its main process and ships without it
 */
export function preloadPath(): string {
  const { createRequire } = process.getBuiltinModule('node:module');

  try {
    // A CommonJS bundle has no `import.meta.url`
    return createRequire(import.meta.url ?? __filename).resolve('@telperion/messenger/electron/preload');
  } catch (cause) {
    throw new Error(
      'The preload script of @telperion/messenger was not found. Leave the package out of the main process\'s bundle, '
      + 'or import "@telperion/messenger/electron/preload" in your own preload script and give the option `preload: false`.',
      { cause },
    );
  }
}
