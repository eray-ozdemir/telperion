import { composePlugins, withNx, withWeb } from '@nx/webpack';
import type { Configuration } from 'webpack';
import { configureSwcForLit, configureWarnings, overrideTsCompilerOptions, skipWorkspaceLicense } from '@osw/build';

/** The canvas engine starts `./canvas-worker.js`, the file's name in the published package; here it is still a `.ts` */
function resolveTsSources(config: Configuration): void {
	config.resolve = { ...config.resolve, extensionAlias: { ...config.resolve?.extensionAlias, '.js': ['.js', '.ts'] } };
}

/**
 * The preview page the charts run in (see src/protocol/messages.ts): a plain web build outside
 * module federation. `build/app` copies the output into the remote under `preview/`.
 */
export default composePlugins(withNx({}), withWeb(), (config) => {
	configureWarnings(config);
	overrideTsCompilerOptions(config);
	configureSwcForLit(config);
	skipWorkspaceLicense(config);
	resolveTsSources(config);

	return config;
});
